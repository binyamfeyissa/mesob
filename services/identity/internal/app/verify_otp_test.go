package app

import (
	"context"
	"testing"
	"errors"

	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestVerifyOTP_Success(t *testing.T) {
	otpService := &mockOTP{
		sent:   make(map[string]string),
		verify: map[string]string{
			"reg-1": "1234",
		},
	}
	uc := &VerifyOTPUseCase{
		OTP: otpService,
	}

	in := VerifyOTPInput{
		RegistrationID: "reg-1",
		OTP:            "1234",
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if !out.Verified {
		t.Error("expected Verified to be true")
	}
	if out.ChallengeToken == "" {
		t.Error("expected ChallengeToken")
	}
}

func TestVerifyOTP_InvalidOTP(t *testing.T) {
	otpService := &mockOTP{
		sent:   make(map[string]string),
		verify: map[string]string{
			"reg-1": "1234",
		},
	}
	uc := &VerifyOTPUseCase{
		OTP: otpService,
	}

	in := VerifyOTPInput{
		RegistrationID: "reg-1",
		OTP:            "wrong",
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	var de *kiterr.DomainError
	if !errors.As(err, &de) || de.Code != "OTP_INVALID" {
		t.Errorf("expected OTP_INVALID error, got %v", err)
	}
}
