package app

import (
	"context"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/admin/internal/domain"
)

type ListIqubGroupsInput struct {
	Limit  int
	Offset int
	Search string
	Status string
}

type ListIqubGroupsOutput struct {
	Groups []domain.AdminIqubGroup `json:"groups"`
	Total  int                     `json:"total"`
}

type ListIqubGroupsUseCase struct {
	Repo GroupManagementRepository
}

func (u *ListIqubGroupsUseCase) Execute(ctx context.Context, in ListIqubGroupsInput) (*ListIqubGroupsOutput, error) {
	groups, total, err := u.Repo.ListIqubGroups(ctx, in.Limit, in.Offset, in.Search, in.Status)
	if err != nil {
		return nil, err
	}
	if groups == nil {
		groups = []domain.AdminIqubGroup{}
	}
	return &ListIqubGroupsOutput{
		Groups: groups,
		Total:  total,
	}, nil
}

type GetIqubGroupDetailInput struct {
	ID uuid.UUID
}

type GetIqubGroupDetailUseCase struct {
	Repo GroupManagementRepository
}

func (u *GetIqubGroupDetailUseCase) Execute(ctx context.Context, in GetIqubGroupDetailInput) (*domain.AdminIqubGroupDetail, error) {
	return u.Repo.GetIqubGroupDetail(ctx, in.ID)
}

type ListIddirGroupsInput struct {
	Limit  int
	Offset int
	Search string
	Status string
}

type ListIddirGroupsOutput struct {
	Groups []domain.AdminIddirGroup `json:"groups"`
	Total  int                      `json:"total"`
}

type ListIddirGroupsUseCase struct {
	Repo GroupManagementRepository
}

func (u *ListIddirGroupsUseCase) Execute(ctx context.Context, in ListIddirGroupsInput) (*ListIddirGroupsOutput, error) {
	groups, total, err := u.Repo.ListIddirGroups(ctx, in.Limit, in.Offset, in.Search, in.Status)
	if err != nil {
		return nil, err
	}
	if groups == nil {
		groups = []domain.AdminIddirGroup{}
	}
	return &ListIddirGroupsOutput{
		Groups: groups,
		Total:  total,
	}, nil
}

type GetIddirGroupDetailInput struct {
	ID uuid.UUID
}

type GetIddirGroupDetailUseCase struct {
	Repo GroupManagementRepository
}

func (u *GetIddirGroupDetailUseCase) Execute(ctx context.Context, in GetIddirGroupDetailInput) (*domain.AdminIddirGroupDetail, error) {
	return u.Repo.GetIddirGroupDetail(ctx, in.ID)
}
