package app

import (
	"context"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/branch/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type mockBranchRepo struct {
	branches map[uuid.UUID]*domain.Branch
}
func (m *mockBranchRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.Branch, error) {
	b, ok := m.branches[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return b, nil
}
func (m *mockBranchRepo) FindByOfficerID(ctx context.Context, officerID uuid.UUID) (*domain.Branch, error) {
	for _, b := range m.branches {
		if b.OfficerID != nil && *b.OfficerID == officerID {
			return b, nil
		}
	}
	return nil, kiterr.ErrNotFound
}

type mockDisputeRepo struct {
	disputes map[uuid.UUID]*domain.Dispute
}
func (m *mockDisputeRepo) Save(ctx context.Context, d *domain.Dispute) error {
	m.disputes[d.ID] = d
	return nil
}
func (m *mockDisputeRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.Dispute, error) {
	d, ok := m.disputes[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return d, nil
}
func (m *mockDisputeRepo) Update(ctx context.Context, d *domain.Dispute) error {
	m.disputes[d.ID] = d
	return nil
}

type mockSettlementRepo struct {
	settlements map[uuid.UUID]*domain.Settlement
}
func (m *mockSettlementRepo) Save(ctx context.Context, s *domain.Settlement) error {
	if m.settlements == nil {
		m.settlements = make(map[uuid.UUID]*domain.Settlement)
	}
	m.settlements[s.ID] = s
	return nil
}

type mockLedger struct {
}
func (m *mockLedger) PostTransaction(ctx context.Context, txnType, idemKey, initiatedBy, channel string, entries []LedgerEntry) (string, error) {
	return uuid.Must(uuid.NewV4()).String(), nil
}
func (m *mockLedger) ReverseTransaction(ctx context.Context, txnID, idemKey, reason, authorisedBy string) (string, error) {
	return uuid.Must(uuid.NewV4()).String(), nil
}

type mockIdentity struct {
}
func (m *mockIdentity) GetUserKYCTier(ctx context.Context, userID string) (int8, error) {
	return 1, nil
}
func (m *mockIdentity) UpgradeTier(ctx context.Context, userID string, tier int8) error {
	return nil
}

type mockEventPub struct {}
func (m *mockEventPub) Publish(ctx context.Context, eventType, aggregateID string, payload any) error {
	return nil
}
