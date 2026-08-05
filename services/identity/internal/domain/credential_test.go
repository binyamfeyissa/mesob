package domain

import (
	"testing"
	"time"

	"github.com/gofrs/uuid"
)

func TestHashAndVerifyPIN(t *testing.T) {
	pin := "123456"
	hash, err := HashPIN(pin)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}

	cred := &Credential{
		UserID:  uuid.Must(uuid.NewV4()),
		PINHash: hash,
	}

	// Correct PIN
	if !cred.VerifyPIN("123456") {
		t.Error("expected VerifyPIN to return true for correct PIN")
	}

	// Incorrect PIN
	if cred.VerifyPIN("654321") {
		t.Error("expected VerifyPIN to return false for incorrect PIN")
	}

	// Empty PIN
	if cred.VerifyPIN("") {
		t.Error("expected VerifyPIN to return false for empty PIN")
	}
}

func TestVerifyPIN_MalformedHash(t *testing.T) {
	cred := &Credential{
		UserID:  uuid.Must(uuid.NewV4()),
		PINHash: []byte("malformedhashwithoutcolon"),
	}

	if cred.VerifyPIN("123456") {
		t.Error("expected VerifyPIN to return false for malformed hash")
	}

	cred.PINHash = []byte("short:salt")
	if cred.VerifyPIN("123456") {
		t.Error("expected VerifyPIN to return false for invalid salt length")
	}
}

func TestCredentialLocking(t *testing.T) {
	cred := &Credential{
		UserID:      uuid.Must(uuid.NewV4()),
		FailedCount: 0,
	}

	if cred.IsLocked() {
		t.Error("expected IsLocked to be false initially")
	}

	for i := 0; i < maxFailedPIN-1; i++ {
		cred.RecordFailedAttempt()
	}

	if cred.ShouldLock() {
		t.Errorf("expected ShouldLock to be false after %d failures", maxFailedPIN-1)
	}

	cred.RecordFailedAttempt()
	if !cred.ShouldLock() {
		t.Errorf("expected ShouldLock to be true after %d failures", maxFailedPIN)
	}

	now := time.Now().Add(10 * time.Minute)
	cred.LockedUntil = &now

	if !cred.IsLocked() {
		t.Error("expected IsLocked to be true")
	}

	past := time.Now().Add(-1 * time.Minute)
	cred.LockedUntil = &past

	if cred.IsLocked() {
		t.Error("expected IsLocked to be false when LockedUntil is in the past")
	}
}
