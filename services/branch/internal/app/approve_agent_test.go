package app

import (
	"context"
	"testing"
	"errors"
	"github.com/gofrs/uuid"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestApproveAgent_Success(t *testing.T) {
	uc := &ApproveAgentUseCase{
		Branches: &mockBranchRepo{},
		Events:   &mockEventPub{},
	}

	regionID := uuid.Must(uuid.NewV4())
	in := ApproveAgentInput{
		AgentID:           uuid.Must(uuid.NewV4()),
		OfficerID:         uuid.Must(uuid.NewV4()),
		OfficerRegionID:   regionID,
		AgentRegionID:     regionID,
		FloatCeilingMinor: 100000,
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.Status != "ACTIVE" {
		t.Errorf("expected ACTIVE, got %v", out.Status)
	}
}

func TestApproveAgent_OutOfRegion(t *testing.T) {
	uc := &ApproveAgentUseCase{}

	in := ApproveAgentInput{
		AgentID:           uuid.Must(uuid.NewV4()),
		OfficerID:         uuid.Must(uuid.NewV4()),
		OfficerRegionID:   uuid.Must(uuid.NewV4()),
		AgentRegionID:     uuid.Must(uuid.NewV4()), // Different
		FloatCeilingMinor: 100000,
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if !errors.Is(err, kiterr.ErrOutOfRegion) {
		t.Errorf("expected ErrOutOfRegion, got %v", err)
	}
}
