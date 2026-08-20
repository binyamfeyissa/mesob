package httpinfra

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"

	"github.com/mesob-wallet/iqub/internal/app"
)

type IdentityGateway struct {
	Client  *http.Client
	BaseURL string
}

func NewIdentityGateway(baseURL string) *IdentityGateway {
	return &IdentityGateway{
		Client:  &http.Client{},
		BaseURL: baseURL,
	}
}

func (g *IdentityGateway) GetUserByMSISDN(ctx context.Context, msisdn string) (*app.UserInfo, error) {
	reqURL := fmt.Sprintf("%s/identity/users/by-msisdn?msisdn=%s", g.BaseURL, url.QueryEscape(msisdn))
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, reqURL, nil)
	if err != nil {
		return nil, err
	}

	resp, err := g.Client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNotFound {
		return nil, errors.New("user not found")
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("identity service error: %d", resp.StatusCode)
	}

	var payload struct {
		Data app.UserInfo `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return nil, err
	}
	return &payload.Data, nil
}

func (g *IdentityGateway) GetUserByID(ctx context.Context, userID string) (*app.UserInfo, error) {
	reqURL := fmt.Sprintf("%s/identity/users/%s", g.BaseURL, url.PathEscape(userID))
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, reqURL, nil)
	if err != nil {
		return nil, err
	}

	resp, err := g.Client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNotFound {
		return nil, errors.New("user not found")
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("identity service error: %d", resp.StatusCode)
	}

	var payload struct {
		Data app.UserInfo `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return nil, err
	}
	// Note: mapping `wallet_account_id` to `account_id`
	payload.Data.AccountID = payload.Data.WalletAccountID
	return &payload.Data, nil
}
