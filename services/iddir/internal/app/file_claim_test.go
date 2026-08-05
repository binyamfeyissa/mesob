package app

import (
	"context"
	"testing"
	"errors"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/iddir/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestFileClaim_Success(t *testing.T) {
	groupID := uuid.Must(uuid.NewV4())

	uc := &FileClaimUseCase{
		Groups: &mockGroupRepo{
			groups: map[uuid.UUID]*domain.IddirGroup{
				groupID: {
					ID:     groupID,
					Status: "ACTIVE",
				},
			},
		},
		Claims: &mockClaimRepo{
			claims: make(map[uuid.UUID]*domain.Claim),
		},
		Events: &mockEventPub{},
	}

	in := FileClaimInput{
		GroupID:     groupID,
		MemberID:    uuid.Must(uuid.NewV4()),
		Type:        "DEATH",
		Description: "Passed away",
		EvidenceRef: "doc_123",
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out == nil {
		t.Fatal("expected output, got nil")
	}
	if out.Status != "UNDER_REVIEW" {
		t.Errorf("expected UNDER_REVIEW, got %v", out.Status)
	}
}

func TestFileClaim_GroupNotFound(t *testing.T) {
	uc := &FileClaimUseCase{
		Groups: &mockGroupRepo{
			groups: make(map[uuid.UUID]*domain.IddirGroup), // empty
		},
		Claims: &mockClaimRepo{},
		Events: &mockEventPub{},
	}

	in := FileClaimInput{
		GroupID:  uuid.Must(uuid.NewV4()),
		MemberID: uuid.Must(uuid.NewV4()),
		Type:     "DEATH",
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	var de *kiterr.DomainError
	if !errors.As(err, &de) || de.Code != "GROUP_NOT_FOUND" {
		t.Errorf("expected GROUP_NOT_FOUND error, got %v", err)
	}
}
