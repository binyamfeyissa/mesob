package app

import (
	"context"
	"testing"
	"errors"
	"encoding/json"
	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/admin/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestUpdateConfig_Success(t *testing.T) {
	uc := &UpdateConfigUseCase{
		Config: &mockConfigRepo{
			configs: map[string]*domain.ConfigItem{
				"FEE_RATE": {
					Key:     "FEE_RATE",
					Value:   json.RawMessage(`"0.01"`),
					Version: 1,
				},
			},
		},
		Audit: &mockAuditRepo{},
	}

	in := UpdateConfigInput{
		Key:              "FEE_RATE",
		Value:            json.RawMessage(`"0.02"`),
		ActorID:          uuid.Must(uuid.NewV4()),
		SecondAuthoriser: uuid.Must(uuid.NewV4()),
		Reason:           "Increase fee",
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.Key != "FEE_RATE" {
		t.Errorf("expected FEE_RATE, got %v", out.Key)
	}
	if out.Version != 2 {
		t.Errorf("expected version 2, got %v", out.Version)
	}
}

func TestUpdateConfig_SameAuthoriser(t *testing.T) {
	officerID := uuid.Must(uuid.NewV4())
	uc := &UpdateConfigUseCase{}

	in := UpdateConfigInput{
		Key:              "FEE_RATE",
		Value:            json.RawMessage(`"0.02"`),
		ActorID:          officerID,
		SecondAuthoriser: officerID, // Same
		Reason:           "Increase fee",
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if !errors.Is(err, kiterr.ErrSameAuthoriser) {
		t.Errorf("expected ErrSameAuthoriser, got %v", err)
	}
}
