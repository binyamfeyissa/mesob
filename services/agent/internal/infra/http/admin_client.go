package http

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
)

type AdminHTTPClient struct {
	BaseURL    string
	HTTPClient *http.Client
}

func (c *AdminHTTPClient) AppendAudit(ctx context.Context, actorID string, actorRole, action, target, channel, ip string) error {
	reqBody := map[string]any{
		"actor_id":   actorID,
		"actor_role": actorRole,
		"action":     action,
		"target":     target,
		"channel":    channel,
		"ip":         ip,
	}
	b, _ := json.Marshal(reqBody)
	req, err := http.NewRequestWithContext(ctx, "POST", c.BaseURL+"/internal/audit", bytes.NewReader(b))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := c.HTTPClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("admin returned status %d", resp.StatusCode)
	}
	return nil
}
