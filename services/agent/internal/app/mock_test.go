package app

import (
	"context"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/agent/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type mockAgentRepo struct {
	agents map[uuid.UUID]*domain.Agent
}

func (m *mockAgentRepo) FindByUserID(ctx context.Context, userID uuid.UUID) (*domain.Agent, error) {
	for _, a := range m.agents {
		if a.UserID == userID {
			return a, nil
		}
	}
	return nil, kiterr.ErrNotFound
}
func (m *mockAgentRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.Agent, error) {
	a, ok := m.agents[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return a, nil
}
func (m *mockAgentRepo) Save(ctx context.Context, a *domain.Agent) error {
	m.agents[a.ID] = a
	return nil
}
func (m *mockAgentRepo) UpdateStatus(ctx context.Context, id uuid.UUID, status domain.AgentStatus) error {
	return nil
}

type mockLedger struct {
	balances map[string]int64
}

func (m *mockLedger) PostTransaction(ctx context.Context, txnType, idemKey, initiatedBy, channel string, entries []LedgerEntry) (string, error) {
	return uuid.Must(uuid.NewV4()).String(), nil
}
func (m *mockLedger) GetBalance(ctx context.Context, accountID string) (int64, error) {
	return m.balances[accountID], nil
}

type mockIdentity struct {
	users map[string]string // msisdn -> accountID
}

func (m *mockIdentity) FindUserByMSISDN(ctx context.Context, msisdn string) (string, string, error) {
	acct, ok := m.users[msisdn]
	if !ok {
		return "", "", kiterr.ErrNotFound
	}
	return uuid.Must(uuid.NewV4()).String(), acct, nil
}

type mockEventPub struct {
}

func (m *mockEventPub) Publish(ctx context.Context, eventType, aggregateID string, payload any) error {
	return nil
}
