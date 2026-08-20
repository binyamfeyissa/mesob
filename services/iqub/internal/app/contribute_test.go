package app

import (
	"context"
	"testing"
	"errors"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/iqub/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestContribute_Success(t *testing.T) {
	groupID := uuid.Must(uuid.NewV4())
	userID := uuid.Must(uuid.NewV4())
	poolID := uuid.Must(uuid.NewV4())
	
	uc := &ContributeUseCase{
		Groups: &mockGroupRepo{
			groups: map[uuid.UUID]*domain.Group{
				groupID: {
					ID:            groupID,
					Status:        domain.GroupActive,
					CycleMinor:    100000,
					PoolAccountID: &poolID,
				},
			},
		},
		Memberships: &mockMembershipRepo{
			memberships: map[uuid.UUID]*domain.Membership{
				uuid.Must(uuid.NewV4()): {
					GroupID: groupID,
					UserID:  userID,
				},
			},
		},
		Ledger: &mockLedger{},
		Events: &mockEventPub{},
		Identity: &mockIdentity{walletAccountID: uuid.Must(uuid.NewV4()).String()},
	}

	in := ContributeInput{
		GroupID:        groupID,
		UserID:         userID,
		CycleID:        uuid.Must(uuid.NewV4()),
		IdempotencyKey: "idem-1",
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.CycleStatus != string(domain.CycleStatePaid) {
		t.Errorf("expected cycle status PAID, got %v", out.CycleStatus)
	}
}

func TestContribute_NotMember(t *testing.T) {
	groupID := uuid.Must(uuid.NewV4())
	
	uc := &ContributeUseCase{
		Groups: &mockGroupRepo{
			groups: map[uuid.UUID]*domain.Group{
				groupID: {
					ID:            groupID,
					Status:        domain.GroupActive,
					CycleMinor:    100000,
				},
			},
		},
		Memberships: &mockMembershipRepo{
			memberships: make(map[uuid.UUID]*domain.Membership), // empty
		},
		Ledger: &mockLedger{},
		Events: &mockEventPub{},
		Identity: &mockIdentity{walletAccountID: uuid.Must(uuid.NewV4()).String()},
	}

	in := ContributeInput{
		GroupID:        groupID,
		UserID:         uuid.Must(uuid.NewV4()),
		CycleID:        uuid.Must(uuid.NewV4()),
		IdempotencyKey: "idem-1",
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	var de *kiterr.DomainError
	if !errors.As(err, &de) || de.Code != "NOT_MEMBER" {
		t.Errorf("expected NOT_MEMBER error, got %v", err)
	}
}
