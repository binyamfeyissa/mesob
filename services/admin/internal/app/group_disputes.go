package app

import (
	"context"
	"time"
)

type Dispute struct {
	ID        string    `json:"id"`
	GroupID   string    `json:"group_id"`
	ReportedBy string   `json:"reported_by"`
	Reason    string    `json:"reason"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"created_at"`
}

type GetGroupDisputesUseCase struct{}

func NewGetGroupDisputesUseCase() *GetGroupDisputesUseCase {
	return &GetGroupDisputesUseCase{}
}

func (uc *GetGroupDisputesUseCase) Execute(ctx context.Context, groupID string) ([]Dispute, error) {
	// Mock data for group disputes
	return []Dispute{}, nil
}
