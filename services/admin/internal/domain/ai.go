package domain

type FraudAlert struct {
	AlertID       string `json:"alert_id"`
	Severity      string `json:"severity"`
	Rule          string `json:"rule"`
	TransactionID string `json:"transaction_id"`
	Status        string `json:"status"`
}

type ModelInfo struct {
	Version    string  `json:"version"`
	Status     string  `json:"status"`
	AUC        *float64 `json:"auc"`
	Fairness   *float64 `json:"fairness"`
	PromotedAt *string `json:"promoted_at"`
}
