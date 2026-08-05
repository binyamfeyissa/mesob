package app

import (
	"context"
	"time"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/identity/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type mockUserRepo struct {
	users map[string]*domain.User
}

func (m *mockUserRepo) Save(ctx context.Context, u *domain.User) error {
	m.users[u.MSISDN] = u
	return nil
}
func (m *mockUserRepo) FindByMSISDN(ctx context.Context, msisdn string) (*domain.User, error) {
	u, ok := m.users[msisdn]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return u, nil
}
func (m *mockUserRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.User, error) {
	for _, u := range m.users {
		if u.ID == id {
			return u, nil
		}
	}
	return nil, kiterr.ErrNotFound
}
func (m *mockUserRepo) UpdateTier(ctx context.Context, id uuid.UUID, tier int8, version int) error {
	return nil
}
func (m *mockUserRepo) UpdateStatus(ctx context.Context, id uuid.UUID, status domain.UserStatus) error {
	for _, u := range m.users {
		if u.ID == id {
			u.Status = status
			return nil
		}
	}
	return nil
}
func (m *mockUserRepo) UpdateLanguage(ctx context.Context, id uuid.UUID, lang string) error {
	return nil
}

type mockOTP struct {
	sent   map[string]string // MSISDN -> RegID
	verify map[string]string // RegID -> OTP
}

func (m *mockOTP) Send(ctx context.Context, msisdn, lang, channel string) (string, error) {
	regID := uuid.Must(uuid.NewV4()).String()
	m.sent[msisdn] = regID
	m.verify[regID] = "1234"
	return regID, nil
}
func (m *mockOTP) Verify(ctx context.Context, regID, otp string) (string, error) {
	expected, ok := m.verify[regID]
	if !ok || expected != otp {
		return "", kiterr.ErrNotFound
	}
	delete(m.verify, regID)
	return uuid.Must(uuid.NewV4()).String(), nil
}

type mockCredRepo struct {
	creds map[uuid.UUID]*domain.Credential
}

func (m *mockCredRepo) Save(ctx context.Context, c *domain.Credential) error {
	m.creds[c.UserID] = c
	return nil
}
func (m *mockCredRepo) FindByUserID(ctx context.Context, id uuid.UUID) (*domain.Credential, error) {
	c, ok := m.creds[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return c, nil
}
func (m *mockCredRepo) IncrementFailed(ctx context.Context, id uuid.UUID) error {
	if c, ok := m.creds[id]; ok {
		c.FailedCount++
	}
	return nil
}
func (m *mockCredRepo) Lock(ctx context.Context, id uuid.UUID, until time.Time) error {
	if c, ok := m.creds[id]; ok {
		c.LockedUntil = &until
	}
	return nil
}
func (m *mockCredRepo) ResetFailed(ctx context.Context, id uuid.UUID) error {
	if c, ok := m.creds[id]; ok {
		c.FailedCount = 0
	}
	return nil
}
func (m *mockCredRepo) UpdatePINHash(ctx context.Context, id uuid.UUID, hash []byte) error {
	return nil
}

type mockSessionStore struct {
}

func (m *mockSessionStore) CreateSession(ctx context.Context, userID uuid.UUID, role string) (string, string, error) {
	return "access", "refresh", nil
}
func (m *mockSessionStore) RevokeFamily(ctx context.Context, refreshToken string) error {
	return nil
}
func (m *mockSessionStore) Rotate(ctx context.Context, refreshToken string) (string, string, error) {
	return "new_access", "new_refresh", nil
}
