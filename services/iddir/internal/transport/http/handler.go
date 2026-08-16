package http

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/iddir/internal/app"
	"github.com/mesob-wallet/iddir/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
	kitresp "github.com/mesob-wallet/go-kit/response"
)

type Handler struct {
	PayPremium  *app.PayPremiumUseCase
	FileClaim   *app.FileClaimUseCase
	Memberships app.MembershipRepository
}

func RegisterRoutes(mux *http.ServeMux, h *Handler) {
	mux.HandleFunc("GET /iddir/groups", h.ListGroups)
	mux.HandleFunc("POST /iddir/groups", h.CreateGroup)
	mux.HandleFunc("GET /iddir/groups/{id}", h.GetGroup)
	mux.HandleFunc("POST /iddir/groups/{id}/premium", h.PayPremium_)
	mux.HandleFunc("POST /iddir/groups/{id}/claims", h.FileClaim_)
	mux.HandleFunc("GET /iddir/groups/{id}/claims", h.ListClaims)
	mux.HandleFunc("GET /iddir/groups/{id}/claims/{claimId}", h.GetClaim)
	
	mux.HandleFunc("GET /iddir/groups/{id}/members", h.ListMembers)
	mux.HandleFunc("POST /iddir/groups/{id}/members/agent-add", h.AgentAddMember)
	mux.HandleFunc("DELETE /iddir/groups/{id}/members/agent-remove", h.AgentRemoveMember)
}

func (h *Handler) ListGroups(w http.ResponseWriter, r *http.Request) {
	userID, _ := authFromBearer(r)
	if h.PayPremium == nil || h.PayPremium.Groups == nil {
		kitresp.Success(w, http.StatusOK, []any{}, meta(r))
		return
	}
	groups, err := h.PayPremium.Groups.ListByUserID(r.Context(), userID)
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	if groups == nil {
		groups = []app.GroupWithCoverage{}
	}
	kitresp.Success(w, http.StatusOK, groups, meta(r))
}

func (h *Handler) CreateGroup(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name         string `json:"name"`
		Description  string `json:"description"`
		PremiumMinor int64  `json:"premium_minor"`
		Frequency      string `json:"frequency"`
		BenefitMinor   int64  `json:"benefit_minor"`
		WillContribute bool   `json:"will_contribute"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}
	leaderID, role := authFromBearer(r)
	id, _ := uuid.NewV7()
	group := &domain.IddirGroup{
		ID:           id,
		Name:         req.Name,
		Description:  req.Description,
		PremiumMinor: req.PremiumMinor,
		Frequency:    req.Frequency,
		BenefitMinor: req.BenefitMinor,
		Status:       "FORMING",
		LeaderID:     leaderID,
		CreatedAt:    time.Now().UTC(),
	}
	if h.PayPremium != nil && h.PayPremium.Groups != nil {
		if err := h.PayPremium.Groups.Save(r.Context(), group); err != nil {
			kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
			return
		}
	}
	// Auto-enroll the leader as the first member unless agent opted out
	if h.Memberships != nil {
		skipEnroll := role == "AGENT" && !req.WillContribute
		if !skipEnroll {
			_ = h.Memberships.Save(r.Context(), id, leaderID) // non-fatal
		}
	}
	kitresp.Success(w, http.StatusCreated, map[string]any{
		"group_id": id.String(),
		"status":   "FORMING",
	}, meta(r))
}

func (h *Handler) GetGroup(w http.ResponseWriter, r *http.Request) {
	groupID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group id", meta(r))
		return
	}
	if h.PayPremium == nil || h.PayPremium.Groups == nil {
		kitresp.Err(w, http.StatusServiceUnavailable, "GROUP_UNAVAILABLE", "group repository not configured", meta(r))
		return
	}
	g, err := h.PayPremium.Groups.FindByID(r.Context(), groupID)
	if err != nil {
		kitresp.Err(w, http.StatusNotFound, "NOT_FOUND", "group not found", meta(r))
		return
	}
	var membersCount int
	if h.Memberships != nil {
		membersCount, _ = h.Memberships.CountByGroup(r.Context(), groupID)
	}
	
	kitresp.Success(w, http.StatusOK, map[string]any{
		"group_id":           g.ID.String(),
		"name":               g.Name,
		"description":        g.Description,
		"premium_minor":      g.PremiumMinor,
		"benefit_minor":      g.BenefitMinor,
		"frequency":          g.Frequency,
		"status":             g.Status,
		"leader_id":          g.LeaderID.String(),
		"total_members":      membersCount,
		"pool_balance_minor": 0,
	}, meta(r))
}

func (h *Handler) ListClaims(w http.ResponseWriter, r *http.Request) {
	groupID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group id", meta(r))
		return
	}
	if h.FileClaim == nil || h.FileClaim.Claims == nil {
		kitresp.Success(w, http.StatusOK, []any{}, meta(r))
		return
	}
	memberID, _ := authFromBearer(r)
	claims, err := h.FileClaim.Claims.ListByGroupAndMember(r.Context(), groupID, memberID)
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	if claims == nil {
		claims = []domain.Claim{}
	}
	kitresp.Success(w, http.StatusOK, claims, meta(r))
}

func (h *Handler) PayPremium_(w http.ResponseWriter, r *http.Request) {
	groupID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group id", meta(r))
		return
	}
	var req struct {
		Period         string `json:"period"`
		IdempotencyKey string `json:"idempotency_key"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}
	if req.IdempotencyKey == "" {
		kitresp.Err(w, http.StatusBadRequest, "MISSING_IDEMPOTENCY_KEY", "idempotency_key required", meta(r))
		return
	}
	memberID, _ := authFromBearer(r)
	out, err := h.PayPremium.Execute(r.Context(), app.PayPremiumInput{
		GroupID:        groupID,
		MemberID:       memberID,
		Period:         req.Period,
		IdempotencyKey: req.IdempotencyKey,
	})
	if err != nil {
		mapError(w, r, err)
		return
	}
	kitresp.Success(w, http.StatusCreated, out, meta(r))
}

func (h *Handler) FileClaim_(w http.ResponseWriter, r *http.Request) {
	groupID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group id", meta(r))
		return
	}
	var req struct {
		Type        string `json:"type"`
		Description string `json:"description"`
		EvidenceRef string `json:"evidence_ref"`
	}
	json.NewDecoder(r.Body).Decode(&req)
	memberID, _ := authFromBearer(r)
	out, err := h.FileClaim.Execute(r.Context(), app.FileClaimInput{
		GroupID:     groupID,
		MemberID:    memberID,
		Type:        req.Type,
		Description: req.Description,
		EvidenceRef: req.EvidenceRef,
	})
	if err != nil {
		mapError(w, r, err)
		return
	}
	kitresp.Success(w, http.StatusCreated, out, meta(r))
}

func (h *Handler) GetClaim(w http.ResponseWriter, r *http.Request) {
	claimID, err := uuid.FromString(r.PathValue("claimId"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid claim id", meta(r))
		return
	}
	if h.FileClaim == nil || h.FileClaim.Claims == nil {
		kitresp.Err(w, http.StatusServiceUnavailable, "CLAIM_UNAVAILABLE", "claim repository not configured", meta(r))
		return
	}
	claim, err := h.FileClaim.Claims.FindByID(r.Context(), claimID)
	if err != nil {
		kitresp.Err(w, http.StatusNotFound, "NOT_FOUND", "claim not found", meta(r))
		return
	}
	kitresp.Success(w, http.StatusOK, claim, meta(r))
}

func mapError(w http.ResponseWriter, r *http.Request, err error) {
	if de, ok := err.(*kiterr.DomainError); ok {
		status := http.StatusUnprocessableEntity
		switch de.Code {
		case "GROUP_NOT_FOUND", "NOT_FOUND":
			status = http.StatusNotFound
		case "GROUP_UNAVAILABLE", "CLAIM_UNAVAILABLE":
			status = http.StatusServiceUnavailable
		case "GROUP_INACTIVE":
			status = http.StatusConflict
		}
		kitresp.Err(w, status, de.Code, de.Message, meta(r))
		return
	}
	kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
}

func (h *Handler) ListMembers(w http.ResponseWriter, r *http.Request) {
	groupID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group id", meta(r))
		return
	}
	if h.Memberships == nil {
		kitresp.Success(w, http.StatusOK, map[string]any{"data": []any{}}, meta(r))
		return
	}
	memberships, err := h.Memberships.ListByGroup(r.Context(), groupID)
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	
	rows := make([]map[string]any, 0, len(memberships))
	for _, m := range memberships {
		rows = append(rows, map[string]any{
			"user_id":   m.UserID.String(),
			"joined_at": m.JoinedAt.Format(time.RFC3339),
		})
	}
	kitresp.Success(w, http.StatusOK, map[string]any{
		"data": rows,
	}, meta(r))
}

func (h *Handler) AgentAddMember(w http.ResponseWriter, r *http.Request) {
	groupID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group id", meta(r))
		return
	}
	callerID, role := authFromBearer(r)
	if role != "AGENT" {
		kitresp.Err(w, http.StatusForbidden, "FORBIDDEN", "only agents can perform this action", meta(r))
		return
	}
	var req struct {
		UserID string `json:"user_id"`
		Msisdn string `json:"msisdn"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}
	var targetUserID uuid.UUID
	if req.UserID != "" {
		targetUserID, err = uuid.FromString(req.UserID)
		if err != nil {
			kitresp.Err(w, http.StatusBadRequest, "INVALID_USER_ID", "invalid user id", meta(r))
			return
		}
	} else if req.Msisdn != "" {
		targetUserID = uuid.NewV5(uuid.NamespaceURL, "msisdn:"+req.Msisdn)
	} else {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", "user_id or msisdn required", meta(r))
		return
	}
	
	if h.PayPremium == nil || h.PayPremium.Groups == nil {
		kitresp.Err(w, http.StatusServiceUnavailable, "GROUP_UNAVAILABLE", "group repo not configured", meta(r))
		return
	}
	
	group, err := h.PayPremium.Groups.FindByID(r.Context(), groupID)
	if err != nil {
		kitresp.Err(w, http.StatusNotFound, "NOT_FOUND", "group not found", meta(r))
		return
	}
	
	if group.LeaderID != callerID {
		kitresp.Err(w, http.StatusForbidden, "FORBIDDEN", "only the creator agent can add members directly", meta(r))
		return
	}
	
	if h.Memberships == nil {
		kitresp.Err(w, http.StatusServiceUnavailable, "MEMBERSHIP_UNAVAILABLE", "membership repo not configured", meta(r))
		return
	}
	
	if err := h.Memberships.Save(r.Context(), groupID, targetUserID); err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	
	kitresp.Success(w, http.StatusCreated, map[string]string{
		"status": "ADDED",
	}, meta(r))
}

func (h *Handler) AgentRemoveMember(w http.ResponseWriter, r *http.Request) {
	groupID, err := uuid.FromString(r.PathValue("id"))
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_ID", "invalid group id", meta(r))
		return
	}
	callerID, role := authFromBearer(r)
	if role != "AGENT" {
		kitresp.Err(w, http.StatusForbidden, "FORBIDDEN", "only agents can perform this action", meta(r))
		return
	}
	var req struct {
		UserID string `json:"user_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_REQUEST", err.Error(), meta(r))
		return
	}
	targetUserID, err := uuid.FromString(req.UserID)
	if err != nil {
		kitresp.Err(w, http.StatusBadRequest, "INVALID_USER_ID", "invalid user id", meta(r))
		return
	}
	
	if h.PayPremium == nil || h.PayPremium.Groups == nil {
		kitresp.Err(w, http.StatusServiceUnavailable, "GROUP_UNAVAILABLE", "group repo not configured", meta(r))
		return
	}
	
	group, err := h.PayPremium.Groups.FindByID(r.Context(), groupID)
	if err != nil {
		kitresp.Err(w, http.StatusNotFound, "NOT_FOUND", "group not found", meta(r))
		return
	}
	
	if group.LeaderID != callerID {
		kitresp.Err(w, http.StatusForbidden, "FORBIDDEN", "only the creator agent can remove members directly", meta(r))
		return
	}
	
	if h.Memberships == nil {
		kitresp.Err(w, http.StatusServiceUnavailable, "MEMBERSHIP_UNAVAILABLE", "membership repo not configured", meta(r))
		return
	}
	
	if err := h.Memberships.Remove(r.Context(), groupID, targetUserID); err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), meta(r))
		return
	}
	
	kitresp.Success(w, http.StatusOK, map[string]string{
		"status": "REMOVED",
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

func authFromBearer(r *http.Request) (uuid.UUID, string) {
	auth := r.Header.Get("Authorization")
	if !strings.HasPrefix(auth, "Bearer ") && !strings.HasPrefix(auth, "bearer ") {
		return uuid.Nil, ""
	}
	parts := strings.Split(strings.TrimSpace(auth[7:]), ".")
	if len(parts) != 3 {
		return uuid.Nil, ""
	}
	payload, err := decodeJWTSegment(parts[1])
	if err != nil {
		return uuid.Nil, ""
	}
	var claims map[string]any
	if err := json.Unmarshal(payload, &claims); err != nil {
		return uuid.Nil, ""
	}
	sub, _ := claims["sub"].(string)
	if sub == "" {
		sub, _ = claims["user_id"].(string)
	}
	id, _ := uuid.FromString(sub)
	role, _ := claims["role"].(string)
	return id, role
}

func meta(r *http.Request) kitresp.MetaBlock {
	return kitresp.MetaBlock{RequestID: r.Header.Get("X-Request-ID"), TraceID: r.Header.Get("X-Trace-ID")}
}
