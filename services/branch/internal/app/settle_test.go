package app

import (
	"context"
	"testing"
	"errors"
	"github.com/gofrs/uuid"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestSettle_Success(t *testing.T) {
	uc := &SettleUseCase{
		Settlements: &mockSettlementRepo{},
		Ledger:      &mockLedger{},
		Events:      &mockEventPub{},
	}

	in := SettleInput{
		AgentID:          uuid.Must(uuid.NewV4()),
		OfficerID:        uuid.Must(uuid.NewV4()),
		SecondAuthoriser: uuid.Must(uuid.NewV4()),
		AmountMinor:      50000,
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.Status != "CONFIRMED" {
		t.Errorf("expected CONFIRMED, got %v", out.Status)
	}
}

func TestSettle_SameAuthoriser(t *testing.T) {
	officerID := uuid.Must(uuid.NewV4())
	uc := &SettleUseCase{}

	in := SettleInput{
		OfficerID:        officerID,
		SecondAuthoriser: officerID, // Same
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if !errors.Is(err, kiterr.ErrSameAuthoriser) {
		t.Errorf("expected ErrSameAuthoriser, got %v", err)
	}
}
