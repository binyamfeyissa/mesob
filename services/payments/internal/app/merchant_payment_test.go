package app

import (
	"context"
	"testing"
	"github.com/gofrs/uuid"
)

func TestMerchantPayment_Success(t *testing.T) {
	merchantID := uuid.Must(uuid.NewV4())
	payerID := uuid.Must(uuid.NewV4())
	
	uc := &MerchantPaymentUseCase{
		Merchants: &mockMerchantRepo{
			merchants: map[uuid.UUID]*Merchant{
				merchantID: {
					ID:            merchantID,
					AccountID:     "merchant-acct-1",
					CommissionPct: 2.0, // 2%
				},
			},
		},
		Ledger: &mockLedger{},
		Events: &mockEventPub{},
	}

	in := MerchantPaymentInput{
		PayerID:        payerID,
		PayerAccountID: "payer-acct-1",
		MerchantID:     merchantID,
		AmountMinor:    1000,
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.Status != "COMPLETED" {
		t.Errorf("expected COMPLETED, got %v", out.Status)
	}
}
