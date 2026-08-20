package app

import (
	"context"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/admin/internal/domain"
)

type ListAgentsInput struct {
	Limit  int
	Offset int
	Search string
	Status string
}

type ListAgentsOutput struct {
	Agents []domain.AdminAgent `json:"agents"`
	Total  int                 `json:"total"`
}

type ListAgentsUseCase struct {
	Agents AgentManagementRepository
}

func (uc *ListAgentsUseCase) Execute(ctx context.Context, in ListAgentsInput) (ListAgentsOutput, error) {
	if in.Limit <= 0 {
		in.Limit = 50
	}
	if in.Limit > 200 {
		in.Limit = 200
	}
	if in.Offset < 0 {
		in.Offset = 0
	}

	agents, total, err := uc.Agents.ListAgents(ctx, in.Limit, in.Offset, in.Search, in.Status)
	if err != nil {
		return ListAgentsOutput{}, err
	}
	if agents == nil {
		agents = []domain.AdminAgent{}
	}

	return ListAgentsOutput{
		Agents: agents,
		Total:  total,
	}, nil
}

type GetAgentDetailInput struct {
	AgentID uuid.UUID
}

type GetAgentDetailUseCase struct {
	Agents AgentManagementRepository
}

func (uc *GetAgentDetailUseCase) Execute(ctx context.Context, in GetAgentDetailInput) (*domain.AdminAgentDetail, error) {
	return uc.Agents.GetAgentDetail(ctx, in.AgentID)
}

type ApproveAgentKYCInput struct {
	AgentID uuid.UUID
	ActorID uuid.UUID
}

type ApproveAgentKYCUseCase struct {
	Agents AgentManagementRepository
	Audit  AuditRepository
}

func (uc *ApproveAgentKYCUseCase) Execute(ctx context.Context, in ApproveAgentKYCInput) error {
	err := uc.Agents.ApproveAgentKYC(ctx, in.AgentID)
	if err != nil {
		return err
	}

	actorID := in.ActorID
	_ = uc.Audit.Append(ctx, &actorID, "SUPER_ADMIN", "AGENT_KYC_APPROVED", "agent:"+in.AgentID.String(), "WEB", "0.0.0.0")

	return nil
}

type UpdateAgentStatusInput struct {
	AgentID uuid.UUID
	Status  string
	ActorID uuid.UUID
}

type UpdateAgentStatusUseCase struct {
	Agents AgentManagementRepository
	Audit  AuditRepository
}

func (uc *UpdateAgentStatusUseCase) Execute(ctx context.Context, in UpdateAgentStatusInput) error {
	err := uc.Agents.UpdateAgentStatus(ctx, in.AgentID, in.Status)
	if err != nil {
		return err
	}

	actorID := in.ActorID
	_ = uc.Audit.Append(ctx, &actorID, "SUPER_ADMIN", "AGENT_STATUS_UPDATED:"+in.Status, "agent:"+in.AgentID.String(), "WEB", "0.0.0.0")
	return nil
}

type ProcessAgentPayoutInput struct {
	AgentID  uuid.UUID
	PayoutID uuid.UUID
	AdminID  uuid.UUID
}

type ProcessAgentPayoutUseCase struct {
	Agents AgentManagementRepository
	Audit  AuditRepository
}

func (uc *ProcessAgentPayoutUseCase) Execute(ctx context.Context, in ProcessAgentPayoutInput) error {
	amount, err := uc.Agents.ProcessAgentPayout(ctx, in.AgentID, in.PayoutID, in.AdminID)
	if err != nil {
		return err
	}

	adminID := in.AdminID
	_ = uc.Audit.Append(ctx, &adminID, "SUPER_ADMIN", "AGENT_PAYOUT_PROCESSED", "payout:"+in.PayoutID.String(), "WEB", "0.0.0.0")

	_ = amount
	return nil
}
