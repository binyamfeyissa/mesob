package app

import (
	"context"
	"fmt"
	"time"
	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/loans/internal/domain"
)

type RepayLoanInput struct {
	LoanID         uuid.UUID
	UserID         uuid.UUID
	AmountMinor    int64
	IdempotencyKey string
}

type RepayLoanOutput struct {
	LoanID           string `json:"loan_id"`
	OutstandingMinor int64  `json:"outstanding_minor"`
	Status           string `json:"status"`
}

type RepayLoanUseCase struct {
	Loans  LoanRepository
	Ledger LedgerClient
	Events EventPublisher
}

func (uc *RepayLoanUseCase) Execute(ctx context.Context, in RepayLoanInput) (*RepayLoanOutput, error) {
	loan, err := uc.Loans.FindByID(ctx, in.LoanID)
	if err != nil {
		return nil, err
	}
	if loan.UserID != in.UserID && in.UserID != (uuid.UUID{}) {
		return nil, &notFoundError{in.LoanID.String()}
	}
	if loan.Status != "ACTIVE" && loan.Status != "OVERDUE" {
		return nil, &invalidStateError{string(loan.Status)}
	}

	var txnIDStr string
	if uc.Ledger != nil {
		walletAccountID := UserWalletAccountID(loan.UserID)
		clearingAccountID := "00000000-0000-7000-8000-900000000001"
		txnIDStr, err = uc.Ledger.PostTransaction(ctx, "LOAN_REPAYMENT", in.IdempotencyKey,
			in.UserID.String(), "APP", []LedgerEntry{
				{AccountID: walletAccountID, Direction: "D", AmountMinor: in.AmountMinor},
				{AccountID: clearingAccountID, Direction: "C", AmountMinor: in.AmountMinor},
			})
		if err != nil {
			return nil, err
		}
	}

	loan.ApplyRepayment(in.AmountMinor)
	if err := uc.Loans.Update(ctx, loan); err != nil {
		return nil, err
	}

	repID, _ := uuid.NewV7()
	var txnID *uuid.UUID
	if txnIDStr != "" {
		id, err := uuid.FromString(txnIDStr)
		if err == nil {
			txnID = &id
		}
	}
	rep := &domain.Repayment{
		ID:            repID,
		LoanID:        loan.ID,
		AmountMinor:   in.AmountMinor,
		TransactionID: txnID,
		CreatedAt:     time.Now().UTC(),
	}
	uc.Loans.SaveRepayment(ctx, rep)

	if uc.Events != nil {
		uc.Events.Publish(ctx, "LoanRepaid", loan.ID.String(), map[string]any{
			"amount_minor":     in.AmountMinor,
			"outstanding_minor": loan.OutstandingMinor,
			"status":           string(loan.Status),
		})
	}

	return &RepayLoanOutput{
		LoanID:           loan.ID.String(),
		OutstandingMinor: loan.OutstandingMinor,
		Status:           string(loan.Status),
	}, nil
}

type notFoundError struct{ id string }
func (e *notFoundError) Error() string { return "not found: " + e.id }

type invalidStateError struct{ status string }
func (e *invalidStateError) Error() string { return fmt.Sprintf("loan cannot be repaid in state %s", e.status) }

func UserWalletAccountID(userID uuid.UUID) string {
	s := userID.String()
	if len(s) == 36 {
		return "00000000" + s[8:24] + "2" + s[25:]
	}
	return s
}
