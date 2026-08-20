package domain

import (
	"time"

	"github.com/gofrs/uuid"
)

type AdminAgent struct {
	ID            uuid.UUID `json:"id"`
	UserID        uuid.UUID `json:"user_id"`
	BusinessName  string    `json:"business_name"`
	OwnerName     string    `json:"owner_name"`
	Phone         string    `json:"phone"`
	Region        string    `json:"region"`
	TIN           string    `json:"tin"`
	NationalID    string    `json:"national_id"`
	WalletBalance float64   `json:"wallet_balance"`
	Status        string    `json:"status"`
	CreatedAt     time.Time `json:"created_at"`
}

type AgentOnboardedUser struct {
	ID        uuid.UUID `json:"id"`
	MSISDN    string    `json:"msisdn"`
	FullName  string    `json:"full_name"`
	KYCTier   int8      `json:"kyc_tier"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"created_at"`
}

type AgentGroup struct {
	ID          uuid.UUID `json:"id"`
	Name        string    `json:"name"`
	Type        string    `json:"type"` // "IQUB" or "IDDIR"
	MemberCount int       `json:"member_count"`
	AmountMinor int64     `json:"amount_minor"`
	Status      string    `json:"status"`
	CreatedAt   time.Time `json:"created_at"`
}

type AgentSettlement struct {
	ID           uuid.UUID  `json:"id"`
	BranchID     *uuid.UUID `json:"branch_id,omitempty"`
	AmountMinor  int64      `json:"amount_minor"`
	AuthorisedBy uuid.UUID  `json:"authorised_by"`
	ConfirmedAt  *time.Time `json:"confirmed_at,omitempty"`
	CreatedAt    time.Time  `json:"created_at"`
}

type AgentActionLog struct {
	ID        uuid.UUID `json:"id"`
	Action    string    `json:"action"`
	IP        string    `json:"ip"`
	Details   string    `json:"details"`
	CreatedAt time.Time `json:"created_at"`
}

type AdminAgentDetail struct {
	Agent          AdminAgent           `json:"agent"`
	Transactions   []UserTransaction    `json:"transactions"`
	OnboardedUsers []AgentOnboardedUser `json:"onboarded_users"`
	GroupsCreated  []AgentGroup         `json:"groups_created"`
	PayoutRequests []AgentSettlement    `json:"payout_requests"`
	ActionLogs     []AgentActionLog     `json:"action_logs"`
	TotalEarnings  float64              `json:"total_earnings"`
}
