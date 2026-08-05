package app

import (
	"context"
	"testing"
	"github.com/mesob-wallet/ussd/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type mockSessionStore struct {
	sessions map[string]*domain.Session
}
func (m *mockSessionStore) Get(ctx context.Context, sessionID string) (*domain.Session, error) {
	s, ok := m.sessions[sessionID]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return s, nil
}
func (m *mockSessionStore) Save(ctx context.Context, s *domain.Session) error {
	if m.sessions == nil {
		m.sessions = make(map[string]*domain.Session)
	}
	m.sessions[s.ID] = s
	return nil
}
func (m *mockSessionStore) Delete(ctx context.Context, sessionID string) error {
	delete(m.sessions, sessionID)
	return nil
}

func TestCallback_NewSession(t *testing.T) {
	uc := &CallbackUseCase{
		Sessions: &mockSessionStore{},
	}

	in := CallbackInput{
		SessionID:   "s1",
		MSISDN:      "+251911",
		Input:       "",
		ServiceCode: "*123#",
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if !out.Continue {
		t.Error("expected continue true")
	}
	if out.Message == "" {
		t.Error("expected menu message")
	}
}

func TestCallback_ExistingSession(t *testing.T) {
	uc := &CallbackUseCase{
		Sessions: &mockSessionStore{
			sessions: map[string]*domain.Session{
				"s1": {
					ID:     "s1",
					MSISDN: "+251911",
					State:  domain.StateMain,
					Lang:   "en",
				},
			},
		},
	}

	in := CallbackInput{
		SessionID: "s1",
		Input:     "0", // exit
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.Continue {
		t.Error("expected continue false on exit")
	}
}
