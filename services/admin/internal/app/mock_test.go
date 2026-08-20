package app

import (
	"context"
	"encoding/json"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/admin/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type mockConfigRepo struct {
	configs map[string]*domain.ConfigItem
}
func (m *mockConfigRepo) FindByKey(ctx context.Context, key string) (*domain.ConfigItem, error) {
	c, ok := m.configs[key]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return c, nil
}
func (m *mockConfigRepo) Save(ctx context.Context, item *domain.ConfigItem) error {
	if m.configs == nil {
		m.configs = make(map[string]*domain.ConfigItem)
	}
	m.configs[item.Key] = item
	return nil
}
func (m *mockConfigRepo) SaveHistory(ctx context.Context, key string, value json.RawMessage, version int, changedBy uuid.UUID, reason string) error {
	return nil
}

type mockFlagRepo struct {
	flags map[string]*domain.FeatureFlag
}
func (m *mockFlagRepo) FindByName(ctx context.Context, name string) (*domain.FeatureFlag, error) {
	f, ok := m.flags[name]
	if !ok {
		return nil, kiterr.ErrNotFound
	}
	return f, nil
}
func (m *mockFlagRepo) Update(ctx context.Context, flag *domain.FeatureFlag) error {
	if m.flags == nil {
		m.flags = make(map[string]*domain.FeatureFlag)
	}
	m.flags[flag.Name] = flag
	return nil
}

func (m *mockFlagRepo) ListAll(ctx context.Context) ([]domain.FeatureFlag, error) {
	var list []domain.FeatureFlag
	for _, f := range m.flags {
		list = append(list, *f)
	}
	return list, nil
}

type mockAuditRepo struct {
}
func (m *mockAuditRepo) Append(ctx context.Context, actorID *uuid.UUID, actorRole, action, target, channel, ip string) error {
	return nil
}
func (m *mockAuditRepo) List(ctx context.Context, filter AuditFilter) ([]AuditEntry, string, error) {
	return nil, "", nil
}
