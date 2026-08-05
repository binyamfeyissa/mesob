package domain

import (
	"testing"
	"github.com/gofrs/uuid"
)

func TestNewUser(t *testing.T) {
	regionID := uuid.Must(uuid.NewV4())
	user, err := NewUser("+251911223344", regionID, "am")
	
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if user == nil {
		t.Fatal("expected user, got nil")
	}
	if user.MSISDN != "+251911223344" {
		t.Errorf("expected MSISDN, got %v", user.MSISDN)
	}
	if user.Status != StatusPending {
		t.Errorf("expected status PENDING, got %v", user.Status)
	}
	if user.PreferredLang != "am" {
		t.Errorf("expected lang am, got %v", user.PreferredLang)
	}
	if user.KYCTier != 0 {
		t.Errorf("expected KYC tier 0, got %v", user.KYCTier)
	}
}

func TestUser_ActivateAndLock(t *testing.T) {
	regionID := uuid.Must(uuid.NewV4())
	user, _ := NewUser("+251911223344", regionID, "am")

	if user.IsActive() {
		t.Error("expected IsActive false for new user")
	}

	user.Activate()
	if !user.IsActive() {
		t.Error("expected IsActive true after Activate")
	}
	if user.Status != StatusActive {
		t.Errorf("expected status ACTIVE, got %v", user.Status)
	}

	user.Lock()
	if user.IsActive() {
		t.Error("expected IsActive false after Lock")
	}
	if user.Status != StatusLocked {
		t.Errorf("expected status LOCKED, got %v", user.Status)
	}
}

func TestUser_UpgradeTier(t *testing.T) {
	regionID := uuid.Must(uuid.NewV4())
	user, _ := NewUser("+251911223344", regionID, "am")

	initialVersion := user.Version

	user.UpgradeTier(2)

	if user.KYCTier != 2 {
		t.Errorf("expected tier 2, got %v", user.KYCTier)
	}
	if user.Version != initialVersion+1 {
		t.Errorf("expected version %d, got %d", initialVersion+1, user.Version)
	}
}
