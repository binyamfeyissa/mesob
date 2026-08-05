package app

import (
	"context"
	"testing"
	"errors"
	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/branch/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestResolveDispute_SuccessRefund(t *testing.T) {
	disputeID := uuid.Must(uuid.NewV4())

	uc := &ResolveDisputeUseCase{
		Disputes: &mockDisputeRepo{
			disputes: map[uuid.UUID]*domain.Dispute{
				disputeID: {
					ID:            disputeID,
					TransactionID: uuid.Must(uuid.NewV4()),
				},
			},
		},
		Ledger: &mockLedger{},
		Events: &mockEventPub{},
	}

	in := ResolveDisputeInput{
		DisputeID:        disputeID,
		OfficerID:        uuid.Must(uuid.NewV4()),
		SecondAuthoriser: uuid.Must(uuid.NewV4()),
		Resolution:       "REFUND",
		Reason:           "Fraud",
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.Status != "RESOLVED" {
		t.Errorf("expected RESOLVED, got %v", out.Status)
	}
	if out.ReversalTxnID == nil {
		t.Error("expected reversal txn id to be populated")
	}
}

func TestResolveDispute_SameAuthoriser(t *testing.T) {
	officerID := uuid.Must(uuid.NewV4())

	uc := &ResolveDisputeUseCase{}

	in := ResolveDisputeInput{
		DisputeID:        uuid.Must(uuid.NewV4()),
		OfficerID:        officerID,
		SecondAuthoriser: officerID, // Same
		Resolution:       "REFUND",
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if !errors.Is(err, kiterr.ErrSameAuthoriser) {
		t.Errorf("expected ErrSameAuthoriser, got %v", err)
	}
}
