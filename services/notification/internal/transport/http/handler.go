package http

import (
	"encoding/json"
	"net/http"
	"strings"
	"encoding/base64"

	kitlogging "github.com/mesob-wallet/go-kit/logging"
	kitmw "github.com/mesob-wallet/go-kit/middleware"
	kitresp "github.com/mesob-wallet/go-kit/response"
	"github.com/mesob-wallet/notification/internal/app"
	"github.com/mesob-wallet/notification/internal/domain"
	"github.com/rs/zerolog"
)

type Handler struct {
	send  *app.SendUseCase
	inbox *app.InboxUseCase
	wsHub *WSHub
	log   zerolog.Logger
}

func NewHandler(send *app.SendUseCase, inbox *app.InboxUseCase, wsHub *WSHub) *Handler {
	return &Handler{send: send, inbox: inbox, wsHub: wsHub, log: kitlogging.New("notification")}
}

func (h *Handler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /health", h.health)
	mux.HandleFunc("GET /ready", h.ready)

	chain := func(f http.HandlerFunc) http.Handler {
		return kitmw.Chain(f, kitmw.RequestID, kitmw.Recovery, kitmw.Logging)
	}

	mux.Handle("POST /notify/send", chain(h.sendNotification))
	mux.Handle("GET /notify/deliveries/{id}", chain(h.getDelivery))
	mux.Handle("PUT /notify/templates/{key}", chain(h.upsertTemplate))

	// Inbox Routes
	mux.Handle("GET /notify/in-app", chain(h.getInbox))
	mux.Handle("GET /notify/in-app/unread-count", chain(h.getUnreadCount))
	mux.Handle("PUT /notify/in-app/{id}/read", chain(h.markAsRead))
	mux.Handle("PUT /notify/in-app/read-all", chain(h.markAllAsRead))
	mux.Handle("PUT /notify/in-app/{id}/action-taken", chain(h.markActionTaken))

	// WebSocket Route
	if h.wsHub != nil {
		mux.HandleFunc("GET /notify/ws", h.wsHub.ServeWS)
	}
}

func (h *Handler) health(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"status":"ok"}`))
}

func (h *Handler) ready(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"status":"ready"}`))
}

func (h *Handler) sendNotification(w http.ResponseWriter, r *http.Request) {
	var req struct {
		UserID      string            `json:"user_id"`
		TemplateKey string            `json:"template"`
		Params      map[string]string `json:"params"`
		ChannelHint string            `json:"channel_hint"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	out, err := h.send.Execute(r.Context(), app.SendInput{
		UserID:      req.UserID,
		TemplateKey: req.TemplateKey,
		Params:      req.Params,
		ChannelHint: domain.Channel(req.ChannelHint),
	})
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), kitresp.MetaBlock{})
		return
	}
	kitresp.Success(w, http.StatusAccepted, map[string]any{"delivery_id": out.DeliveryID, "status": out.Status}, kitresp.MetaBlock{})
}

func (h *Handler) getDelivery(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if h.send.Deliveries != nil {
		d, err := h.send.Deliveries.FindByID(r.Context(), id)
		if err != nil {
			kitresp.Err(w, http.StatusNotFound, "NOT_FOUND", "delivery not found", kitresp.MetaBlock{})
			return
		}
		kitresp.Success(w, http.StatusOK, map[string]any{
			"delivery_id": d.ID,
			"user_id":     d.UserID,
			"template":    d.TemplateKey,
			"channel":     string(d.Channel),
			"status":      string(d.Status),
			"attempts":    d.Attempts,
			"created_at":  d.CreatedAt.Format("2006-01-02T15:04:05Z"),
		}, kitresp.MetaBlock{})
		return
	}
	kitresp.Success(w, http.StatusOK, map[string]any{"delivery_id": id, "status": "QUEUED"}, kitresp.MetaBlock{})
}

func (h *Handler) upsertTemplate(w http.ResponseWriter, r *http.Request) {
	key := r.PathValue("key")
	var req struct {
		Lang    string `json:"lang"`
		Channel string `json:"channel"`
		Body    string `json:"body"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	if err := h.send.UpsertTemplate(r.Context(), app.UpsertTemplateInput{
		Key:     key,
		Lang:    domain.Lang(req.Lang),
		Channel: domain.Channel(req.Channel),
		Body:    req.Body,
	}); err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), kitresp.MetaBlock{})
		return
	}
	kitresp.Success(w, http.StatusOK, map[string]string{"key": key}, kitresp.MetaBlock{})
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

// subFromBearer decodes a JWT Bearer token without verification and extracts the user ID.
func subFromBearer(r *http.Request) string {
	if xUID := r.Header.Get("X-User-Id"); xUID != "" {
		return xUID
	}
	if xUID := r.Header.Get("X-User-ID"); xUID != "" {
		return xUID
	}
	auth := r.Header.Get("Authorization")
	if strings.HasPrefix(auth, "Bearer ") || strings.HasPrefix(auth, "bearer ") {
		token := strings.TrimSpace(auth[7:])
		parts := strings.Split(token, ".")
		if len(parts) == 3 {
			payload, err := decodeJWTSegment(parts[1])
			if err == nil {
				var claims map[string]any
				if err := json.Unmarshal(payload, &claims); err == nil {
					for _, key := range []string{"sub", "user_id", "userId", "id", "uid"} {
						if val, ok := claims[key].(string); ok && val != "" {
							return val
						}
					}
				}
			}
		}
	}
	return ""
}

func (h *Handler) getInbox(w http.ResponseWriter, r *http.Request) {
	userID := subFromBearer(r)
	if userID == "" {
		kitresp.Err(w, http.StatusUnauthorized, "UNAUTHORIZED", "missing user_id in token", kitresp.MetaBlock{})
		return
	}
	
	if h.inbox == nil {
		kitresp.Err(w, http.StatusNotImplemented, "NOT_IMPLEMENTED", "inbox not configured", kitresp.MetaBlock{})
		return
	}

	notifs, err := h.inbox.GetUserNotifications(r.Context(), userID)
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), kitresp.MetaBlock{})
		return
	}
	
	if notifs == nil {
		notifs = []domain.InAppNotification{}
	}
	kitresp.Success(w, http.StatusOK, notifs, kitresp.MetaBlock{})
}

func (h *Handler) getUnreadCount(w http.ResponseWriter, r *http.Request) {
	userID := subFromBearer(r)
	if userID == "" {
		kitresp.Success(w, http.StatusOK, map[string]int{"count": 0}, kitresp.MetaBlock{})
		return
	}
	
	if h.inbox == nil {
		kitresp.Success(w, http.StatusOK, map[string]int{"count": 0}, kitresp.MetaBlock{})
		return
	}

	count, err := h.inbox.GetUnreadCount(r.Context(), userID)
	if err != nil {
		kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), kitresp.MetaBlock{})
		return
	}
	
	kitresp.Success(w, http.StatusOK, map[string]int{"count": count}, kitresp.MetaBlock{})
}

func (h *Handler) markAsRead(w http.ResponseWriter, r *http.Request) {
	userID := subFromBearer(r)
	id := r.PathValue("id")
	if userID == "" || id == "" {
		kitresp.Err(w, http.StatusBadRequest, "BAD_REQUEST", "missing inputs", kitresp.MetaBlock{})
		return
	}
	
	if h.inbox != nil {
		if err := h.inbox.MarkAsRead(r.Context(), id, userID); err != nil {
			kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), kitresp.MetaBlock{})
			return
		}
	}
	kitresp.Success(w, http.StatusOK, map[string]string{"status": "ok"}, kitresp.MetaBlock{})
}

func (h *Handler) markAllAsRead(w http.ResponseWriter, r *http.Request) {
	userID := subFromBearer(r)
	if userID == "" {
		kitresp.Err(w, http.StatusBadRequest, "BAD_REQUEST", "missing inputs", kitresp.MetaBlock{})
		return
	}
	
	if h.inbox != nil {
		if err := h.inbox.MarkAllAsRead(r.Context(), userID); err != nil {
			kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), kitresp.MetaBlock{})
			return
		}
	}
	kitresp.Success(w, http.StatusOK, map[string]string{"status": "ok"}, kitresp.MetaBlock{})
}

func (h *Handler) markActionTaken(w http.ResponseWriter, r *http.Request) {
	userID := subFromBearer(r)
	id := r.PathValue("id")
	if userID == "" || id == "" {
		kitresp.Err(w, http.StatusBadRequest, "BAD_REQUEST", "missing inputs", kitresp.MetaBlock{})
		return
	}
	
	if h.inbox != nil {
		if err := h.inbox.MarkActionTaken(r.Context(), id, userID); err != nil {
			kitresp.Err(w, http.StatusInternalServerError, "INTERNAL", err.Error(), kitresp.MetaBlock{})
			return
		}
	}
	kitresp.Success(w, http.StatusOK, map[string]string{"status": "ok"}, kitresp.MetaBlock{})
}
