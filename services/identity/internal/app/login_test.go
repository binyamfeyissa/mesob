package app

import (
	"context"
	"testing"
	"errors"
	"time"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/identity/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

func TestLogin_Success(t *testing.T) {
	userID := uuid.Must(uuid.NewV4())
	hash, _ := domain.HashPIN("123456")
	
	uc := &LoginUseCase{
		Users: &mockUserRepo{
			users: map[string]*domain.User{
				"+251911223344": {
					ID:     userID,
					MSISDN: "+251911223344",
					Status: domain.StatusActive,
					Role:   "USER",
				},
			},
		},
		Creds: &mockCredRepo{
			creds: map[uuid.UUID]*domain.Credential{
				userID: {
					UserID:      userID,
					PINHash:     hash,
					FailedCount: 0,
				},
			},
		},
		Sessions: &mockSessionStore{},
	}

	in := LoginInput{
		MSISDN: "+251911223344",
		PIN:    "123456",
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.AccessToken != "access" || out.RefreshToken != "refresh" {
		t.Error("expected tokens")
	}
}

func TestLogin_IncorrectPIN(t *testing.T) {
	userID := uuid.Must(uuid.NewV4())
	hash, _ := domain.HashPIN("123456")
	
	uc := &LoginUseCase{
		Users: &mockUserRepo{
			users: map[string]*domain.User{
				"+251911223344": {
					ID:     userID,
					MSISDN: "+251911223344",
					Status: domain.StatusActive,
				},
			},
		},
		Creds: &mockCredRepo{
			creds: map[uuid.UUID]*domain.Credential{
				userID: {
					UserID:      userID,
					PINHash:     hash,
					FailedCount: 0,
				},
			},
		},
		Sessions: &mockSessionStore{},
	}

	in := LoginInput{
		MSISDN: "+251911223344",
		PIN:    "wrong",
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	var de *kiterr.DomainError
	if !errors.As(err, &de) || de.Code != "INVALID_PIN" {
		t.Errorf("expected INVALID_PIN error, got %v", err)
	}
}

func TestLogin_AccountLocked(t *testing.T) {
	userID := uuid.Must(uuid.NewV4())
	hash, _ := domain.HashPIN("123456")
	now := time.Now().Add(10 * time.Minute)
	
	uc := &LoginUseCase{
		Users: &mockUserRepo{
			users: map[string]*domain.User{
				"+251911223344": {
					ID:     userID,
					MSISDN: "+251911223344",
					Status: domain.StatusActive,
				},
			},
		},
		Creds: &mockCredRepo{
			creds: map[uuid.UUID]*domain.Credential{
				userID: {
					UserID:      userID,
					PINHash:     hash,
					FailedCount: 5,
					LockedUntil: &now,
				},
			},
		},
		Sessions: &mockSessionStore{},
	}

	in := LoginInput{
		MSISDN: "+251911223344",
		PIN:    "123456",
	}

	_, err := uc.Execute(context.Background(), in)
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	var de *kiterr.DomainError
	if !errors.As(err, &de) || de.Code != "ACCOUNT_LOCKED" {
		t.Errorf("expected ACCOUNT_LOCKED error, got %v", err)
	}
}
