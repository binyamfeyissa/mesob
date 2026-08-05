package domain

import (
	"testing"
	"github.com/gofrs/uuid"
)

func TestAgent_IsActive(t *testing.T) {
	agent := &Agent{
		ID:     uuid.Must(uuid.NewV4()),
		Status: AgentActive,
	}

	if !agent.IsActive() {
		t.Error("expected IsActive to be true")
	}

	agent.Status = AgentSuspended
	if agent.IsActive() {
		t.Error("expected IsActive to be false")
	}
}

func TestAgent_FloatIsLow(t *testing.T) {
	agent := &Agent{
		FloatLimitMinor: 100000,
	}
	
	// Threshold is 100000 / 5 = 20000

	if !agent.FloatIsLow(10000) {
		t.Error("expected FloatIsLow to be true when below threshold")
	}

	if agent.FloatIsLow(25000) {
		t.Error("expected FloatIsLow to be false when above threshold")
	}
}
