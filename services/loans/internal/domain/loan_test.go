package domain

import (
	"testing"
)

func TestLoan_IsActive(t *testing.T) {
	loan := &Loan{
		Status: LoanActive,
	}

	if !loan.IsActive() {
		t.Error("expected IsActive to be true")
	}

	loan.Status = LoanRepaid
	if loan.IsActive() {
		t.Error("expected IsActive to be false")
	}
}

func TestLoan_ApplyRepayment(t *testing.T) {
	loan := &Loan{
		OutstandingMinor: 5000,
		Status:           LoanActive,
	}

	loan.ApplyRepayment(2000)
	if loan.OutstandingMinor != 3000 {
		t.Errorf("expected 3000, got %v", loan.OutstandingMinor)
	}
	if loan.Status != LoanActive {
		t.Errorf("expected ACTIVE, got %v", loan.Status)
	}

	loan.ApplyRepayment(3500)
	if loan.OutstandingMinor != 0 {
		t.Errorf("expected 0, got %v", loan.OutstandingMinor)
	}
	if loan.Status != LoanRepaid {
		t.Errorf("expected REPAID, got %v", loan.Status)
	}
}
