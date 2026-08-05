package app

import (
	"context"
	"testing"
	"errors"
	"github.com/gofrs/uuid"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestP2P_Success(t *testing.T) {
	payerID := uuid.Must(uuid.NewV4())

	uc := &P2PUseCase{
		Fraud: &mockFraudClient{
			decision: "ALLOW",
		},
		Identity: &mockIdentity{
			users: map[string]string{
				"+251911223344": "payee-acct-1",
			},
		},
		Ledger: &mockLedger{},
		Events: &mockEventPub{},
	}

	in := P2PInput{
		PayerID:        payerID,
		PayerAccountID: "payer-acct-1",
		ToMSISDN:       "+251911223344",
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

func TestP2P_FraudBlocked(t *testing.T) {
	payerID := uuid.Must(uuid.NewV4())

	uc := &P2PUseCase{
		Fraud: &mockFraudClient{
			decision: "BLOCK",
		},
		Identity: &mockIdentity{
			users: map[string]string{
				"+251911223344": "payee-acct-1",
			},
		},
		Ledger: &mockLedger{},
	}

	in := P2PInput{
		PayerID:        payerID,
		PayerAccountID: "payer-acct-1",
		ToMSISDN:       "+251911223344",
		AmountMinor:    1000,
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if !errors.Is(err, kiterr.ErrFraudBlocked) {
		t.Errorf("expected ErrFraudBlocked, got %v", err)
	}
}
