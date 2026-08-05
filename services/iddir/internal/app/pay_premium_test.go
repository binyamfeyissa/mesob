package app

import (
	"context"
	"testing"
	"errors"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/iddir/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestPayPremium_Success(t *testing.T) {
	groupID := uuid.Must(uuid.NewV4())
	memberID := uuid.Must(uuid.NewV4())
	poolID := uuid.Must(uuid.NewV4())

	uc := &PayPremiumUseCase{
		Groups: &mockGroupRepo{
			groups: map[uuid.UUID]*domain.IddirGroup{
				groupID: {
					ID:            groupID,
					Status:        "ACTIVE",
					PremiumMinor:  5000,
					PoolAccountID: &poolID,
				},
			},
		},
		Ledger: &mockLedger{},
		Events: &mockEventPub{},
	}

	in := PayPremiumInput{
		GroupID:        groupID,
		MemberID:       memberID,
		Period:         "2026-08",
		IdempotencyKey: "idem-1",
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out == nil {
		t.Fatal("expected output, got nil")
	}
	if out.Coverage != "2026-08" {
		t.Errorf("expected 2026-08, got %v", out.Coverage)
	}
}

func TestPayPremium_GroupInactive(t *testing.T) {
	groupID := uuid.Must(uuid.NewV4())

	uc := &PayPremiumUseCase{
		Groups: &mockGroupRepo{
			groups: map[uuid.UUID]*domain.IddirGroup{
				groupID: {
					ID:     groupID,
					Status: "DISBANDED",
				},
			},
		},
		Ledger: &mockLedger{},
		Events: &mockEventPub{},
	}

	in := PayPremiumInput{
		GroupID:  groupID,
		MemberID: uuid.Must(uuid.NewV4()),
		Period:   "2026-08",
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	var de *kiterr.DomainError
	if !errors.As(err, &de) || de.Code != "GROUP_INACTIVE" {
		t.Errorf("expected GROUP_INACTIVE error, got %v", err)
	}
}
