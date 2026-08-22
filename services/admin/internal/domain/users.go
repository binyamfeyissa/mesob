package domain

import (
	"time"

	"github.com/gofrs/uuid"
)

type AdminUser struct {
	ID            uuid.UUID `json:"id"`
	MSISDN        string    `json:"msisdn"`
	FullName      string    `json:"full_name"`
	KYCTier       int8      `json:"kyc_tier"`
	Role          string    `json:"role"`
	Status        string    `json:"status"`
	PreferredLang string    `json:"preferred_lang"`
	CreditScore   *float64  `json:"credit_score"`
	CreatedAt     time.Time `json:"created_at"`
	LastLogin     time.Time `json:"last_login"`
}

type UserLedger struct {
	AccountID    uuid.UUID `json:"account_id"`
	Currency     string    `json:"currency"`
	BalanceMinor int64     `json:"balance_minor"`
}

type UserTransaction struct {
	ID             uuid.UUID `json:"id"`
	Type           string    `json:"type"`
	Status         string    `json:"status"`
	AmountMinor    int64     `json:"amount_minor"`
	Direction      string    `json:"direction"`
	CreatedAt      time.Time `json:"created_at"`
}

type UserIqub struct {
	ID           uuid.UUID `json:"id"`
	GroupID      uuid.UUID `json:"group_id"`
	GroupName    string    `json:"group_name"`
	PayoutOrder  int       `json:"payout_order"`
	CycleState   string    `json:"cycle_state"`
	CycleMinor   int64     `json:"cycle_minor"`
	Frequency    string    `json:"frequency"`
	JoinedAt     time.Time `json:"joined_at"`
}

type UserIddir struct {
	ID             uuid.UUID `json:"id"`
	GroupID        uuid.UUID `json:"group_id"`
	GroupName      string    `json:"group_name"`
	CoverageStatus string    `json:"coverage_status"`
	PremiumMinor   int64     `json:"premium_minor"`
	Frequency      string    `json:"frequency"`
	JoinedAt       time.Time `json:"joined_at"`
}
