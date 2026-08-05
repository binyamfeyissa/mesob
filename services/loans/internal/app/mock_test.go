package app

import (
	"context"
	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/loans/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type mockLoanRepo struct {
	loans map[uuid.UUID]*domain.Loan
}

func (m *mockLoanRepo) Save(ctx context.Context, l *domain.Loan) error {
	if m.loans == nil {
		m.loans = make(map[uuid.UUID]*domain.Loan)
	}
	m.loans[l.ID] = l
	return nil
}
func (m *mockLoanRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.Loan, error) {
	l, ok := m.loans[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return l, nil
}
func (m *mockLoanRepo) ListByUser(ctx context.Context, userID uuid.UUID) ([]domain.Loan, error) {
	var res []domain.Loan
	for _, l := range m.loans {
		if l.UserID == userID {
			res = append(res, *l)
		}
	}
	return res, nil
}
func (m *mockLoanRepo) Update(ctx context.Context, l *domain.Loan) error {
	m.loans[l.ID] = l
	return nil
}

type mockScoringClient struct {
	score domain.CreditScore
}
func (m *mockScoringClient) Score(ctx context.Context, userID string, forceRecompute bool) (*domain.CreditScore, error) {
	return &m.score, nil
}

type mockLedger struct {
}
func (m *mockLedger) PostTransaction(ctx context.Context, txnType, idemKey, initiatedBy, channel string, entries []LedgerEntry) (string, error) {
	return uuid.Must(uuid.NewV4()).String(), nil
}

type mockMFI struct {
}
func (m *mockMFI) Originate(ctx context.Context, userRef string, principalMinor int64, termDays int, scoreRef string, idemKey string) (facilityID string, err error) {
	return "fac-1", nil
}

type mockEventPub struct {}
func (m *mockEventPub) Publish(ctx context.Context, eventType, aggregateID string, payload any) error {
	return nil
}
