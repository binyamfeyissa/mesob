package app

import (
	"context"

	"github.com/gofrs/uuid"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type mockFraudClient struct {
	decision string
}
func (m *mockFraudClient) Screen(ctx context.Context, userID, txnType string, amountMinor int64, counterparty, channel string) (string, float64, []string, error) {
	return m.decision, 0.0, nil, nil
}

type mockLedger struct {
}
func (m *mockLedger) PostTransaction(ctx context.Context, txnType, idemKey, initiatedBy, channel string, entries []LedgerEntry) (string, error) {
	return uuid.Must(uuid.NewV4()).String(), nil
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

type mockMerchantRepo struct {
	merchants map[uuid.UUID]*Merchant
}
func (m *mockMerchantRepo) FindByID(ctx context.Context, id uuid.UUID) (*Merchant, error) {
	merch, ok := m.merchants[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return merch, nil
}

type mockPaymentRepo struct {
}
func (m *mockPaymentRepo) SaveRef(ctx context.Context, refType, txnID, billerRef, status string) error {
	return nil
}
func (m *mockPaymentRepo) UpdateRefStatus(ctx context.Context, txnID, status string) error {
	return nil
}

type mockBillerRepo struct {
	billers map[string]*Biller
}
func (m *mockBillerRepo) FindByID(ctx context.Context, id string) (*Biller, error) {
	b, ok := m.billers[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return b, nil
}

type mockBillerAdapter struct {
}
func (m *mockBillerAdapter) Submit(ctx context.Context, billerKey, accountRef string, amountMinor int64) (string, error) {
	return "ref-1", nil
}

type mockEventPub struct {}
func (m *mockEventPub) Publish(ctx context.Context, eventType, aggregateID string, payload any) error {
	return nil
}
