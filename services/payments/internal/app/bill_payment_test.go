package app

import (
	"context"
	"testing"
	"errors"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestBillPayment_Success(t *testing.T) {
	uc := &BillPaymentUseCase{
		Payments: &mockPaymentRepo{},
		Billers: &mockBillerRepo{
			billers: map[string]*Biller{
				"biller-1": {
					ID:         "biller-1",
					AdapterKey: "biller-1-key",
					Status:     "ACTIVE",
				},
			},
		},
		LedgerClient:  &mockLedger{},
		BillerAdapter: &mockBillerAdapter{},
		Events:        &mockEventPub{},
	}

	in := BillPaymentInput{
		UserID:      "user-1",
		BillerID:    "biller-1",
		AccountRef:  "ref-123",
		AmountMinor: 1000,
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.Status != "PENDING" {
		t.Errorf("expected PENDING, got %v", out.Status)
	}
	if out.BillerRef != "ref-1" {
		t.Errorf("expected ref-1, got %v", out.BillerRef)
	}
}

func TestBillPayment_BillerInactive(t *testing.T) {
	uc := &BillPaymentUseCase{
		Billers: &mockBillerRepo{
			billers: map[string]*Biller{
				"biller-1": {
					ID:     "biller-1",
					Status: "INACTIVE",
				},
			},
		},
	}

	in := BillPaymentInput{
		UserID:      "user-1",
		BillerID:    "biller-1",
		AmountMinor: 1000,
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	var de *kiterr.DomainError
	if !errors.As(err, &de) || de.Code != "BILLER_INACTIVE" {
		t.Errorf("expected BILLER_INACTIVE, got %v", err)
	}
}
