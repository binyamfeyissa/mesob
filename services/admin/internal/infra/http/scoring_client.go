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

type ScoringHTTPClient struct {
	BaseURL    string
	HTTPClient *http.Client
}

func (c *ScoringHTTPClient) ScoreUser(ctx context.Context, userID string, forceRecompute bool) (map[string]any, error) {
	url := fmt.Sprintf("%s/scoring/score", c.BaseURL)

	payload := map[string]any{
		"user_id":         userID,
		"force_recompute": forceRecompute,
	}
	body, _ := json.Marshal(payload)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return nil, kiterr.New("INTERNAL", "failed to create request", false)
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.HTTPClient.Do(req)
	if err != nil {
		return nil, kiterr.New("SCORING_UNAVAILABLE", fmt.Sprintf("scoring service unavailable: %v", err), false)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		var errRes map[string]any
		json.NewDecoder(resp.Body).Decode(&errRes)
		
		msg := fmt.Sprintf("scoring service returned %d", resp.StatusCode)
		code := "SCORING_ERROR"

		if detail, ok := errRes["detail"].(map[string]any); ok {
			if detailCode, ok := detail["code"].(string); ok {
				code = detailCode
			}
			if detailMsg, ok := detail["message"].(string); ok {
				msg = detailMsg
			}
		}

		return nil, kiterr.New(code, msg, false)
	}

	var res map[string]any
	json.NewDecoder(resp.Body).Decode(&res)
	return res, nil
}

func (c *ScoringHTTPClient) ListModels(ctx context.Context) ([]domain.ModelInfo, error) {
	url := fmt.Sprintf("%s/scoring/models", c.BaseURL)

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, kiterr.New("INTERNAL", "failed to create request", false)
	}

	resp, err := c.HTTPClient.Do(req)
	if err != nil {
		return nil, kiterr.New("SCORING_UNAVAILABLE", fmt.Sprintf("scoring service unavailable: %v", err), false)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, kiterr.New("SCORING_ERROR", fmt.Sprintf("scoring service returned %d", resp.StatusCode), false)
	}

	var models []domain.ModelInfo
	if err := json.NewDecoder(resp.Body).Decode(&models); err != nil {
		return nil, kiterr.New("INTERNAL", "failed to decode response", false)
	}
	return models, nil
}

func (c *ScoringHTTPClient) PromoteModel(ctx context.Context, version string, canaryPct int, secondAuthoriserID string) (map[string]any, error) {
	url := fmt.Sprintf("%s/scoring/models/%s/promote", c.BaseURL, version)

	payload := map[string]any{
		"canary_pct":           canaryPct,
		"second_authoriser_id": secondAuthoriserID,
	}
	body, _ := json.Marshal(payload)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return nil, kiterr.New("INTERNAL", "failed to create request", false)
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.HTTPClient.Do(req)
	if err != nil {
		return nil, kiterr.New("SCORING_UNAVAILABLE", fmt.Sprintf("scoring service unavailable: %v", err), false)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, kiterr.New("SCORING_ERROR", fmt.Sprintf("scoring service returned %d", resp.StatusCode), false)
	}

	var res map[string]any
	json.NewDecoder(resp.Body).Decode(&res)
	return res, nil
}
