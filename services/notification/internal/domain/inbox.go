package domain

import (
	"encoding/json"
	"time"
)

type NotificationStatus string

const (
	StatusUnread      NotificationStatus = "UNREAD"
	StatusRead        NotificationStatus = "READ"
	StatusActionTaken NotificationStatus = "ACTION_TAKEN"
)

type InAppNotification struct {
	ID        string             `json:"id"`
	UserID    string             `json:"user_id"`
	Type      string             `json:"type"`
	Title     string             `json:"title"`
	Message   string             `json:"message"`
	Status    NotificationStatus `json:"status"`
	Metadata  json.RawMessage    `json:"metadata,omitempty"`
	CreatedAt time.Time          `json:"created_at"`
	UpdatedAt time.Time          `json:"updated_at"`
}
