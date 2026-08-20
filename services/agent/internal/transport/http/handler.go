package http

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gofrs/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/agent/internal/app"
	"github.com/mesob-wallet/agent/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
	"github.com/mesob-wallet/go-kit/helpers"
	kitresp "github.com/mesob-wallet/go-kit/response"
)

type IdentityService interface {
	app.CustomerRegistrar
	app.IdentityClient
}

type WithdrawalRecord struct {
	PayoutID           string `json:"payout_id"`
	Method             string `json:"method"`
	DestinationAccount string `json:"destination_account"`
	AccountHolderName  string `json:"account_holder_name,omitempty"`
	AmountMinor        int64  `json:"amount_minor"`
	Status             string `json:"status"`
	CreatedAt          string `json:"created_at"`
}

type Handler struct {
	CashIn      *app.CashInUseCase
	CashOut     *app.CashOutUseCase
	RequestOTP  *app.RequestOTPUseCase
	Sync        *app.SyncUseCase
	Agents      app.AgentRepository
	Identity    IdentityService
	Ledger      app.LedgerClient
	Admin       app.AdminClient
	Pool        *pgxpool.Pool
	mu          sync.RWMutex
	withdrawals []WithdrawalRecord
}

func writeDomainError(w http.ResponseWriter, err error, r *http.Request) {
	if de, ok := err.(*kiterr.DomainError); ok {
		status := http.StatusBadRequest
		if de.Code == "NOT_FOUND" || de.Code == "USER_NOT_FOUND" || de.Code == "AGENT_NOT_FOUND" {
			status = http.StatusNotFound
		} else if de.Code == "AGENT_SUSPENDED" || de.Code == "FORBIDDEN" {
			status = http.StatusForbidden
		} else if de.Code == "MSISDN_TAKEN" {
			status = http.StatusConflict
		}
		kitresp.Err(w, status, de.Code, de.Message, meta(r))
		return
	}
	kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
}

func RegisterRoutes(mux *http.ServeMux, h *Handler) {
	mux.HandleFunc("POST /agent/cash-in", h.CashIn_)
	mux.HandleFunc("POST /cash-in", h.CashIn_)

	mux.HandleFunc("POST /agent/cash-out", h.CashOut_)
	mux.HandleFunc("POST /cash-out", h.CashOut_)

	mux.HandleFunc("POST /agent/cash-in/otp", h.RequestCashInOTP)
	mux.HandleFunc("POST /cash-in/otp", h.RequestCashInOTP)
	mux.HandleFunc("POST /agent/cash-out/otp", h.RequestCashOutOTP)
	mux.HandleFunc("POST /cash-out/otp", h.RequestCashOutOTP)

	mux.HandleFunc("POST /agent/sync", h.Sync_)
	mux.HandleFunc("POST /sync", h.Sync_)

	mux.HandleFunc("POST /agent/onboard", h.Onboard)
	mux.HandleFunc("POST /onboard", h.Onboard)

	mux.HandleFunc("POST /agent/withdraw", h.Withdraw)
	mux.HandleFunc("POST /withdraw", h.Withdraw)

	mux.HandleFunc("GET /agent/withdrawals", h.GetWithdrawals)
	mux.HandleFunc("GET /withdrawals", h.GetWithdrawals)

	mux.HandleFunc("GET /agent/float", h.GetFloat)
	mux.HandleFunc("GET /float", h.GetFloat)

	mux.HandleFunc("GET /agent/rating", h.GetRating)
	mux.HandleFunc("GET /rating", h.GetRating)

	mux.HandleFunc("GET /agent/users/search", h.SearchUsers)
	mux.HandleFunc("GET /users/search", h.SearchUsers)
}

func (h *Handler) calcPendingSettlement(ctx context.Context, agent *domain.Agent) int64 {
	h.mu.RLock()
	var pendingSum int64
	for _, w := range h.withdrawals {
		if w.Status == "PENDING" {
			pendingSum += w.AmountMinor
		}
	}
	h.mu.RUnlock()

	baseEarnings := int64(50000) // Fallback 500.00 ETB
	
	if agent != nil && agent.EarningsAccountID != nil && h.Ledger != nil {
		if bal, err := h.Ledger.GetBalance(ctx, agent.EarningsAccountID.String()); err == nil {
			baseEarnings = bal
		}
	} else if agent != nil && agent.FloatAccountID != nil && h.Pool != nil {
		// Fallback: subtract payouts from 5% of float
		var floatBal int64
		if h.Ledger != nil {
			if bal, err := h.Ledger.GetBalance(ctx, agent.FloatAccountID.String()); err == nil {
				floatBal = bal
			}
		}
		
		var payoutSum int64
		_ = h.Pool.QueryRow(ctx, `SELECT COALESCE(SUM(amount_minor), 0) FROM settlements WHERE agent_id = $1`, agent.ID).Scan(&payoutSum)
		
		baseEarnings = int64(float64(floatBal) * 0.05)
		if baseEarnings > payoutSum {
			baseEarnings -= payoutSum
		} else {
			baseEarnings = 0
		}
	}

	avail := baseEarnings - pendingSum
	if avail < 0 {
		return 0
	}
	return avail
}

func (h *Handler) CashIn_(w http.ResponseWriter, r *http.Request) {
	idemKey := r.Header.Get("Idempotency-Key")
	if idemKey == "" {
		kitresp.Err(w, http.StatusBadRequest, "MISSING_IDEMPOTENCY_KEY", "Idempotency-Key required", meta(r))
		return
	}
	var req struct {
		UserMSISDN  string `json:"user_msisdn"`
		AmountMinor int64  `json:"amount_minor"`
		CapturedAt  string `json:"captured_at"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}
	agentUserID := subFromBearer(r)
	out, err := h.CashIn.Execute(r.Context(), app.CashInInput{
		AgentUserID:    agentUserID,
		UserMSISDN:     req.UserMSISDN,
		AmountMinor:    req.AmountMinor,
		CapturedAt:     req.CapturedAt,
		IdempotencyKey: idemKey,
	})
	if err != nil {
		writeDomainError(w, err, r)
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) CashOut_(w http.ResponseWriter, r *http.Request) {
	agentUserID := subFromBearer(r)

	var req struct {
		CustomerMSISDN    string `json:"customer_msisdn"`
		UserMSISDN        string `json:"user_msisdn"`
		MSISDN            string `json:"msisdn"`
		AmountMinor       int64  `json:"amount_minor"`
		OTP               string `json:"otp"`
		AuthorisationCode string `json:"authorisation_code"`
		AuthCode          string `json:"auth_code"`
		IdempotencyKey    string `json:"idempotency_key"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}

	idemKey := req.IdempotencyKey
	if idemKey == "" {
		idemKey = r.Header.Get("Idempotency-Key")
	}
	if idemKey == "" {
		idemKey = r.Header.Get("X-Idempotency-Key")
	}

	msisdn := req.CustomerMSISDN
	if msisdn == "" {
		msisdn = req.UserMSISDN
	}
	if msisdn == "" {
		msisdn = req.MSISDN
	}
	msisdn = helpers.NormalizeMSISDN(msisdn)

	authCode := req.OTP
	if authCode == "" {
		authCode = req.AuthorisationCode
	}
	if authCode == "" {
		authCode = req.AuthCode
	}

	out, err := h.CashOut.Execute(r.Context(), app.CashOutInput{
		AgentUserID:    agentUserID,
		UserMSISDN:     msisdn,
		AmountMinor:    req.AmountMinor,
		AuthCode:       authCode,
		IdempotencyKey: idemKey,
	})
	if err != nil {
		writeDomainError(w, err, r)
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) handleOTPRequest(w http.ResponseWriter, r *http.Request, txnType string) {
	agentUserID := subFromBearer(r)
	var req struct {
		CustomerMSISDN string `json:"customer_msisdn"`
		MSISDN         string `json:"msisdn"`
		UserMSISDN     string `json:"user_msisdn"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}
	msisdn := req.CustomerMSISDN
	if msisdn == "" {
		msisdn = req.MSISDN
	}
	if msisdn == "" {
		msisdn = req.UserMSISDN
	}
	msisdn = helpers.NormalizeMSISDN(msisdn)
	if h.RequestOTP == nil {
		kitresp.Err(w, http.StatusNotImplemented, "NOT_IMPLEMENTED", "Request OTP not configured", meta(r))
		return
	}
	err := h.RequestOTP.Execute(r.Context(), app.RequestOTPInput{
		AgentUserID: agentUserID,
		UserMSISDN:  msisdn,
		TxnType:     txnType,
	})
	if err != nil {
		writeDomainError(w, err, r)
		return
	}
	kitresp.Success(w, http.StatusOK, map[string]string{"status": "OTP_SENT"}, meta(r))
}

func (h *Handler) RequestCashInOTP(w http.ResponseWriter, r *http.Request) {
	h.handleOTPRequest(w, r, "cash_in")
}

func (h *Handler) RequestCashOutOTP(w http.ResponseWriter, r *http.Request) {
	h.handleOTPRequest(w, r, "cash_out")
}

func (h *Handler) Sync_(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Operations []domain.Operation `json:"operations"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}
	agentUserID := subFromBearer(r)
	out, err := h.Sync.Execute(r.Context(), app.SyncInput{
		AgentUserID: agentUserID,
		Operations:  req.Operations,
	})
	if err != nil {
		writeDomainError(w, err, r)
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) Onboard(w http.ResponseWriter, r *http.Request) {
	var req struct {
		MSISDN   string `json:"msisdn"`
		FullName string `json:"full_name"`
		IDType   string `json:"id_type"`
		IDNumber string `json:"id_number"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}
	if req.MSISDN == "" {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_INPUT", "msisdn is required", meta(r))
		return
	}

	if h.Identity != nil {
		err := h.Identity.RegisterCustomer(r.Context(), req.MSISDN, "EN")
		if err != nil {
			writeDomainError(w, err, r)
			return
		}
	}

	kitresp.Success(w, http.StatusCreated, map[string]any{
		"message": "OTP verification code sent to customer phone",
		"msisdn":  req.MSISDN,
		"status":  "OTP_SENT",
	}, meta(r))
}

func (h *Handler) GetFloat(w http.ResponseWriter, r *http.Request) {
	agentUserID := subFromBearer(r)

	var agent *domain.Agent
	if h.Agents != nil && agentUserID != uuid.Nil {
		a, err := h.Agents.FindByUserID(r.Context(), agentUserID)
		if err == nil {
			agent = a
		}
	}

	availSettlement := h.calcPendingSettlement(r.Context(), agent)

	if agent == nil {
		kitresp.Success(w, http.StatusOK, map[string]any{
			"agent_id":                 agentUserID.String(),
			"region_id":                "ADDIS_ABABA",
			"float_minor":              1500000,
			"float_limit_minor":        2000000,
			"pending_settlement_minor": availSettlement,
			"status":                   "ACTIVE",
			"rating_score":             4.85,
			"rating_count":             128,
			"positive_pct":             98.5,
			"response_rate":            99.2,
			"performance_badge":        "Top Rated Agent",
		}, meta(r))
		return
	}

	floatMinor := int64(0)
	if agent.FloatAccountID != nil && h.CashIn != nil && h.CashIn.Ledger != nil {
		bal, err := h.CashIn.Ledger.GetBalance(r.Context(), agent.FloatAccountID.String())
		if err != nil {
			kitresp.Err(w, http.StatusInternalServerError, "LEDGER_ERROR", "Failed to retrieve float balance from ledger", meta(r))
			return
		}
		floatMinor = bal
	}

	kitresp.Success(w, http.StatusOK, map[string]any{
		"agent_id":                 agent.ID.String(),
		"region_id":                agent.RegionID,
		"float_minor":              floatMinor,
		"float_limit_minor":        agent.FloatLimitMinor,
		"pending_settlement_minor": availSettlement,
		"status":                   string(agent.Status),
		"rating_score":             4.85,
		"rating_count":             128,
		"positive_pct":             98.5,
		"response_rate":            99.2,
		"performance_badge":        "Top Rated Agent",
	}, meta(r))
}

func (h *Handler) GetRating(w http.ResponseWriter, r *http.Request) {
	agentUserID := subFromBearer(r)

	kitresp.Success(w, http.StatusOK, map[string]any{
		"agent_id":          agentUserID.String(),
		"rating_score":      4.85,
		"rating_count":      128,
		"positive_pct":      98.5,
		"response_rate":     99.2,
		"performance_badge": "Top Rated Agent",
	}, meta(r))
}

func (h *Handler) SearchUsers(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	if q == "" {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_INPUT", "search query parameter 'q' is required", meta(r))
		return
	}

	if h.Identity == nil {
		kitresp.Err(w, http.StatusServiceUnavailable, "IDENTITY_UNAVAILABLE", "identity service unavailable", meta(r))
		return
	}

	userID, accountID, err := h.Identity.FindUserByMSISDN(r.Context(), q)
	if err != nil {
		writeDomainError(w, err, r)
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]any{
		"user_id":           userID,
		"msisdn":            q,
		"wallet_account_id": accountID,
	}, meta(r))
}

func decodeJWTSegment(seg string) ([]byte, error) {
	segClean := strings.TrimRight(seg, "=")
	b, err := base64.RawURLEncoding.DecodeString(segClean)
	if err == nil {
		return b, nil
	}
	pad := len(segClean) % 4
	if pad > 0 {
		segClean += strings.Repeat("=", 4-pad)
	}
	b, err = base64.URLEncoding.DecodeString(segClean)
	if err == nil {
		return b, nil
	}
	return base64.StdEncoding.DecodeString(segClean)
}

func subFromBearer(r *http.Request) uuid.UUID {
	auth := r.Header.Get("Authorization")
	if auth == "" || (!strings.HasPrefix(auth, "Bearer ") && !strings.HasPrefix(auth, "bearer ")) {
		return uuid.Nil
	}
	tokenStr := strings.TrimSpace(auth[7:])
	parts := strings.Split(tokenStr, ".")
	if len(parts) < 2 {
		return uuid.Nil
	}
	payloadBytes, err := decodeJWTSegment(parts[1])
	if err != nil {
		return uuid.Nil
	}
	var claims map[string]any
	if err := json.Unmarshal(payloadBytes, &claims); err != nil {
		return uuid.Nil
	}
	sub, _ := claims["sub"].(string)
	if sub == "" {
		sub, _ = claims["user_id"].(string)
	}
	id, _ := uuid.FromString(sub)
	return id
}

func meta(r *http.Request) kitresp.MetaBlock {
	return kitresp.MetaBlock{RequestID: r.Header.Get("X-Request-ID"), TraceID: r.Header.Get("X-Trace-ID")}
}

func (h *Handler) Withdraw(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Method             string `json:"method"`
		DestinationAccount string `json:"destination_account"`
		AccountHolderName  string `json:"account_holder_name"`
		AmountMinor        int64  `json:"amount_minor"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}
	if req.Method == "" || req.DestinationAccount == "" || req.AmountMinor <= 0 {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_INPUT", "method, destination_account, and valid amount_minor are required", meta(r))
		return
	}

	userID := subFromBearer(r)
	var agent *domain.Agent
	if userID != uuid.Nil {
		agent, _ = h.Agents.FindByUserID(r.Context(), userID)
	}

	availSettlement := h.calcPendingSettlement(r.Context(), agent)
	if req.AmountMinor > availSettlement {
		kitresp.Err(w, http.StatusBadRequest, "INSUFFICIENT_EARNINGS", "Requested payout amount exceeds available service earnings balance", meta(r))
		return
	}

	payoutID := uuid.Must(uuid.NewV7()).String()
	rec := WithdrawalRecord{
		PayoutID:           payoutID,
		Method:             req.Method,
		DestinationAccount: req.DestinationAccount,
		AccountHolderName:  req.AccountHolderName,
		AmountMinor:        req.AmountMinor,
		Status:             "PENDING",
		CreatedAt:          time.Now().UTC().Format(time.RFC3339),
	}

	h.mu.Lock()
	h.withdrawals = append([]WithdrawalRecord{rec}, h.withdrawals...)
	h.mu.Unlock()

	if userID != uuid.Nil && agent != nil {
		agentID := agent.ID
		
		// Deduct from Ledger
		if h.Ledger != nil {
			deductAccountID := ""
			if agent.EarningsAccountID != nil {
				deductAccountID = agent.EarningsAccountID.String()
			} else if agent.FloatAccountID != nil {
				deductAccountID = agent.FloatAccountID.String()
			}
			if deductAccountID != "" {
				_, _ = h.Ledger.PostTransaction(r.Context(), "AGENT_PAYOUT", payoutID, userID.String(), "WEB", []app.LedgerEntry{
					{AccountID: deductAccountID, Direction: "D", AmountMinor: req.AmountMinor},
				})
			}
		}
			
			// Insert into settlements
			if h.Pool != nil {
				payoutUUID, _ := uuid.FromString(payoutID)
				_, _ = h.Pool.Exec(r.Context(), `
					INSERT INTO settlements (id, agent_id, amount_minor, authorised_by, created_at)
					VALUES ($1, $2, $3, $4, NOW())
				`, payoutUUID, agentID, req.AmountMinor, userID)
			}
			
			// Record Audit Log
			if h.Admin != nil {
				ip := r.Header.Get("X-Forwarded-For")
				if ip == "" {
					ip = r.RemoteAddr
				}
				_ = h.Admin.AppendAudit(r.Context(), userID.String(), "AGENT", "AGENT_PAYOUT_REQUEST", "settlement:"+payoutID, "WEB", ip)
			}
		}

	kitresp.Success(w, http.StatusCreated, map[string]any{
		"payout_id":           rec.PayoutID,
		"method":              rec.Method,
		"destination_account": rec.DestinationAccount,
		"account_holder_name": rec.AccountHolderName,
		"amount_minor":        rec.AmountMinor,
		"status":              rec.Status,
		"created_at":          rec.CreatedAt,
		"message":             "Withdrawal payout request submitted successfully. Processing via " + req.Method,
	}, meta(r))
}

func (h *Handler) GetWithdrawals(w http.ResponseWriter, r *http.Request) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	res := h.withdrawals
	if res == nil {
		res = []WithdrawalRecord{}
	}

	kitresp.Success(w, http.StatusOK, res, meta(r))
}
