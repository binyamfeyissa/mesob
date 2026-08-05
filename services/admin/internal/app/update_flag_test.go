package app

import (
	"context"
	"testing"
	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/admin/internal/domain"
)

func TestUpdateFlag_Success(t *testing.T) {
	uc := &UpdateFlagUseCase{
		Flags: &mockFlagRepo{
			flags: map[string]*domain.FeatureFlag{
				"NEW_UI": {
					Name:       "NEW_UI",
					Enabled:    false,
					RolloutPct: 0,
				},
			},
		},
		Audit: &mockAuditRepo{},
	}

	in := UpdateFlagInput{
		Flag:       "NEW_UI",
		Enabled:    true,
		RolloutPct: 50,
		ActorID:    uuid.Must(uuid.NewV4()),
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if !out.Enabled {
		t.Error("expected true")
	}
	if out.RolloutPct != 50 {
		t.Errorf("expected 50, got %v", out.RolloutPct)
	}
}

func TestUpdateFlag_NewFlag(t *testing.T) {
	uc := &UpdateFlagUseCase{
		Flags: &mockFlagRepo{},
		Audit: &mockAuditRepo{},
	}

	in := UpdateFlagInput{
		Flag:       "OTHER_FEATURE",
		Enabled:    true,
		RolloutPct: 100,
		ActorID:    uuid.Must(uuid.NewV4()),
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if !out.Enabled {
		t.Error("expected true")
	}
	if out.RolloutPct != 100 {
		t.Errorf("expected 100, got %v", out.RolloutPct)
	}
}
