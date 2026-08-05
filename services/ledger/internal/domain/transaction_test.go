package domain

import (
	"testing"
	"github.com/gofrs/uuid"
	kiterr "github.com/mesob-wallet/go-kit/errors"
	"errors"
)

func TestNewBalancedTransaction_Success(t *testing.T) {
	acc1 := uuid.Must(uuid.NewV4())
	acc2 := uuid.Must(uuid.NewV4())

	entries := []Entry{
		{AccountID: acc1, Direction: Debit, AmountMinor: 100},
		{AccountID: acc2, Direction: Credit, AmountMinor: 100},
	}

	txn, err := NewBalancedTransaction("PAYMENT", "idem-123", uuid.Must(uuid.NewV4()).String(), "USSD", entries)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if txn == nil {
		t.Fatal("expected transaction, got nil")
	}
	if txn.Type != "PAYMENT" {
		t.Errorf("expected type PAYMENT, got %v", txn.Type)
	}
	if txn.IdempotencyKey != "idem-123" {
		t.Errorf("expected idem-123, got %v", txn.IdempotencyKey)
	}
	if len(txn.Entries) != 2 {
		t.Errorf("expected 2 entries, got %d", len(txn.Entries))
	}
	if txn.Status != "POSTED" {
		t.Errorf("expected status POSTED, got %v", txn.Status)
	}
}

func TestNewBalancedTransaction_TooFewEntries(t *testing.T) {
	entries := []Entry{
		{AccountID: uuid.Must(uuid.NewV4()), Direction: Debit, AmountMinor: 100},
	}

	_, err := NewBalancedTransaction("PAYMENT", "idem-123", uuid.Must(uuid.NewV4()).String(), "USSD", entries)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if !errors.Is(err, kiterr.ErrUnbalanced) {
		t.Errorf("expected ErrUnbalanced, got %v", err)
	}
}

func TestNewBalancedTransaction_NegativeAmount(t *testing.T) {
	acc1 := uuid.Must(uuid.NewV4())
	acc2 := uuid.Must(uuid.NewV4())

	entries := []Entry{
		{AccountID: acc1, Direction: Debit, AmountMinor: -100},
		{AccountID: acc2, Direction: Credit, AmountMinor: -100},
	}

	_, err := NewBalancedTransaction("PAYMENT", "idem-123", uuid.Must(uuid.NewV4()).String(), "USSD", entries)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if err.Error() != "amount_minor must be positive" {
		t.Errorf("expected 'amount_minor must be positive', got %v", err)
	}
}

func TestNewBalancedTransaction_ZeroAmount(t *testing.T) {
	acc1 := uuid.Must(uuid.NewV4())
	acc2 := uuid.Must(uuid.NewV4())

	entries := []Entry{
		{AccountID: acc1, Direction: Debit, AmountMinor: 0},
		{AccountID: acc2, Direction: Credit, AmountMinor: 0},
	}

	_, err := NewBalancedTransaction("PAYMENT", "idem-123", uuid.Must(uuid.NewV4()).String(), "USSD", entries)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if err.Error() != "amount_minor must be positive" {
		t.Errorf("expected 'amount_minor must be positive', got %v", err)
	}
}

func TestNewBalancedTransaction_Unbalanced(t *testing.T) {
	acc1 := uuid.Must(uuid.NewV4())
	acc2 := uuid.Must(uuid.NewV4())

	entries := []Entry{
		{AccountID: acc1, Direction: Debit, AmountMinor: 100},
		{AccountID: acc2, Direction: Credit, AmountMinor: 50},
	}

	_, err := NewBalancedTransaction("PAYMENT", "idem-123", uuid.Must(uuid.NewV4()).String(), "USSD", entries)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	if !errors.Is(err, kiterr.ErrUnbalanced) {
		t.Errorf("expected ErrUnbalanced, got %v", err)
	}
}

func TestNewBalancedTransaction_MultipleEntriesBalanced(t *testing.T) {
	acc1 := uuid.Must(uuid.NewV4())
	acc2 := uuid.Must(uuid.NewV4())
	acc3 := uuid.Must(uuid.NewV4())

	entries := []Entry{
		{AccountID: acc1, Direction: Debit, AmountMinor: 100},
		{AccountID: acc2, Direction: Credit, AmountMinor: 50},
		{AccountID: acc3, Direction: Credit, AmountMinor: 50},
	}

	txn, err := NewBalancedTransaction("PAYMENT", "idem-123", uuid.Must(uuid.NewV4()).String(), "USSD", entries)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if len(txn.Entries) != 3 {
		t.Errorf("expected 3 entries, got %d", len(txn.Entries))
	}
}
