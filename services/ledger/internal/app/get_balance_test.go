package app

import (
	"context"
	"testing"
	"errors"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/ledger/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestGetBalance_Success(t *testing.T) {
	accID := uuid.Must(uuid.NewV4())
	uc := &GetBalanceUseCase{
		Accounts: &mockAccountRepo{
			accounts: map[uuid.UUID]*domain.Account{
				accID: {ID: accID, Currency: "ETB"},
			},
			balances: map[uuid.UUID]int64{
				accID: 2500,
			},
		},
	}

	out, err := uc.Execute(context.Background(), accID)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.BalanceMinor != 2500 {
		t.Errorf("expected 2500, got %d", out.BalanceMinor)
	}
	if out.Currency != "ETB" {
		t.Errorf("expected ETB, got %v", out.Currency)
	}
}

func TestGetBalance_NotFound(t *testing.T) {
	accID := uuid.Must(uuid.NewV4())
	uc := &GetBalanceUseCase{
		Accounts: &mockAccountRepo{
			accounts: make(map[uuid.UUID]*domain.Account),
			balances: make(map[uuid.UUID]int64),
		},
	}

	_, err := uc.Execute(context.Background(), accID)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if !errors.Is(err, kiterr.ErrNotFound) {
		t.Errorf("expected ErrNotFound, got %v", err)
	}
}
