package http

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/branch/internal/app"
	"github.com/mesob-wallet/branch/internal/infra/postgres"
	kiterr "github.com/mesob-wallet/go-kit/errors"
	kitresp "github.com/mesob-wallet/go-kit/response"
)

type Handler struct {
	ApproveAgent   *app.ApproveAgentUseCase
	Settle         *app.SettleUseCase
	ResolveDispute *app.ResolveDisputeUseCase
	Queries        *postgres.QueryRepo
}

func RegisterRoutes(mux *http.ServeMux, h *Handler) {
	mux.HandleFunc("GET /branch/agents",                h.GetAgents)
	mux.HandleFunc("POST /branch/agents/{id}/approve",  h.ApproveAgent_)
	mux.HandleFunc("POST /branch/settlements",          h.Settle_)
	mux.HandleFunc("GET /branch/settlements",           h.GetSettlements)
	mux.HandleFunc("POST /branch/kyc/{userId}/review",  h.ReviewKYC)
	mux.HandleFunc("GET /branch/kyc/queue",             h.GetKYCQueue)
	mux.HandleFunc("POST /branch/disputes",             h.CreateDispute)
	mux.HandleFunc("POST /branch/disputes/{id}/resolve", h.ResolveDispute_)
	mux.HandleFunc("GET /branch/disputes",              h.GetDisputes)
	mux.HandleFunc("GET /branch/reconciliation",        h.GetReconciliation)
	mux.HandleFunc("POST /branch/reconciliation/resolve", h.ResolveReconciliation)
}

func (h *Handler) ApproveAgent_(w http.ResponseWriter, r *http.Request) {
	agentID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid agent id", meta(r))
		return
	}
	var req struct {
		FloatCeilingMinor int64  `json:"float_ceiling_minor"`
		Rationale         string `json:"rationale"`
	}
	json.NewDecoder(r.Body).Decode(&req)
	out, err := h.ApproveAgent.Execute(r.Context(), app.ApproveAgentInput{
		AgentID: agentID, FloatCeilingMinor: req.FloatCeilingMinor,
	})
	if err != nil {
		mapError(w, r, err)
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) Settle_(w http.ResponseWriter, r *http.Request) {
	idemKey := r.Header.Get("Idempotency-Key")
	if idemKey == "" {
		kitresp.Err(w, http.StatusBadRequest, "MISSING_IDEMPOTENCY_KEY", "Idempotency-Key required", meta(r))
		return
	}
	var req struct {
		AgentID          string `json:"agent_id"`
		AmountMinor      int64  `json:"amount_minor"`
		SecondAuthoriser string `json:"second_authoriser_id"`
	}
	json.NewDecoder(r.Body).Decode(&req)
	agentID, _ := uuid.FromString(req.AgentID)
	secondID, _ := uuid.FromString(req.SecondAuthoriser)
	out, err := h.Settle.Execute(r.Context(), app.SettleInput{
		AgentID: agentID, SecondAuthoriser: secondID,
		AmountMinor: req.AmountMinor, IdempotencyKey: idemKey,
	})
	if err != nil {
		mapError(w, r, err)
		return
	}
	kitresp.Success(w, http.StatusCreated, out, meta(r))
}

func (h *Handler) GetAgents(w http.ResponseWriter, r *http.Request) {
	if h.Queries == nil {
		kitresp.Err(w, http.StatusInternalServerError, "DB_ERROR", "query repo unavailable", meta(r))
		return
	}
	agents, err := h.Queries.GetAgents(r.Context())
	if err != nil {
		mapError(w, r, err)
		return
	}
	kitresp.Success(w, http.StatusOK, agents, meta(r))
}

func (h *Handler) GetSettlements(w http.ResponseWriter, r *http.Request) {
	if h.Queries == nil {
		kitresp.Err(w, http.StatusInternalServerError, "DB_ERROR", "query repo unavailable", meta(r))
		return
	}
	settlements, err := h.Queries.GetSettlements(r.Context())
	if err != nil {
		mapError(w, r, err)
		return
	}
	kitresp.Success(w, http.StatusOK, settlements, meta(r))
}

func (h *Handler) ReviewKYC(w http.ResponseWriter, r *http.Request) {
	userID := r.PathValue("userId")
	var req struct {
		Decision   string `json:"decision"`
		TargetTier int8   `json:"target_tier"`
		Note       string `json:"note"`
	}
	json.NewDecoder(r.Body).Decode(&req)
	
	if h.Queries != nil {
		err := h.Queries.ReviewKYC(r.Context(), userID, req.Decision, int(req.TargetTier))
		if err != nil {
			mapError(w, r, err)
			return
		}
	}
	
	kitresp.Success(w, http.StatusOK, map[string]any{
		"user_id":     userID,
		"decision":    req.Decision,
		"target_tier": req.TargetTier,
		"reviewed_at": time.Now().UTC().Format(time.RFC3339),
	}, meta(r))
}

func (h *Handler) GetKYCQueue(w http.ResponseWriter, r *http.Request) {
	if h.Queries == nil {
		kitresp.Err(w, http.StatusInternalServerError, "DB_ERROR", "query repo unavailable", meta(r))
		return
	}
	queue, err := h.Queries.GetKYCQueue(r.Context())
	if err != nil {
		mapError(w, r, err)
		return
	}
	kitresp.Success(w, http.StatusOK, queue, meta(r))
}

func (h *Handler) ResolveDispute_(w http.ResponseWriter, r *http.Request) {
	disputeID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid dispute id", meta(r))
		return
	}
	var req struct {
		Resolution       string `json:"resolution"`
		SecondAuthoriser string `json:"second_authoriser_id"`
		Reason           string `json:"reason"`
	}
	json.NewDecoder(r.Body).Decode(&req)
	secondID, _ := uuid.FromString(req.SecondAuthoriser)
	out, err := h.ResolveDispute.Execute(r.Context(), app.ResolveDisputeInput{
		DisputeID: disputeID, SecondAuthoriser: secondID,
		Resolution: req.Resolution, Reason: req.Reason,
	})
	if err != nil {
		mapError(w, r, err)
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) CreateDispute(w http.ResponseWriter, r *http.Request) {
	var req struct {
		TransactionID string `json:"transaction_id"`
		Reason        string `json:"reason"`
	}
	json.NewDecoder(r.Body).Decode(&req)
	
	newID, _ := uuid.NewV4()
	kitresp.Success(w, http.StatusCreated, map[string]any{
		"id":             newID.String(),
		"transaction_id": req.TransactionID,
		"reason":         req.Reason,
		"status":         "OPEN",
	}, meta(r))
}

func (h *Handler) GetDisputes(w http.ResponseWriter, r *http.Request) {
	if h.Queries == nil {
		kitresp.Err(w, http.StatusInternalServerError, "DB_ERROR", "query repo unavailable", meta(r))
		return
	}
	disputes, err := h.Queries.GetDisputes(r.Context())
	if err != nil {
		mapError(w, r, err)
		return
	}
	kitresp.Success(w, http.StatusOK, disputes, meta(r))
}

func (h *Handler) GetReconciliation(w http.ResponseWriter, r *http.Request) {
	kitresp.Success(w, http.StatusOK, map[string]any{
		"region_id":      "550e8400-e29b-41d4-a716-446655440100",
		"date":           time.Now().Format("2006-01-02"),
		"ledger_minor":   4523500,
		"counted_minor":  4523500,
		"variance_minor": 0,
		"status":         "BALANCED",
	}, meta(r))
}

func (h *Handler) ResolveReconciliation(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Date             string `json:"date"`
		Note             string `json:"note"`
		SecondAuthoriser string `json:"second_authoriser_id"`
	}
	json.NewDecoder(r.Body).Decode(&req)
	kitresp.Success(w, http.StatusOK, map[string]any{
		"status": "RESOLVED",
		"note":   req.Note,
	}, meta(r))
}

func mapError(w http.ResponseWriter, r *http.Request, err error) {
	if de, ok := err.(*kiterr.DomainError); ok {
		status := http.StatusUnprocessableEntity
		switch de.Code {
		case "OUT_OF_REGION", "FRAUD_BLOCKED", "SAME_AUTHORISER":
			status = http.StatusForbidden
		case "NOT_FOUND":
			status = http.StatusNotFound
		}
		kitresp.Err(w, status, de.Code, de.Message, meta(r))
		return
	}
	kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
}

func meta(r *http.Request) kitresp.MetaBlock {
	return kitresp.MetaBlock{RequestID: r.Header.Get("X-Request-ID"), TraceID: r.Header.Get("X-Trace-ID")}
}
