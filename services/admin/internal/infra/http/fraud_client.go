package http

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"

	"github.com/mesob-wallet/admin/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type FraudHTTPClient struct {
	BaseURL    string
	HTTPClient *http.Client
}

func (c *FraudHTTPClient) GetOpenAlerts(ctx context.Context, limit int, cursor string) ([]domain.FraudAlert, error) {
	url := fmt.Sprintf("%s/fraud/alerts?limit=%d", c.BaseURL, limit)
	if cursor != "" {
		url += "&cursor=" + cursor
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, kiterr.New("INTERNAL", "failed to create request", false)
	}

	resp, err := c.HTTPClient.Do(req)
	if err != nil {
		return nil, kiterr.New("FRAUD_UNAVAILABLE", fmt.Sprintf("fraud service unavailable: %v", err), false)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, kiterr.New("FRAUD_ERROR", fmt.Sprintf("fraud service returned %d", resp.StatusCode), false)
	}

	var alerts []domain.FraudAlert
	if err := json.NewDecoder(resp.Body).Decode(&alerts); err != nil {
		return nil, kiterr.New("INTERNAL", "failed to decode response", false)
	}
	return alerts, nil
}

func (c *FraudHTTPClient) DispositionAlert(ctx context.Context, alertID, disposition, note, actorID string) (map[string]any, error) {
	url := fmt.Sprintf("%s/fraud/alerts/%s/disposition", c.BaseURL, alertID)

	payload := map[string]string{
		"disposition": disposition,
		"note":        note,
	}
	body, _ := json.Marshal(payload)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return nil, kiterr.New("INTERNAL", "failed to create request", false)
	}
	req.Header.Set("Content-Type", "application/json")
	if actorID != "" {
		req.Header.Set("X-User-ID", actorID)
	}

	resp, err := c.HTTPClient.Do(req)
	if err != nil {
		return nil, kiterr.New("FRAUD_UNAVAILABLE", fmt.Sprintf("fraud service unavailable: %v", err), false)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, kiterr.New("FRAUD_ERROR", fmt.Sprintf("fraud service returned %d", resp.StatusCode), false)
	}

	var res map[string]any
	json.NewDecoder(resp.Body).Decode(&res)
	return res, nil
}
