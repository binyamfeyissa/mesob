package app

import (
	"context"
	"time"

	"github.com/gofrs/uuid"
)

type Dispute struct {
	ID        string    `json:"id"`
	GroupID   string    `json:"group_id"`
	ReportedBy string   `json:"reported_by"`
	Reason    string    `json:"reason"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"created_at"`
}

type GetGroupDisputesUseCase struct{
	Repo DisputeRepository
}

func (uc *GetGroupDisputesUseCase) Execute(ctx context.Context, groupIDStr string) ([]Dispute, error) {
	groupID, err := uuid.FromString(groupIDStr)
	if err != nil {
		return nil, err
	}
	return uc.Repo.ListByGroup(ctx, groupID)
}
