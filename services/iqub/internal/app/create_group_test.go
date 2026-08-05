package app

import (
	"context"
	"testing"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/iqub/internal/domain"
)

func TestCreateGroup_Success(t *testing.T) {
	uc := &CreateGroupUseCase{
		Groups: &mockGroupRepo{
			groups: make(map[uuid.UUID]*domain.Group),
		},
		Memberships: &mockMembershipRepo{
			memberships: make(map[uuid.UUID]*domain.Membership),
		},
		Ledger: &mockLedger{},
		Events: &mockEventPub{},
	}

	in := CreateGroupInput{
		Name:        "Test Group",
		CycleMinor:  100000,
		Frequency:   "WEEKLY",
		MemberLimit: 10,
		PayoutOrder: "RANDOM",
		LeaderID:    uuid.Must(uuid.NewV4()),
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out == nil {
		t.Fatal("expected output, got nil")
	}
	if out.GroupID == "" {
		t.Error("expected GroupID, got empty")
	}
	if out.JoinCode == "" {
		t.Error("expected JoinCode, got empty")
	}
}
