package app

import (
	"context"
	"testing"
	"errors"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/identity/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestRegister_Success(t *testing.T) {
	uc := &RegisterUseCase{
		Users: &mockUserRepo{
			users: make(map[string]*domain.User),
		},
		OTP: &mockOTP{
			sent:   make(map[string]string),
			verify: make(map[string]string),
		},
	}

	in := RegisterInput{
		MSISDN:   "+251911223344",
		RegionID: uuid.Must(uuid.NewV4()).String(),
		Lang:     "am",
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out == nil {
		t.Fatal("expected output, got nil")
	}
	if out.RegistrationID == "" {
		t.Error("expected RegistrationID, got empty")
	}
}

func TestRegister_InvalidMSISDN(t *testing.T) {
	uc := &RegisterUseCase{
		Users: &mockUserRepo{
			users: make(map[string]*domain.User),
		},
		OTP: &mockOTP{},
	}

	in := RegisterInput{
		MSISDN:   "123", // invalid
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	var de *kiterr.DomainError
	if !errors.As(err, &de) || de.Code != "INVALID_MSISDN" {
		t.Errorf("expected INVALID_MSISDN error, got %v", err)
	}
}

func TestRegister_MSISDNTaken(t *testing.T) {
	activeUser := &domain.User{
		ID:     uuid.Must(uuid.NewV4()),
		MSISDN: "+251911223344",
		Status: domain.StatusActive, // taken
	}
	uc := &RegisterUseCase{
		Users: &mockUserRepo{
			users: map[string]*domain.User{
				"+251911223344": activeUser,
			},
		},
		OTP: &mockOTP{},
	}

	in := RegisterInput{
		MSISDN: "+251911223344",
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	var de *kiterr.DomainError
	if !errors.As(err, &de) || de.Code != "MSISDN_TAKEN" {
		t.Errorf("expected MSISDN_TAKEN error, got %v", err)
	}
}
