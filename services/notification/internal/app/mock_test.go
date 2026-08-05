package app

import (
	"context"

	"github.com/mesob-wallet/notification/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type mockTemplateRepo struct {
	templates map[string]*domain.Template
}
func (m *mockTemplateRepo) FindByKeyLangChannel(ctx context.Context, key string, lang domain.Lang, channel domain.Channel) (*domain.Template, error) {
	// composite key for mock
	k := key + string(lang) + string(channel)
	t, ok := m.templates[k]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return t, nil
}
func (m *mockTemplateRepo) Upsert(ctx context.Context, t *domain.Template) error {
	if m.templates == nil {
		m.templates = make(map[string]*domain.Template)
	}
	k := t.Key + string(t.Lang) + string(t.Channel)
	m.templates[k] = t
	return nil
}

type mockDeliveryRepo struct {
	deliveries map[string]*domain.Delivery
}
func (m *mockDeliveryRepo) Save(ctx context.Context, d *domain.Delivery) error {
	if m.deliveries == nil {
		m.deliveries = make(map[string]*domain.Delivery)
	}
	m.deliveries[d.ID] = d
	return nil
}
func (m *mockDeliveryRepo) FindByID(ctx context.Context, id string) (*domain.Delivery, error) {
	d, ok := m.deliveries[id]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return d, nil
}
func (m *mockDeliveryRepo) UpdateStatus(ctx context.Context, id string, status domain.DeliveryStatus, lastErr string) error {
	return nil
}

type mockSMS struct {
	err error
}
func (m *mockSMS) Send(ctx context.Context, msisdn, body string) error {
	return m.err
}

type mockFCM struct {
}
func (m *mockFCM) Push(ctx context.Context, deviceToken, title, body string) error {
	return nil
}

type mockTelegram struct {
}
func (m *mockTelegram) Send(ctx context.Context, chatID int64, text string) error {
	return nil
}

type mockUserResolver struct {
	msisdn string
}
func (m *mockUserResolver) GetContactInfo(ctx context.Context, userID string) (string, domain.Lang, int64, string, error) {
	return m.msisdn, domain.LangAmharic, 0, "", nil
}
