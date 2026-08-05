package app

import (
	"context"
	"testing"
	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/loans/internal/domain"
)

func TestApplyLoan_Success(t *testing.T) {
	uc := &ApplyLoanUseCase{
		Loans: &mockLoanRepo{
			loans: make(map[uuid.UUID]*domain.Loan),
		},
		Scoring: &mockScoringClient{
			score: domain.CreditScore{
				ScoreID:      uuid.Must(uuid.NewV4()).String(),
				CeilingMinor: 10000,
			},
		},
		Ledger: &mockLedger{},
		MFI:    &mockMFI{},
		Events: &mockEventPub{},
	}

	in := ApplyLoanInput{
		UserID:      uuid.Must(uuid.NewV4()),
		AmountMinor: 5000,
		TermDays:    30,
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.Decision != "APPROVED" {
		t.Errorf("expected APPROVED, got %v", out.Decision)
	}
	if out.FeeMinor != 250 { // 5000 / 20 = 250
		t.Errorf("expected fee 250, got %v", out.FeeMinor)
	}
}

func TestApplyLoan_ExceedsCeiling(t *testing.T) {
	uc := &ApplyLoanUseCase{
		Loans: &mockLoanRepo{},
		Scoring: &mockScoringClient{
			score: domain.CreditScore{
				ScoreID:      uuid.Must(uuid.NewV4()).String(),
				CeilingMinor: 10000,
			},
		},
	}

	in := ApplyLoanInput{
		UserID:      uuid.Must(uuid.NewV4()),
		AmountMinor: 15000,
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.Decision != "DECLINED" {
		t.Errorf("expected DECLINED, got %v", out.Decision)
	}
	if len(out.Reasons) == 0 || out.Reasons[0] != "requested amount exceeds credit ceiling" {
		t.Errorf("expected reason 'requested amount exceeds credit ceiling', got %v", out.Reasons)
	}
}

func TestApplyLoan_ExistingActiveLoan(t *testing.T) {
	userID := uuid.Must(uuid.NewV4())
	uc := &ApplyLoanUseCase{
		Loans: &mockLoanRepo{
			loans: map[uuid.UUID]*domain.Loan{
				uuid.Must(uuid.NewV4()): {
					UserID: userID,
					Status: domain.LoanActive,
				},
			},
		},
		Scoring: &mockScoringClient{
			score: domain.CreditScore{
				CeilingMinor: 10000,
			},
		},
	}

	in := ApplyLoanInput{
		UserID:      userID,
		AmountMinor: 5000,
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.Decision != "DECLINED" {
		t.Errorf("expected DECLINED, got %v", out.Decision)
	}
	if len(out.Reasons) == 0 || out.Reasons[0] != "existing active loan" {
		t.Errorf("expected reason 'existing active loan', got %v", out.Reasons)
	}
}
