package domain

import (
	"time"

	"github.com/gofrs/uuid"
)

type AdminIqubGroup struct {
	ID             uuid.UUID `json:"id"`
	Name           string    `json:"name"`
	CycleMinor     int64     `json:"cycle_minor"`
	Frequency      string    `json:"frequency"`
	MemberLimit    int       `json:"member_limit"`
	MemberCount    int       `json:"member_count"`
	LeaderID       uuid.UUID `json:"leader_id"`
	LeaderPhone    string    `json:"leader_phone,omitempty"`
	Status         string    `json:"status"`
	CreatedAt      time.Time `json:"created_at"`
}

type AdminIddirGroup struct {
	ID             uuid.UUID `json:"id"`
	Name           string    `json:"name"`
	PremiumMinor   int64     `json:"premium_minor"`
	Frequency      string    `json:"frequency"`
	MemberCount    int       `json:"member_count"`
	LeaderID       uuid.UUID `json:"leader_id"`
	LeaderPhone    string    `json:"leader_phone,omitempty"`
	Status         string    `json:"status"`
	CreatedAt      time.Time `json:"created_at"`
}

type GroupAnalytics struct {
	CollectionRate float64 `json:"collection_rate"`
	PayoutOnTime   float64 `json:"payout_on_time"`
	DefaultRisk    float64 `json:"default_risk"`
}

type AdminIqubGroupDetail struct {
	Group     AdminIqubGroup `json:"group"`
	Members   []IqubMember   `json:"members"`
	Cycles    []IqubCycle    `json:"cycles"`
	Analytics GroupAnalytics `json:"analytics"`
}

type AdminIddirGroupDetail struct {
	Group     AdminIddirGroup `json:"group"`
	Members   []IddirMember   `json:"members"`
	Claims    []IddirClaim    `json:"claims"`
	Analytics GroupAnalytics  `json:"analytics"`
}

type IqubMember struct {
	UserID      uuid.UUID `json:"user_id"`
	Phone       string    `json:"phone_number,omitempty"`
	JoinedAt    time.Time `json:"joined_at"`
	CycleState  string    `json:"cycle_state"`
	PayoutOrder int       `json:"payout_order"`
}

type IqubCycle struct {
	ID             uuid.UUID  `json:"id"`
	Number         int        `json:"number"`
	Status         string     `json:"status"`
	DueDate        time.Time  `json:"due_date"`
	RecipientID    *uuid.UUID `json:"recipient_id,omitempty"`
	RecipientPhone string     `json:"recipient_phone,omitempty"`
}

type IddirMember struct {
	UserID   uuid.UUID `json:"user_id"`
	Phone    string    `json:"phone_number,omitempty"`
	JoinedAt time.Time `json:"joined_at"`
	Status   string    `json:"status"`
}

type IddirClaim struct {
	ID            uuid.UUID `json:"id"`
	ClaimantID    uuid.UUID `json:"claimant_id"`
	ClaimantPhone string    `json:"claimant_phone,omitempty"`
	AmountMinor   int64     `json:"amount_minor"`
	Status        string    `json:"status"`
	Reason        string    `json:"reason"`
	CreatedAt     time.Time `json:"created_at"`
}
