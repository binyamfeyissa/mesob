package http

import (
	"context"
	"encoding/json"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"github.com/redis/go-redis/v9"
	"github.com/rs/zerolog/log"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true // Allow all origins for mobile/web clients
	},
}

type WSHub struct {
	clients    map[string]map[*websocket.Conn]bool
	register   chan *Client
	unregister chan *Client
	mu         sync.RWMutex
	redis      *redis.Client
}

type Client struct {
	userID string
	conn   *websocket.Conn
}

func NewWSHub(redisURL string) *WSHub {
	opt, err := redis.ParseURL(redisURL)
	var rdb *redis.Client
	if err == nil {
		rdb = redis.NewClient(opt)
	}

	h := &WSHub{
		clients:    make(map[string]map[*websocket.Conn]bool),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		redis:      rdb,
	}
	go h.run()
	if rdb != nil {
		go h.subscribeRedis()
	}
	return h
}

func (h *WSHub) run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			if h.clients[client.userID] == nil {
				h.clients[client.userID] = make(map[*websocket.Conn]bool)
			}
			h.clients[client.userID][client.conn] = true
			h.mu.Unlock()
		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client.userID]; ok {
				if _, ok := h.clients[client.userID][client.conn]; ok {
					delete(h.clients[client.userID], client.conn)
					client.conn.Close()
				}
				if len(h.clients[client.userID]) == 0 {
					delete(h.clients, client.userID)
				}
			}
			h.mu.Unlock()
		}
	}
}

func (h *WSHub) subscribeRedis() {
	ctx := context.Background()
	pubsub := h.redis.Subscribe(ctx, "notifications:ws")
	defer pubsub.Close()

	ch := pubsub.Channel()
	for msg := range ch {
		var payload struct {
			UserID string `json:"user_id"`
			Event  any    `json:"event"`
		}
		if err := json.Unmarshal([]byte(msg.Payload), &payload); err == nil {
			h.Broadcast(payload.UserID, []byte(msg.Payload))
		}
	}
}

func (h *WSHub) Broadcast(userID string, message []byte) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	conns, ok := h.clients[userID]
	if !ok {
		return
	}
	for conn := range conns {
		conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
		err := conn.WriteMessage(websocket.TextMessage, message)
		if err != nil {
			conn.Close()
			delete(h.clients[userID], conn)
		}
	}
}

func (h *WSHub) ServeWS(w http.ResponseWriter, r *http.Request) {
	userID := subFromBearer(r)
	if userID == "" {
		// Fallback for query param (WebSockets often can't send headers from browser standard API)
		token := r.URL.Query().Get("token")
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
			userID = subFromBearer(r)
		}
	}

	if userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Error().Err(err).Msg("failed to upgrade websocket")
		return
	}

	client := &Client{userID: userID, conn: conn}
	h.register <- client

	// Keep connection alive and read messages (ping/pong)
	go func() {
		defer func() {
			h.unregister <- client
		}()
		conn.SetReadLimit(512)
		conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		conn.SetPongHandler(func(string) error {
			conn.SetReadDeadline(time.Now().Add(60 * time.Second))
			return nil
		})
		for {
			_, _, err := conn.ReadMessage()
			if err != nil {
				if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
					log.Error().Err(err).Msg("websocket error")
				}
				break
			}
		}
	}()
}
