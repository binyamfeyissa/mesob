package app

import (
	"context"

	"github.com/gofrs/uuid"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type CashOutInput struct {
	AgentUserID    uuid.UUID
	UserMSISDN     string
	AmountMinor    int64
	AuthCode       string
	IdempotencyKey string
}

type CashOutOutput struct {
	TransactionID   string `json:"transaction_id"`
	AgentFloatMinor int64  `json:"agent_float_minor"`
}

type CashOutUseCase struct {
	Agents   AgentRepository
	Ledger   LedgerClient
	Identity IdentityClient
	Events   EventPublisher
	OTPStore OTPStore
}

func (uc *CashOutUseCase) Execute(ctx context.Context, in CashOutInput) (*CashOutOutput, error) {
	// 1. Find agent, verify ACTIVE
	agent, err := uc.Agents.FindByUserID(ctx, in.AgentUserID)
	if err != nil {
		return nil, &kiterr.DomainError{Code: "AGENT_NOT_FOUND", Message: "agent not found"}
	}
	if !agent.IsActive() {
		return nil, &kiterr.DomainError{Code: "AGENT_SUSPENDED", Message: "agent not active"}
	}
	if in.AmountMinor <= 0 {
		return nil, &kiterr.DomainError{Code: "INVALID_AMOUNT", Message: "amount must be positive"}
	}
	// Validate auth code (must match generated OTP)
	if in.AuthCode == "" {
		return nil, &kiterr.DomainError{Code: "MISSING_AUTH_CODE", Message: "authorisation code required"}
	}
	if uc.OTPStore != nil {
		if !uc.OTPStore.VerifyAndClearOTP(ctx, in.UserMSISDN, "cash_out", in.AuthCode) {
			return nil, &kiterr.DomainError{Code: "INVALID_OTP", Message: "invalid authorization OTP code"}
		}
	}

	// 2. Find user by MSISDN
	if uc.Identity == nil {
		return nil, &kiterr.DomainError{Code: "IDENTITY_UNAVAILABLE", Message: "identity service not configured"}
	}
	userID, userAccountID, err := uc.Identity.FindUserByMSISDN(ctx, in.UserMSISDN)
	if err != nil {
		return nil, &kiterr.DomainError{Code: "USER_NOT_FOUND", Message: "user not found"}
	}

	// 3. Post ledger: user_wallet(D) → agent_float_account(C)
	floatAccountID := ""
	if agent.FloatAccountID != nil {
		floatAccountID = agent.FloatAccountID.String()
	}
	
	// User fee (2%)
	userFeeMinor := int64(float64(in.AmountMinor) * 0.02)
	totalDebitMinor := in.AmountMinor + userFeeMinor

	entries := []LedgerEntry{
		{AccountID: userAccountID, Direction: "D", AmountMinor: totalDebitMinor},
		{AccountID: floatAccountID, Direction: "C", AmountMinor: in.AmountMinor},
	}

	if userFeeMinor > 0 {
		entries = append(entries, LedgerEntry{
			AccountID: "00000000-0000-7000-8000-900000000002",
			Direction: "C",
			AmountMinor: userFeeMinor,
		})
	}
	
	// Agent Commission (1%)
	if agent.EarningsAccountID != nil {
		commissionMinor := int64(float64(in.AmountMinor) * 0.01)
		if commissionMinor > 0 {
			entries = append(entries, 
				LedgerEntry{AccountID: "00000000-0000-7000-8000-900000000002", Direction: "D", AmountMinor: commissionMinor},
				LedgerEntry{AccountID: agent.EarningsAccountID.String(), Direction: "C", AmountMinor: commissionMinor},
			)
		}
	}

	txnID, err := uc.Ledger.PostTransaction(ctx, "CASH_OUT", in.IdempotencyKey, in.AgentUserID.String(), "AGENT", entries)
	if err != nil {
		return nil, err
	}

	// 4. Get updated float balance
	var floatMinor int64
	if uc.Ledger != nil && floatAccountID != "" {
		floatMinor, _ = uc.Ledger.GetBalance(ctx, floatAccountID)
	}

	// 5. Publish CashOutRecorded
	if uc.Events != nil {
		uc.Events.Publish(ctx, "agent.cash-out-recorded", txnID, map[string]any{
			"agent_id":     agent.ID.String(),
			"user_id":      userID,
			"user_msisdn":  in.UserMSISDN,
			"amount_minor": in.AmountMinor,
		})
	}

	return &CashOutOutput{
		TransactionID:   txnID,
		AgentFloatMinor: floatMinor,
	}, nil
}
