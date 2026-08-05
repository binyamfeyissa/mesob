package app

import (
	"context"
	"testing"
	"errors"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/agent/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestCashIn_Success(t *testing.T) {
	agentUserID := uuid.Must(uuid.NewV4())
	floatAcctID := uuid.Must(uuid.NewV4())
	
	uc := &CashInUseCase{
		Agents: &mockAgentRepo{
			agents: map[uuid.UUID]*domain.Agent{
				uuid.Must(uuid.NewV4()): {
					UserID:         agentUserID,
					Status:         domain.AgentActive,
					FloatAccountID: &floatAcctID,
				},
			},
		},
		Ledger: &mockLedger{
			balances: map[string]int64{
				floatAcctID.String(): 50000,
			},
		},
		Identity: &mockIdentity{
			users: map[string]string{
				"+251911223344": "user-acct-1",
			},
		},
		Events: &mockEventPub{},
	}

	in := CashInInput{
		AgentUserID:    agentUserID,
		UserMSISDN:     "+251911223344",
		AmountMinor:    1000,
		IdempotencyKey: "idem-1",
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.AgentFloatMinor != 50000 {
		t.Errorf("expected float minor 50000, got %v", out.AgentFloatMinor)
	}
	if out.UserCreditedMinor != 1000 {
		t.Errorf("expected credited minor 1000, got %v", out.UserCreditedMinor)
	}
}

func TestCashIn_AgentSuspended(t *testing.T) {
	agentUserID := uuid.Must(uuid.NewV4())
	
	uc := &CashInUseCase{
		Agents: &mockAgentRepo{
			agents: map[uuid.UUID]*domain.Agent{
				uuid.Must(uuid.NewV4()): {
					UserID: agentUserID,
					Status: domain.AgentSuspended,
				},
			},
		},
		Ledger: &mockLedger{},
		Identity: &mockIdentity{},
		Events: &mockEventPub{},
	}

	in := CashInInput{
		AgentUserID: agentUserID,
		AmountMinor: 1000,
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	var de *kiterr.DomainError
	if !errors.As(err, &de) || de.Code != "AGENT_SUSPENDED" {
		t.Errorf("expected AGENT_SUSPENDED error, got %v", err)
	}
}
