package infra

import (
	"context"
	"strings"
	"sync"
	"time"
)

type MemoryOTPStore struct {
	mu    sync.RWMutex
	items map[string]otpItem
}

type otpItem struct {
	code      string
	expiresAt time.Time
}

func NewMemoryOTPStore() *MemoryOTPStore {
	store := &MemoryOTPStore{
		items: make(map[string]otpItem),
	}
	go store.cleanupRoutine()
	return store
}

func key(msisdn, txnType string) string {
	cleanMSISDN := strings.TrimPrefix(strings.TrimSpace(msisdn), "+")
	return txnType + ":" + cleanMSISDN
}

func (s *MemoryOTPStore) SetOTP(ctx context.Context, msisdn, txnType, code string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.items[key(msisdn, txnType)] = otpItem{
		code:      strings.TrimSpace(code),
		expiresAt: time.Now().Add(10 * time.Minute),
	}
	return nil
}

func (s *MemoryOTPStore) VerifyAndClearOTP(ctx context.Context, msisdn, txnType, code string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	k := key(msisdn, txnType)
	item, ok := s.items[k]
	if !ok {
		return false
	}
	if time.Now().After(item.expiresAt) {
		delete(s.items, k)
		return false
	}
	if item.code == strings.TrimSpace(code) {
		delete(s.items, k)
		return true
	}
	return false
}

func (s *MemoryOTPStore) cleanupRoutine() {
	ticker := time.NewTicker(2 * time.Minute)
	for range ticker.C {
		s.mu.Lock()
		now := time.Now()
		for k, item := range s.items {
			if now.After(item.expiresAt) {
				delete(s.items, k)
			}
		}
		s.mu.Unlock()
	}
}
