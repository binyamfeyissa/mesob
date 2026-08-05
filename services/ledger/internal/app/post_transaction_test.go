package app

import (
	"context"
	"errors"
	"testing"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/ledger/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type mockAccountRepo struct {
	accounts map[uuid.UUID]*domain.Account
	balances map[uuid.UUID]int64
}

func (m *mockAccountRepo) Save(ctx context.Context, a *domain.Account) error {
	m.accounts[a.ID] = a
	return nil
}
func (m *mockAccountRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.Account, error) {
	acc, ok := m.accounts[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return acc, nil
}
func (m *mockAccountRepo) GetBalance(ctx context.Context, id uuid.UUID) (int64, error) {
	_, ok := m.accounts[id]
	if !ok {
		return 0, kiterr.ErrNotFound
	}
	return m.balances[id], nil
}

type mockTxnRepo struct {
	txns map[uuid.UUID]*domain.Transaction
	idem map[string]*domain.Transaction
}

func (m *mockTxnRepo) Save(ctx context.Context, tx *domain.Transaction) error {
	m.txns[tx.ID] = tx
	m.idem[tx.IdempotencyKey] = tx
	return nil
}
func (m *mockTxnRepo) FindByIdempotencyKey(ctx context.Context, key string) (*domain.Transaction, error) {
	tx, ok := m.idem[key]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return tx, nil
}
func (m *mockTxnRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.Transaction, error) {
	tx, ok := m.txns[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return tx, nil
}

type mockEventPub struct {
	published int
}

func (m *mockEventPub) Publish(ctx context.Context, eventType, aggregateID string, payload any) error {
	m.published++
	return nil
}

func TestPostTransaction_Success(t *testing.T) {
	acc1 := uuid.Must(uuid.NewV4())
	acc2 := uuid.Must(uuid.NewV4())

	accounts := &mockAccountRepo{
		accounts: map[uuid.UUID]*domain.Account{
			acc1: {ID: acc1, Currency: "ETB", AllowNegative: false},
			acc2: {ID: acc2, Currency: "ETB", AllowNegative: false},
		},
		balances: map[uuid.UUID]int64{
			acc1: 500, // Sufficient balance
			acc2: 100,
		},
	}
	txns := &mockTxnRepo{
		txns: make(map[uuid.UUID]*domain.Transaction),
		idem: make(map[string]*domain.Transaction),
	}
	events := &mockEventPub{}

	uc := &PostTransactionUseCase{
		Accounts:     accounts,
		Transactions: txns,
		Events:       events,
	}

	in := PostTransactionInput{
		IdempotencyKey: "idem-1",
		Type:           "PAYMENT",
		InitiatedBy:    uuid.Must(uuid.NewV4()).String(),
		Channel:        "USSD",
		Entries: []EntryInput{
			{AccountID: acc1.String(), Direction: "D", AmountMinor: 100},
			{AccountID: acc2.String(), Direction: "C", AmountMinor: 100},
		},
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out == nil {
		t.Fatal("expected output, got nil")
	}
	if out.Status != "POSTED" {
		t.Errorf("expected POSTED, got %v", out.Status)
	}
	if events.published != 1 {
		t.Errorf("expected 1 event published, got %d", events.published)
	}
}

func TestPostTransaction_IdempotencyReplay(t *testing.T) {
	idemKey := "idem-existing"
	txns := &mockTxnRepo{
		txns: make(map[uuid.UUID]*domain.Transaction),
		idem: map[string]*domain.Transaction{
			idemKey: {ID: uuid.Must(uuid.NewV4()), Status: "POSTED", IdempotencyKey: idemKey},
		},
	}

	uc := &PostTransactionUseCase{
		Accounts:     &mockAccountRepo{},
		Transactions: txns,
		Events:       &mockEventPub{},
	}

	in := PostTransactionInput{
		IdempotencyKey: idemKey,
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.Status != "POSTED" {
		t.Errorf("expected POSTED, got %v", out.Status)
	}
}

func TestPostTransaction_InsufficientBalance(t *testing.T) {
	acc1 := uuid.Must(uuid.NewV4())
	acc2 := uuid.Must(uuid.NewV4())

	accounts := &mockAccountRepo{
		accounts: map[uuid.UUID]*domain.Account{
			acc1: {ID: acc1, Currency: "ETB", AllowNegative: false},
			acc2: {ID: acc2, Currency: "ETB", AllowNegative: false},
		},
		balances: map[uuid.UUID]int64{
			acc1: 50, // Insufficient for 100 debit
			acc2: 100,
		},
	}

	uc := &PostTransactionUseCase{
		Accounts: accounts,
		Transactions: &mockTxnRepo{
			txns: make(map[uuid.UUID]*domain.Transaction),
			idem: make(map[string]*domain.Transaction),
		},
		Events: &mockEventPub{},
	}

	in := PostTransactionInput{
		IdempotencyKey: "idem-1",
		Type:           "PAYMENT",
		InitiatedBy:    uuid.Must(uuid.NewV4()).String(),
		Channel:        "USSD",
		Entries: []EntryInput{
			{AccountID: acc1.String(), Direction: "D", AmountMinor: 100},
			{AccountID: acc2.String(), Direction: "C", AmountMinor: 100},
		},
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if !errors.Is(err, kiterr.ErrInsufficientBalance) {
		t.Errorf("expected ErrInsufficientBalance, got %v", err)
	}
}
