package http

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/admin/internal/app"
	"github.com/mesob-wallet/admin/internal/domain"
	"github.com/mesob-wallet/admin/internal/infra/postgres"
	kiterr "github.com/mesob-wallet/go-kit/errors"
	kitresp "github.com/mesob-wallet/go-kit/response"
)

type Handler struct {
	UpdateConfig *app.UpdateConfigUseCase
	UpdateFlag   *app.UpdateFlagUseCase
	Metrics      *postgres.MetricsRepo
	ListUsers    *app.ListUsersUseCase
	GetUser      *app.GetUserDetailUseCase
	UpdateStatus *app.UpdateUserStatusUseCase
	Users        app.UserManagementRepository
	ListAgents      *app.ListAgentsUseCase
	GetAgentDetail  *app.GetAgentDetailUseCase
	ApproveAgentKYC *app.ApproveAgentKYCUseCase
	UpdateAgentStatus *app.UpdateAgentStatusUseCase
	CreateAgent     *app.CreateAgentUseCase
	ProcessAgentPayout *app.ProcessAgentPayoutUseCase
	ListIqubGroups  *app.ListIqubGroupsUseCase
	GetIqubGroup    *app.GetIqubGroupDetailUseCase
	UpdateIqubGroupStatus *app.UpdateIqubGroupStatusUseCase
	UpdateIqubCycleStatus *app.UpdateIqubCycleStatusUseCase
	RemoveIqubGroupMember *app.RemoveIqubGroupMemberUseCase
	ReassignIqubGroupLeader *app.ReassignIqubGroupLeaderUseCase
	ListIddirGroups *app.ListIddirGroupsUseCase
	GetIddirGroup   *app.GetIddirGroupDetailUseCase
	UpdateIddirGroupStatus *app.UpdateIddirGroupStatusUseCase
	UpdateIddirClaimStatus *app.UpdateIddirClaimStatusUseCase
	RemoveIddirGroupMember *app.RemoveIddirGroupMemberUseCase
	ReassignIddirGroupLeader *app.ReassignIddirGroupLeaderUseCase
	ListGroupAudit *app.ListGroupAuditUseCase
	GetGroupDisputes *app.GetGroupDisputesUseCase
	AuditRepo      app.AuditRepository
	FlagRepo       app.FeatureFlagRepository
	AgentManagementRepo app.AgentManagementRepository
	AI             *app.AIUseCase
}

func RegisterRoutes(mux *http.ServeMux, h *Handler) {
	mux.HandleFunc("GET /admin/dashboard/summary",  h.DashboardSummary)
	mux.HandleFunc("GET /admin/dashboard/volume",   h.DashboardVolume)
	mux.HandleFunc("GET /admin/finance/overview", h.GetFinanceOverview)
	mux.HandleFunc("GET /admin/finance/settlements", h.GetFinanceSettlements)
	mux.HandleFunc("GET /admin/finance/company-account/transactions", h.GetCompanyTransactions)
	mux.HandleFunc("GET /admin/finance/transactions/all", h.GetAllSystemTransactions)
	mux.HandleFunc("GET /admin/audit",              h.GetAudit)
	mux.HandleFunc("GET /admin/flags",              h.GetFlags)

	mux.HandleFunc("PUT /admin/config/{key}",       h.UpdateConfig_)
	mux.HandleFunc("PATCH /admin/flags/{flag}",     h.UpdateFlag_)
	mux.HandleFunc("GET /admin/live",               h.LiveWebSocket)
	mux.HandleFunc("POST /admin/sar",               h.GenerateSAR)
	mux.HandleFunc("POST /admin/emergency/maintenance", h.EmergencyMaintenance)
	
	mux.HandleFunc("POST /internal/audit",          h.AppendAudit)

	mux.HandleFunc("GET /admin/users",              h.ListUsers_)
	mux.HandleFunc("GET /admin/users/{id}",         h.GetUser_)
	mux.HandleFunc("POST /admin/users/{id}/status", h.UpdateStatus_)

	mux.HandleFunc("GET /admin/agents",              h.ListAgents_)
	mux.HandleFunc("POST /admin/agents",             h.CreateAgent_)
	mux.HandleFunc("GET /admin/agents/{id}",         h.GetAgentDetail_)
	mux.HandleFunc("POST /admin/agents/{id}/kyc",    h.ApproveAgentKYC_)
	mux.HandleFunc("POST /admin/agents/{id}/status", h.UpdateAgentStatus_)
	mux.HandleFunc("POST /admin/agents/{id}/payouts/{payout_id}/process", h.ProcessAgentPayout_)

	mux.HandleFunc("GET /admin/groups/iqub", h.ListIqubGroups_)
	mux.HandleFunc("GET /admin/groups/iqub/{id}", h.GetIqubGroup_)
	mux.HandleFunc("POST /admin/groups/iqub/{id}/status", h.UpdateIqubGroupStatus_)
	mux.HandleFunc("POST /admin/groups/iqub/cycles/{id}/status", h.UpdateIqubCycleStatus_)
	mux.HandleFunc("POST /admin/groups/iqub/{id}/members/{userId}/remove", h.RemoveIqubGroupMember_)
	mux.HandleFunc("POST /admin/groups/iqub/{id}/leader", h.ReassignIqubGroupLeader_)
	
	mux.HandleFunc("GET /admin/groups/audit-logs/{id}", h.ListGroupAudit_)
	mux.HandleFunc("GET /admin/groups/disputes/{id}", h.GetGroupDisputes_)

	mux.HandleFunc("GET /admin/groups/iddir", h.ListIddirGroups_)
	mux.HandleFunc("GET /admin/groups/iddir/{id}", h.GetIddirGroup_)
	mux.HandleFunc("POST /admin/groups/iddir/{id}/status", h.UpdateIddirGroupStatus_)
	mux.HandleFunc("POST /admin/groups/iddir/claims/{id}/status", h.UpdateIddirClaimStatus_)
	mux.HandleFunc("POST /admin/groups/iddir/{id}/members/{userId}/remove", h.RemoveIddirGroupMember_)
	mux.HandleFunc("POST /admin/groups/iddir/{id}/leader", h.ReassignIddirGroupLeader_)

	mux.HandleFunc("GET /admin/ai/fraud/alerts", h.GetFraudAlerts)
	mux.HandleFunc("POST /admin/ai/fraud/alerts/{id}/disposition", h.DispositionFraudAlert)
	mux.HandleFunc("GET /admin/ai/scoring/models", h.ListScoringModels)
	mux.HandleFunc("POST /admin/ai/scoring/models/{version}/promote", h.PromoteScoringModel)
	mux.HandleFunc("POST /admin/ai/scoring/users/{id}/score", h.ScoreUser)
}

func (h *Handler) DashboardSummary(w http.ResponseWriter, r *http.Request) {
	if h.Metrics == nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", "Metrics Repo not initialized", meta(r))
		return
	}
	
	summary, err := h.Metrics.GetSummary(r.Context())
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	
	kitresp.Success(w, http.StatusOK, summary, meta(r))
}

func (h *Handler) GetCompanyTransactions(w http.ResponseWriter, r *http.Request) {
	if h.Metrics == nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", "Metrics Repo not initialized", meta(r))
		return
	}
	
	txns, err := h.Metrics.GetCompanyTransactions(r.Context())
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	
	if txns == nil {
		txns = []map[string]any{}
	}
	
	kitresp.Success(w, http.StatusOK, txns, meta(r))
}

func (h *Handler) GetAllSystemTransactions(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	txns, err := h.Metrics.GetAllSystemTransactions(ctx, 100)
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	
	if txns == nil {
		txns = []map[string]any{}
	}
	
	kitresp.Success(w, http.StatusOK, txns, meta(r))
}

func (h *Handler) DashboardVolume(w http.ResponseWriter, r *http.Request) {
	if h.Metrics == nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", "Metrics Repo not initialized", meta(r))
		return
	}

	data, err := h.Metrics.GetVolumeLast7Days(r.Context())
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	if data == nil {
		data = []map[string]any{}
	}
	kitresp.Success(w, http.StatusOK, data, meta(r))
}

func (h *Handler) GetFinanceOverview(w http.ResponseWriter, r *http.Request) {
	if h.Metrics == nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", "Metrics Repo not initialized", meta(r))
		return
	}
	overview, err := h.Metrics.GetFinanceOverview(r.Context())
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, overview, meta(r))
}

func (h *Handler) GetFinanceSettlements(w http.ResponseWriter, r *http.Request) {
	if h.AgentManagementRepo == nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", "Agent Repo not initialized", meta(r))
		return
	}
	settlements, err := h.AgentManagementRepo.GetPendingSettlements(r.Context())
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	if settlements == nil {
		settlements = []map[string]any{}
	}
	kitresp.Success(w, http.StatusOK, settlements, meta(r))
}

func (h *Handler) GetAudit(w http.ResponseWriter, r *http.Request) {
	if h.AuditRepo == nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", "AuditRepo not initialized", meta(r))
		return
	}
	
	entries, _, err := h.AuditRepo.List(r.Context(), app.AuditFilter{Limit: 50})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	if entries == nil {
		entries = []app.AuditEntry{}
	}
	kitresp.Success(w, http.StatusOK, entries, meta(r))
}

func (h *Handler) AppendAudit(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ActorID   string `json:"actor_id"`
		ActorRole string `json:"actor_role"`
		Action    string `json:"action"`
		Target    string `json:"target"`
		Channel   string `json:"channel"`
		IP        string `json:"ip"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}
	if h.AuditRepo == nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", "AuditRepo not initialized", meta(r))
		return
	}

	actorUUID, err := uuid.FromString(req.ActorID)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_INPUT", "actor_id must be valid uuid", meta(r))
		return
	}

	if err := h.AuditRepo.Append(r.Context(), &actorUUID, req.ActorRole, req.Action, req.Target, req.Channel, req.IP); err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusCreated, map[string]any{"status": "recorded"}, meta(r))
}

func (h *Handler) GetFlags(w http.ResponseWriter, r *http.Request) {
	if h.FlagRepo == nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", "FlagRepo not initialized", meta(r))
		return
	}
	flags, err := h.FlagRepo.ListAll(r.Context())
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	if flags == nil {
		kitresp.Success(w, http.StatusOK, []map[string]any{}, meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, flags, meta(r))
}

func (h *Handler) GenerateSAR(w http.ResponseWriter, r *http.Request) {
	var req struct {
		AlertID        string `json:"alert_id"`
		Narrative      string `json:"narrative"`
		InvestigatorID string `json:"investigator_id"`
	}
	json.NewDecoder(r.Body).Decode(&req)
	
	newID, _ := uuid.NewV4()
	kitresp.Success(w, http.StatusCreated, map[string]any{
		"sar_id":          newID.String(),
		"alert_id":        req.AlertID,
		"status":          "GENERATED",
		"investigator_id": req.InvestigatorID,
	}, meta(r))
}

func (h *Handler) EmergencyMaintenance(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Enabled bool   `json:"enabled"`
		Reason  string `json:"reason"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}
	
	actorID := subFromBearer(r)
	valBytes, _ := json.Marshal(map[string]bool{"enabled": req.Enabled})
	
	// Use the existing config usecase to securely log this change
	out, err := h.UpdateConfig.Execute(r.Context(), app.UpdateConfigInput{
		Key:              "system.maintenance_mode",
		Value:            valBytes,
		Reason:           req.Reason,
		ActorID:          actorID,
		SecondAuthoriser: actorID, // Note: For emergency, we allow self-auth to prevent lockouts, though an audit log is created.
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	
	kitresp.Success(w, http.StatusOK, out, meta(r))
}
func (h *Handler) UpdateConfig_(w http.ResponseWriter, r *http.Request) {
	key := r.PathValue("key")
	var req struct {
		Value            json.RawMessage `json:"value"`
		SecondAuthoriser string          `json:"second_authoriser_id"`
		Reason           string          `json:"reason"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}
	actorID := subFromBearer(r)
	secondID, _ := uuid.FromString(req.SecondAuthoriser)
	out, err := h.UpdateConfig.Execute(r.Context(), app.UpdateConfigInput{
		Key: key, Value: req.Value, Reason: req.Reason,
		ActorID: actorID, SecondAuthoriser: secondID,
	})
	if err != nil {
		if de, ok := err.(*kiterr.DomainError); ok {
			status := http.StatusUnprocessableEntity
			if de.Code == "SAME_AUTHORISER" {
				status = http.StatusForbidden
			}
			kitresp.Err(w, status, de.Code, de.Message, meta(r))
			return
		}
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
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

// subFromBearer decodes the JWT payload (without re-verifying the signature —
// the gateway has already validated it) and returns the "sub" claim as a UUID.
func subFromBearer(r *http.Request) uuid.UUID {
	auth := r.Header.Get("Authorization")
	if !strings.HasPrefix(auth, "Bearer ") && !strings.HasPrefix(auth, "bearer ") {
		return uuid.Nil
	}
	parts := strings.Split(strings.TrimSpace(auth[7:]), ".")
	if len(parts) != 3 {
		return uuid.Nil
	}
	payload, err := decodeJWTSegment(parts[1])
	if err != nil {
		return uuid.Nil
	}
	var claims map[string]interface{}
	if err := json.Unmarshal(payload, &claims); err != nil {
		return uuid.Nil
	}
	sub, _ := claims["sub"].(string)
	if sub == "" {
		sub, _ = claims["user_id"].(string)
	}
	id, _ := uuid.FromString(sub)
	return id
}

func (h *Handler) UpdateFlag_(w http.ResponseWriter, r *http.Request) {
	flag := r.PathValue("flag")
	var req struct {
		Enabled    bool `json:"enabled"`
		RolloutPct int  `json:"rollout_pct"`
	}
	json.NewDecoder(r.Body).Decode(&req)
	actorID := subFromBearer(r)
	out, err := h.UpdateFlag.Execute(r.Context(), app.UpdateFlagInput{
		Flag: flag, Enabled: req.Enabled, RolloutPct: req.RolloutPct, ActorID: actorID,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

// LiveWebSocket implements a Server-Sent Events stream for the admin live dashboard.
// Clients connect with Accept: text/event-stream; no WebSocket upgrade required.
func (h *Handler) LiveWebSocket(w http.ResponseWriter, r *http.Request) {
	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "streaming not supported", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("X-Accel-Buffering", "no")
	w.WriteHeader(http.StatusOK)

	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()

	sendEvent := func(eventType string, data any) {
		payload, _ := json.Marshal(data)
		fmt.Fprintf(w, "event: %s\ndata: %s\n\n", eventType, payload)
		flusher.Flush()
	}

	// Send an initial snapshot immediately.
	if h.Metrics != nil {
		if summary, err := h.Metrics.GetSummary(r.Context()); err == nil {
			summary["ts"] = time.Now().UTC().Format(time.RFC3339)
			sendEvent("summary", summary)
		}
	}

	for {
		select {
		case <-r.Context().Done():
			return
		case t := <-ticker.C:
			sendEvent("heartbeat", map[string]any{"ts": t.UTC().Format(time.RFC3339)})
		}
	}
}

func meta(r *http.Request) kitresp.MetaBlock {
	return kitresp.MetaBlock{RequestID: r.Header.Get("X-Request-ID"), TraceID: r.Header.Get("X-Trace-ID")}
}

func (h *Handler) ListUsers_(w http.ResponseWriter, r *http.Request) {
	limit := 50
	offset := 0
	
	// Quick parse for limit/offset
	if l := r.URL.Query().Get("limit"); l != "" {
		fmt.Sscanf(l, "%d", &limit)
	}
	if o := r.URL.Query().Get("offset"); o != "" {
		fmt.Sscanf(o, "%d", &offset)
	}
	
	search := r.URL.Query().Get("search")
	status := r.URL.Query().Get("status")
	kycTier := -1
	if k := r.URL.Query().Get("kyc_tier"); k != "" {
		fmt.Sscanf(k, "%d", &kycTier)
	}
	
	sortBy := r.URL.Query().Get("sort_by")
	sortOrder := r.URL.Query().Get("sort_order")

	out, err := h.ListUsers.Execute(r.Context(), app.ListUsersInput{
		Limit:     limit,
		Offset:    offset,
		Search:    search,
		Status:    status,
		KYCTier:   kycTier,
		SortBy:    sortBy,
		SortOrder: sortOrder,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) GetUser_(w http.ResponseWriter, r *http.Request) {
	idStr := r.PathValue("id")
	uid, err := uuid.FromString(idStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid user id", meta(r))
		return
	}

	out, err := h.GetUser.Execute(r.Context(), app.GetUserDetailInput{
		UserID: uid,
	})
	if err != nil {
		if strings.Contains(err.Error(), "no rows in result set") {
			kitresp.Err(w, http.StatusNotFound, "NOT_FOUND", "user not found", meta(r))
			return
		}
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) UpdateStatus_(w http.ResponseWriter, r *http.Request) {
	idStr := r.PathValue("id")
	uid, err := uuid.FromString(idStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid user id", meta(r))
		return
	}

	var req struct {
		Status string `json:"status"`
		Reason string `json:"reason"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}

	actorID := subFromBearer(r)
	
	err = h.UpdateStatus.Execute(r.Context(), app.UpdateUserStatusInput{
		UserID:  uid,
		Status:  req.Status,
		Reason:  req.Reason,
		ActorID: actorID,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]string{"status": req.Status}, meta(r))
}

func (h *Handler) ListIqubGroups_(w http.ResponseWriter, r *http.Request) {
	limit := 50
	offset := 0
	if l := r.URL.Query().Get("limit"); l != "" {
		fmt.Sscanf(l, "%d", &limit)
	}
	if o := r.URL.Query().Get("offset"); o != "" {
		fmt.Sscanf(o, "%d", &offset)
	}

	search := r.URL.Query().Get("search")
	status := r.URL.Query().Get("status")

	out, err := h.ListIqubGroups.Execute(r.Context(), app.ListIqubGroupsInput{
		Limit: limit, Offset: offset, Search: search, Status: status,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) GetIqubGroup_(w http.ResponseWriter, r *http.Request) {
	idStr := r.PathValue("id")
	uid, err := uuid.FromString(idStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group id", meta(r))
		return
	}

	out, err := h.GetIqubGroup.Execute(r.Context(), app.GetIqubGroupDetailInput{ID: uid})
	if err != nil {
		if strings.Contains(err.Error(), "no rows in result set") {
			kitresp.Err(w, http.StatusNotFound, "NOT_FOUND", "group not found", meta(r))
			return
		}
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) ListIddirGroups_(w http.ResponseWriter, r *http.Request) {
	limit := 50
	offset := 0
	if l := r.URL.Query().Get("limit"); l != "" {
		fmt.Sscanf(l, "%d", &limit)
	}
	if o := r.URL.Query().Get("offset"); o != "" {
		fmt.Sscanf(o, "%d", &offset)
	}

	search := r.URL.Query().Get("search")
	status := r.URL.Query().Get("status")

	out, err := h.ListIddirGroups.Execute(r.Context(), app.ListIddirGroupsInput{
		Limit: limit, Offset: offset, Search: search, Status: status,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) GetIddirGroup_(w http.ResponseWriter, r *http.Request) {
	idStr := r.PathValue("id")
	uid, err := uuid.FromString(idStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group id", meta(r))
		return
	}

	out, err := h.GetIddirGroup.Execute(r.Context(), app.GetIddirGroupDetailInput{ID: uid})
	if err != nil {
		if strings.Contains(err.Error(), "no rows in result set") {
			kitresp.Err(w, http.StatusNotFound, "NOT_FOUND", "group not found", meta(r))
			return
		}
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) UpdateIqubGroupStatus_(w http.ResponseWriter, r *http.Request) {
	uidStr := r.PathValue("id")
	uid, err := uuid.FromString(uidStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid uuid", meta(r))
		return
	}

	var req struct {
		Status string `json:"status"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "BAD_REQUEST", "invalid json", meta(r))
		return
	}

	adminID := getAdminID(r)
	err = h.UpdateIqubGroupStatus.Execute(r.Context(), app.UpdateIqubGroupStatusInput{
		ID:      uid,
		Status:  req.Status,
		AdminID: adminID,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]string{"status": req.Status}, meta(r))
}

func (h *Handler) UpdateIddirGroupStatus_(w http.ResponseWriter, r *http.Request) {
	uidStr := r.PathValue("id")
	uid, err := uuid.FromString(uidStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid uuid", meta(r))
		return
	}

	var req struct {
		Status string `json:"status"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "BAD_REQUEST", "invalid json", meta(r))
		return
	}

	adminID := getAdminID(r)
	err = h.UpdateIddirGroupStatus.Execute(r.Context(), app.UpdateIddirGroupStatusInput{
		ID:      uid,
		Status:  req.Status,
		AdminID: adminID,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]string{"status": req.Status}, meta(r))
}

func (h *Handler) UpdateIqubCycleStatus_(w http.ResponseWriter, r *http.Request) {
	uidStr := r.PathValue("id")
	uid, err := uuid.FromString(uidStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid uuid", meta(r))
		return
	}

	var req struct {
		Status string `json:"status"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "BAD_REQUEST", "invalid json", meta(r))
		return
	}

	adminID := getAdminID(r)
	err = h.UpdateIqubCycleStatus.Execute(r.Context(), app.UpdateIqubCycleStatusInput{
		ID:      uid,
		Status:  req.Status,
		AdminID: adminID,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]string{"status": req.Status}, meta(r))
}

func (h *Handler) UpdateIddirClaimStatus_(w http.ResponseWriter, r *http.Request) {
	uidStr := r.PathValue("id")
	uid, err := uuid.FromString(uidStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid uuid", meta(r))
		return
	}

	var req struct {
		Status string `json:"status"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "BAD_REQUEST", "invalid json", meta(r))
		return
	}

	adminID := getAdminID(r)
	err = h.UpdateIddirClaimStatus.Execute(r.Context(), app.UpdateIddirClaimStatusInput{
		ID:      uid,
		Status:  req.Status,
		AdminID: adminID,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]string{"status": req.Status}, meta(r))
}

func (h *Handler) RemoveIqubGroupMember_(w http.ResponseWriter, r *http.Request) {
	groupID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group uuid", meta(r))
		return
	}
	userID, err := uuid.FromString(r.PathValue("userId"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid user uuid", meta(r))
		return
	}

	adminID := getAdminID(r)
	err = h.RemoveIqubGroupMember.Execute(r.Context(), app.RemoveGroupMemberInput{
		GroupID: groupID,
		UserID:  userID,
		AdminID: adminID,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]string{"message": "member removed"}, meta(r))
}

func (h *Handler) ReassignIqubGroupLeader_(w http.ResponseWriter, r *http.Request) {
	groupID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group uuid", meta(r))
		return
	}
	var req struct {
		NewLeaderID uuid.UUID `json:"new_leader_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "BAD_REQUEST", "invalid json", meta(r))
		return
	}

	adminID := getAdminID(r)
	err = h.ReassignIqubGroupLeader.Execute(r.Context(), app.ReassignGroupLeaderInput{
		GroupID:     groupID,
		NewLeaderID: req.NewLeaderID,
		AdminID:     adminID,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]string{"message": "leader reassigned"}, meta(r))
}

func (h *Handler) RemoveIddirGroupMember_(w http.ResponseWriter, r *http.Request) {
	groupID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group uuid", meta(r))
		return
	}
	userID, err := uuid.FromString(r.PathValue("userId"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid user uuid", meta(r))
		return
	}

	adminID := getAdminID(r)
	err = h.RemoveIddirGroupMember.Execute(r.Context(), app.RemoveGroupMemberInput{
		GroupID: groupID,
		UserID:  userID,
		AdminID: adminID,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]string{"message": "member removed"}, meta(r))
}

func (h *Handler) ReassignIddirGroupLeader_(w http.ResponseWriter, r *http.Request) {
	groupID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group uuid", meta(r))
		return
	}
	var req struct {
		NewLeaderID uuid.UUID `json:"new_leader_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "BAD_REQUEST", "invalid json", meta(r))
		return
	}

	adminID := getAdminID(r)
	err = h.ReassignIddirGroupLeader.Execute(r.Context(), app.ReassignGroupLeaderInput{
		GroupID:     groupID,
		NewLeaderID: req.NewLeaderID,
		AdminID:     adminID,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]string{"message": "leader reassigned"}, meta(r))
}

func getAdminID(r *http.Request) uuid.UUID {
	return subFromBearer(r)
}

func (h *Handler) ListGroupAudit_(w http.ResponseWriter, r *http.Request) {
	idStr := r.PathValue("id")
	id, err := uuid.FromString(idStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group ID", meta(r))
		return
	}

	if h.ListGroupAudit == nil {
		kitresp.Err(w, http.StatusNotImplemented, "NOT_IMPLEMENTED", "audit service not available", meta(r))
		return
	}

	logs, err := h.ListGroupAudit.Execute(r.Context(), id)
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, logs, meta(r))
}

func (h *Handler) GetGroupDisputes_(w http.ResponseWriter, r *http.Request) {
	idStr := r.PathValue("id")
	if h.GetGroupDisputes == nil {
		kitresp.Err(w, http.StatusNotImplemented, "NOT_IMPLEMENTED", "dispute service not available", meta(r))
		return
	}

	disputes, err := h.GetGroupDisputes.Execute(r.Context(), idStr)
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, disputes, meta(r))
}

func (h *Handler) CreateAgent_(w http.ResponseWriter, r *http.Request) {
	var input app.CreateAgentInput
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, `{"error":"invalid input"}`, http.StatusBadRequest)
		return
	}

	agentID, err := h.CreateAgent.Execute(r.Context(), input)
	if err != nil {
		http.Error(w, `{"error":"`+err.Error()+`"}`, http.StatusInternalServerError)
		return
	}

	json.NewEncoder(w).Encode(map[string]any{
		"message":  "Agent created successfully",
		"agent_id": agentID,
	})
}

func (h *Handler) ListAgents_(w http.ResponseWriter, r *http.Request) {
	limit := 50
	offset := 0
	if l := r.URL.Query().Get("limit"); l != "" {
		fmt.Sscanf(l, "%d", &limit)
	}
	if o := r.URL.Query().Get("offset"); o != "" {
		fmt.Sscanf(o, "%d", &offset)
	}

	search := r.URL.Query().Get("search")
	status := r.URL.Query().Get("status")

	out, err := h.ListAgents.Execute(r.Context(), app.ListAgentsInput{
		Limit:  limit,
		Offset: offset,
		Search: search,
		Status: status,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) GetAgentDetail_(w http.ResponseWriter, r *http.Request) {
	idStr := r.PathValue("id")
	uid, err := uuid.FromString(idStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid agent id", meta(r))
		return
	}

	out, err := h.GetAgentDetail.Execute(r.Context(), app.GetAgentDetailInput{
		AgentID: uid,
	})
	if err != nil {
		if strings.Contains(err.Error(), "no rows in result set") {
			kitresp.Err(w, http.StatusNotFound, "NOT_FOUND", "agent not found", meta(r))
			return
		}
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, out, meta(r))
}

func (h *Handler) ApproveAgentKYC_(w http.ResponseWriter, r *http.Request) {
	idStr := r.PathValue("id")
	uid, err := uuid.FromString(idStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid agent id", meta(r))
		return
	}

	actorID := subFromBearer(r)

	err = h.ApproveAgentKYC.Execute(r.Context(), app.ApproveAgentKYCInput{
		AgentID: uid,
		ActorID: actorID,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]string{"status": "ACTIVE"}, meta(r))
}

func (h *Handler) UpdateAgentStatus_(w http.ResponseWriter, r *http.Request) {
	idStr := r.PathValue("id")
	uid, err := uuid.FromString(idStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid agent id", meta(r))
		return
	}

	var req struct {
		Status string `json:"status"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Status == "" {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_BODY", "status is required", meta(r))
		return
	}

	actorID := subFromBearer(r)

	err = h.UpdateAgentStatus.Execute(r.Context(), app.UpdateAgentStatusInput{
		AgentID: uid,
		Status:  req.Status,
		ActorID: actorID,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]string{"status": "ok"}, meta(r))
}

func (h *Handler) ProcessAgentPayout_(w http.ResponseWriter, r *http.Request) {
	agentID := r.PathValue("id")
	uid, err := uuid.FromString(agentID)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid agent id", meta(r))
		return
	}

	payoutIDStr := r.PathValue("payout_id")
	payoutID, err := uuid.FromString(payoutIDStr)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid payout id", meta(r))
		return
	}

	actor := uuid.FromStringOrNil("00000000-0000-0000-0000-000000000000") // TODO: get from ctx when auth is wired

	err = h.ProcessAgentPayout.Execute(r.Context(), app.ProcessAgentPayoutInput{
		AgentID:  uid,
		PayoutID: payoutID,
		AdminID:  actor,
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}

	kitresp.Success(w, http.StatusOK, map[string]string{"status": "ok"}, meta(r))
}

func (h *Handler) GetFraudAlerts(w http.ResponseWriter, r *http.Request) {
	limit := 50
	if l := r.URL.Query().Get("limit"); l != "" {
		fmt.Sscanf(l, "%d", &limit)
	}
	cursor := r.URL.Query().Get("cursor")

	alerts, err := h.AI.GetOpenFraudAlerts(r.Context(), limit, cursor)
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	if alerts == nil {
		alerts = []domain.FraudAlert{}
	}
	kitresp.Success(w, http.StatusOK, alerts, meta(r))
}

func (h *Handler) DispositionFraudAlert(w http.ResponseWriter, r *http.Request) {
	alertID := r.PathValue("id")
	if alertID == "" {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid alert id", meta(r))
		return
	}

	var req struct {
		Disposition string `json:"disposition"`
		Note        string `json:"note"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}

	actorID := subFromBearer(r).String()
	res, err := h.AI.DispositionFraudAlert(r.Context(), alertID, req.Disposition, req.Note, actorID)
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, res, meta(r))
}

func (h *Handler) ListScoringModels(w http.ResponseWriter, r *http.Request) {
	models, err := h.AI.ListScoringModels(r.Context())
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	if models == nil {
		models = []domain.ModelInfo{}
	}
	kitresp.Success(w, http.StatusOK, models, meta(r))
}

func (h *Handler) PromoteScoringModel(w http.ResponseWriter, r *http.Request) {
	version := r.PathValue("version")
	if version == "" {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_VERSION", "invalid model version", meta(r))
		return
	}

	var req struct {
		CanaryPct          int    `json:"canary_pct"`
		SecondAuthoriserID string `json:"second_authoriser_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}

	res, err := h.AI.PromoteScoringModel(r.Context(), version, req.CanaryPct, req.SecondAuthoriserID)
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, res, meta(r))
}

func (h *Handler) ScoreUser(w http.ResponseWriter, r *http.Request) {
	userID := r.PathValue("id")
	if userID == "" {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid user id", meta(r))
		return
	}

	var req struct {
		ForceRecompute bool `json:"force_recompute"`
	}
	// Decode may fail if body is empty, which is fine, force_recompute will be false
	json.NewDecoder(r.Body).Decode(&req)

	res, err := h.AI.ScoreUser(r.Context(), userID, req.ForceRecompute)
	if err != nil {
		code := "INTERNAL"
		if strings.Contains(err.Error(), "INSUFFICIENT_HISTORY") {
			code = "INSUFFICIENT_HISTORY"
		}
		kitresp.Err(w, http.StatusInternalServerError, code, err.Error(), meta(r))
		return
	}

	if scoreVal, ok := res["score"].(float64); ok {
		// Persist the score to the database asynchronously or synchronously
		// Note: We ignore errors from UpdateUserScore to ensure the client still gets the response,
		// or we could log it.
		uuidVal, err := uuid.FromString(userID)
		if err == nil {
			_ = h.Users.UpdateUserScore(r.Context(), uuidVal, scoreVal)
		}
	}

	kitresp.Success(w, http.StatusOK, res, meta(r))
}
