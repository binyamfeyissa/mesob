package app

import (
	"context"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/iddir/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type mockGroupRepo struct {
	groups map[uuid.UUID]*domain.IddirGroup
}

func (m *mockGroupRepo) Save(ctx context.Context, g *domain.IddirGroup) error {
	m.groups[g.ID] = g
	return nil
}
func (m *mockGroupRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.IddirGroup, error) {
	g, ok := m.groups[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return g, nil
}
func (m *mockGroupRepo) ListByUserID(ctx context.Context, userID uuid.UUID) ([]GroupWithCoverage, error) {
	return nil, nil
}

type mockClaimRepo struct {
	claims map[uuid.UUID]*domain.Claim
}

func (m *mockClaimRepo) Save(ctx context.Context, c *domain.Claim) error {
	m.claims[c.ID] = c
	return nil
}
func (m *mockClaimRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.Claim, error) {
	c, ok := m.claims[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return c, nil
}
func (m *mockClaimRepo) ListByGroupAndMember(ctx context.Context, groupID, memberID uuid.UUID) ([]domain.Claim, error) {
	return nil, nil
}
func (m *mockClaimRepo) UpdateStatus(ctx context.Context, id uuid.UUID, status string, settledMinor int64, txnID *uuid.UUID) error {
	return nil
}

type mockLedger struct {
}

func (m *mockLedger) PostTransaction(ctx context.Context, txnType, idemKey, initiatedBy, channel string, entries []LedgerEntry) (string, error) {
	return uuid.Must(uuid.NewV4()).String(), nil
}
func (m *mockLedger) CreateAccount(ctx context.Context, ownerType, ownerID, acctType, currency string) (string, error) {
	return uuid.Must(uuid.NewV4()).String(), nil
}

type mockEventPub struct {
}

func (m *mockEventPub) Publish(ctx context.Context, eventType, aggregateID string, payload any) error {
	return nil
}
