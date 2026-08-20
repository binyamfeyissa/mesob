package app

import (
	"context"

	"github.com/gofrs/uuid"
)

type CreateAgentInput struct {
	NationalID string `json:"national_id"`
	TIN        string `json:"tin"`
	OwnerName  string `json:"owner_name"`
	Phone      string `json:"phone"`
	Region     string `json:"region"`
}

type CreateAgentUseCase struct {
	Repo AgentManagementRepository
}

func (uc *CreateAgentUseCase) Execute(ctx context.Context, input CreateAgentInput) (uuid.UUID, error) {
	return uc.Repo.CreateAgent(ctx, input.NationalID, input.OwnerName, input.Phone, input.Region, input.TIN)
}
