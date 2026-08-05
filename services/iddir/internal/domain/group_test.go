package domain

import (
	"testing"
	"time"

	"github.com/gofrs/uuid"
)

func TestIddirGroup(t *testing.T) {
	group := &IddirGroup{
		ID:           uuid.Must(uuid.NewV4()),
		Name:         "Test Iddir",
		PremiumMinor: 5000,
		Frequency:    "MONTHLY",
		BenefitMinor: 5000000,
		Status:       "ACTIVE",
		LeaderID:     uuid.Must(uuid.NewV4()),
		CreatedAt:    time.Now(),
	}

	if group.Name != "Test Iddir" {
		t.Errorf("expected Test Iddir, got %v", group.Name)
	}
	if group.PremiumMinor != 5000 {
		t.Errorf("expected 5000, got %v", group.PremiumMinor)
	}
}

func TestClaim(t *testing.T) {
	claim := &Claim{
		ID:          uuid.Must(uuid.NewV4()),
		GroupID:     uuid.Must(uuid.NewV4()),
		MemberID:    uuid.Must(uuid.NewV4()),
		Type:        "DEATH",
		Description: "Passed away",
		Status:      "UNDER_REVIEW",
		CreatedAt:   time.Now(),
	}

	if claim.Status != "UNDER_REVIEW" {
		t.Errorf("expected UNDER_REVIEW, got %v", claim.Status)
	}
	if claim.Type != "DEATH" {
		t.Errorf("expected DEATH, got %v", claim.Type)
	}
}
