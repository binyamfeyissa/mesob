package app

import (
	"context"
	"testing"
	"errors"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/agent/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestCashOut_Success(t *testing.T) {
	agentUserID := uuid.Must(uuid.NewV4())
	floatAcctID := uuid.Must(uuid.NewV4())
	
	uc := &CashOutUseCase{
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
				floatAcctID.String(): 60000,
			},
		},
		Identity: &mockIdentity{
			users: map[string]string{
				"+251911223344": "user-acct-1",
			},
		},
		Events: &mockEventPub{},
	}

	in := CashOutInput{
		AgentUserID:    agentUserID,
		UserMSISDN:     "+251911223344",
		AmountMinor:    1000,
		AuthCode:       "123456",
		IdempotencyKey: "idem-1",
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.AgentFloatMinor != 60000 {
		t.Errorf("expected float minor 60000, got %v", out.AgentFloatMinor)
	}
}

func TestCashOut_MissingAuthCode(t *testing.T) {
	agentUserID := uuid.Must(uuid.NewV4())
	
	uc := &CashOutUseCase{
		Agents: &mockAgentRepo{
			agents: map[uuid.UUID]*domain.Agent{
				uuid.Must(uuid.NewV4()): {
					UserID: agentUserID,
					Status: domain.AgentActive,
				},
			},
		},
		Ledger: &mockLedger{},
		Identity: &mockIdentity{},
		Events: &mockEventPub{},
	}

	in := CashOutInput{
		AgentUserID: agentUserID,
		AmountMinor: 1000,
		AuthCode:    "", // missing
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	var de *kiterr.DomainError
	if !errors.As(err, &de) || de.Code != "MISSING_AUTH_CODE" {
		t.Errorf("expected MISSING_AUTH_CODE error, got %v", err)
	}
}
