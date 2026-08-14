package app

import (
	"context"
	"math/rand"
	"strconv"

	"github.com/gofrs/uuid"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type RequestOTPInput struct {
	AgentUserID uuid.UUID
	UserMSISDN  string
	TxnType     string // "cash_in" or "cash_out"
}

type RequestOTPUseCase struct {
	Agents   AgentRepository
	Identity IdentityClient
	Events   EventPublisher
}

func (uc *RequestOTPUseCase) Execute(ctx context.Context, in RequestOTPInput) error {
	// 1. Verify agent
	agent, err := uc.Agents.FindByUserID(ctx, in.AgentUserID)
	if err != nil {
		return &kiterr.DomainError{Code: "AGENT_NOT_FOUND", Message: "agent not found"}
	}
	if !agent.IsActive() {
		return &kiterr.DomainError{Code: "AGENT_SUSPENDED", Message: "agent not active"}
	}

	// 2. Find customer
	if uc.Identity == nil {
		return &kiterr.DomainError{Code: "IDENTITY_UNAVAILABLE", Message: "identity service not configured"}
	}
	userIDStr, _, err := uc.Identity.FindUserByMSISDN(ctx, in.UserMSISDN)
	if err != nil {
		return &kiterr.DomainError{Code: "USER_NOT_FOUND", Message: "user not found"}
	}

	// 3. Generate fake OTP (e.g., 1111) for this exercise
	// In production, use identity/OTP service or redis cache
	code := rand.Intn(9000) + 1000 // 1000-9999
	otpStr := strconv.Itoa(code)

	// 4. Publish Event
	topic := "agent.cash-in-otp-requested"
	if in.TxnType == "cash_out" {
		topic = "agent.cash-out-otp-requested"
	}

	if uc.Events != nil {
		err := uc.Events.Publish(ctx, topic, userIDStr, map[string]string{
			"otp_code": otpStr,
		})
		if err != nil {
			return err
		}
	}

	return nil
}
