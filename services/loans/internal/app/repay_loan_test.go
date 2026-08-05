package app

import (
	"context"
	"testing"
	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/loans/internal/domain"
)

func TestRepayLoan_Success(t *testing.T) {
	loanID := uuid.Must(uuid.NewV4())
	userID := uuid.Must(uuid.NewV4())

	uc := &RepayLoanUseCase{
		Loans: &mockLoanRepo{
			loans: map[uuid.UUID]*domain.Loan{
				loanID: {
					ID:               loanID,
					UserID:           userID,
					OutstandingMinor: 5000,
					Status:           domain.LoanActive,
				},
			},
		},
		Ledger: &mockLedger{},
		Events: &mockEventPub{},
	}

	in := RepayLoanInput{
		LoanID:      loanID,
		UserID:      userID,
		AmountMinor: 2000,
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.OutstandingMinor != 3000 {
		t.Errorf("expected outstanding 3000, got %v", out.OutstandingMinor)
	}
	if out.Status != "ACTIVE" {
		t.Errorf("expected ACTIVE, got %v", out.Status)
	}

	// Repay remainder
	in.AmountMinor = 3000
	out, err = uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.OutstandingMinor != 0 {
		t.Errorf("expected outstanding 0, got %v", out.OutstandingMinor)
	}
	if out.Status != "REPAID" {
		t.Errorf("expected REPAID, got %v", out.Status)
	}
}

func TestRepayLoan_InvalidState(t *testing.T) {
	loanID := uuid.Must(uuid.NewV4())
	userID := uuid.Must(uuid.NewV4())

	uc := &RepayLoanUseCase{
		Loans: &mockLoanRepo{
			loans: map[uuid.UUID]*domain.Loan{
				loanID: {
					ID:     loanID,
					UserID: userID,
					Status: domain.LoanRepaid,
				},
			},
		},
	}

	in := RepayLoanInput{
		LoanID:      loanID,
		UserID:      userID,
		AmountMinor: 2000,
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if err.Error() != "loan cannot be repaid in state REPAID" {
		t.Errorf("unexpected error message: %v", err)
	}
}
