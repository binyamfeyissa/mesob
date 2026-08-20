package app

import (
	"context"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/iqub/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type mockGroupRepo struct {
	groups map[uuid.UUID]*domain.Group
}

func (m *mockGroupRepo) Save(ctx context.Context, g *domain.Group) error {
	m.groups[g.ID] = g
	return nil
}
func (m *mockGroupRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.Group, error) {
	g, ok := m.groups[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return g, nil
}
func (m *mockGroupRepo) FindByJoinCode(ctx context.Context, code string) (*domain.Group, error) {
	return nil, nil
}
func (m *mockGroupRepo) ListByUserID(ctx context.Context, userID uuid.UUID) ([]GroupWithCycleInfo, error) {
	return nil, nil
}

func (m *mockGroupRepo) FindByIDWithCycleInfo(ctx context.Context, id uuid.UUID) (*GroupWithCycleInfo, error) {
	return nil, nil
}

type mockMembershipRepo struct {
	memberships map[uuid.UUID]*domain.Membership
}

func (m *mockMembershipRepo) Save(ctx context.Context, member *domain.Membership) error {
	m.memberships[member.ID] = member
	return nil
}
func (m *mockMembershipRepo) FindByGroupAndUser(ctx context.Context, groupID, userID uuid.UUID) (*domain.Membership, error) {
	for _, member := range m.memberships {
		if member.GroupID == groupID && member.UserID == userID {
			return member, nil
		}
	}
	return nil, kiterr.ErrNotFound
}
func (m *mockMembershipRepo) ListByUser(ctx context.Context, userID uuid.UUID) ([]domain.Membership, error) {
	return nil, nil
}
func (m *mockMembershipRepo) ListByGroup(ctx context.Context, groupID uuid.UUID) ([]domain.Membership, error) {
	return nil, nil
}
func (m *mockMembershipRepo) Remove(ctx context.Context, groupID, userID uuid.UUID) error {
	return nil
}

type mockLedger struct {
	posted int
}

func (m *mockLedger) PostTransaction(ctx context.Context, txnType, idemKey, initiatedBy, channel string, entries []LedgerEntry) (string, error) {
	m.posted++
	return uuid.Must(uuid.NewV4()).String(), nil
}
func (m *mockLedger) CreateAccount(ctx context.Context, ownerType, ownerID, acctType, currency string) (string, error) {
	return uuid.Must(uuid.NewV4()).String(), nil
}

type mockEventPub struct {
	published int
}

func (m *mockEventPub) Publish(ctx context.Context, eventType, aggregateID string, payload any) error {
	m.published++
	return nil
}

type mockIdentity struct {
	walletAccountID string
}

func (m *mockIdentity) GetUserByMSISDN(ctx context.Context, msisdn string) (*UserInfo, error) {
	return &UserInfo{AccountID: "acct-1", WalletAccountID: m.walletAccountID}, nil
}

func (m *mockIdentity) GetUserByID(ctx context.Context, userID string) (*UserInfo, error) {
	return &UserInfo{AccountID: "acct-1", WalletAccountID: m.walletAccountID}, nil
}
