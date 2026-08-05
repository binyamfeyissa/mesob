package domain

import (
	"testing"
	"github.com/gofrs/uuid"
)

func TestNewGroup(t *testing.T) {
	leaderID := uuid.Must(uuid.NewV4())
	group, err := NewGroup("Test Iqub", 100000, "WEEKLY", 10, "RANDOM", leaderID)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if group == nil {
		t.Fatal("expected group, got nil")
	}
	if group.Name != "Test Iqub" {
		t.Errorf("expected name Test Iqub, got %v", group.Name)
	}
	if group.CycleMinor != 100000 {
		t.Errorf("expected CycleMinor 100000, got %v", group.CycleMinor)
	}
	if group.Frequency != "WEEKLY" {
		t.Errorf("expected Frequency WEEKLY, got %v", group.Frequency)
	}
	if group.MemberLimit != 10 {
		t.Errorf("expected MemberLimit 10, got %v", group.MemberLimit)
	}
	if group.PayoutOrder != "RANDOM" {
		t.Errorf("expected PayoutOrder RANDOM, got %v", group.PayoutOrder)
	}
	if group.Status != GroupForming {
		t.Errorf("expected Status FORMING, got %v", group.Status)
	}
	if group.LeaderID != leaderID {
		t.Errorf("expected LeaderID %v, got %v", leaderID, group.LeaderID)
	}
	if len(group.JoinCode) != 8 {
		t.Errorf("expected JoinCode length 8, got %d", len(group.JoinCode))
	}
}
