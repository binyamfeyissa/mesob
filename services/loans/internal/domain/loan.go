package domain

import (
	"time"
	"github.com/gofrs/uuid"
)

type LoanStatus string
const (
	LoanActive    LoanStatus = "ACTIVE"
	LoanOverdue   LoanStatus = "OVERDUE"
	LoanRepaid    LoanStatus = "REPAID"
	LoanDeclined  LoanStatus = "DECLINED"
	LoanDefaulted LoanStatus = "DEFAULTED"
)

type Loan struct {
	ID               uuid.UUID  `json:"loan_id"`
	UserID           uuid.UUID  `json:"user_id"`
	PrincipalMinor   int64      `json:"principal_minor"`
	FeeMinor         int64      `json:"fee_minor"`
	OutstandingMinor int64      `json:"outstanding_minor"`
	ScoreID          *uuid.UUID `json:"score_id,omitempty"`
	Status           LoanStatus `json:"status"`
	Mode             string     `json:"mode"`
	DueDate          time.Time  `json:"due_date"`
	MFIFacilityID    *string    `json:"mfi_facility_id,omitempty"`
	Purpose          string     `json:"purpose"`
	RepaidAt         *time.Time `json:"repaid_at,omitempty"`
	CreatedAt        time.Time  `json:"created_at"`
}

func (l *Loan) IsActive() bool { return l.Status == LoanActive }

func (l *Loan) ApplyRepayment(amountMinor int64) {
	l.OutstandingMinor -= amountMinor
	if l.OutstandingMinor <= 0 {
		l.OutstandingMinor = 0
		l.Status = LoanRepaid
		now := time.Now()
		l.RepaidAt = &now
	}
}

type Repayment struct {
	ID            uuid.UUID
	LoanID        uuid.UUID
	AmountMinor   int64
	TransactionID *uuid.UUID
	CreatedAt     time.Time
}

type LoanTransaction struct {
	Type          string // "DISBURSEMENT" or "REPAYMENT"
	AmountMinor   int64
	TransactionID *uuid.UUID
	CreatedAt     time.Time
}
