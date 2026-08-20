package app

import (
	"context"

	"github.com/gofrs/uuid"
)

type RemoveGroupMemberInput struct {
	GroupID uuid.UUID
	UserID  uuid.UUID
	AdminID uuid.UUID
}

type RemoveIqubGroupMemberUseCase struct {
	Repo  GroupManagementRepository
	Audit AuditRepository
}

func (u *RemoveIqubGroupMemberUseCase) Execute(ctx context.Context, in RemoveGroupMemberInput) error {
	err := u.Repo.RemoveIqubGroupMember(ctx, in.GroupID, in.UserID)
	if err != nil {
		return err
	}
	if u.Audit != nil {
		_ = u.Audit.Append(ctx, &in.AdminID, "SUPER_ADMIN", "REMOVE_IQUB_GROUP_MEMBER", in.GroupID.String(), "web", "0.0.0.0")
	}
	return nil
}

type RemoveIddirGroupMemberUseCase struct {
	Repo  GroupManagementRepository
	Audit AuditRepository
}

func (u *RemoveIddirGroupMemberUseCase) Execute(ctx context.Context, in RemoveGroupMemberInput) error {
	err := u.Repo.RemoveIddirGroupMember(ctx, in.GroupID, in.UserID)
	if err != nil {
		return err
	}
	if u.Audit != nil {
		_ = u.Audit.Append(ctx, &in.AdminID, "SUPER_ADMIN", "REMOVE_IDDIR_GROUP_MEMBER", in.GroupID.String(), "web", "0.0.0.0")
	}
	return nil
}

type ReassignGroupLeaderInput struct {
	GroupID     uuid.UUID
	NewLeaderID uuid.UUID
	AdminID     uuid.UUID
}

type ReassignIqubGroupLeaderUseCase struct {
	Repo  GroupManagementRepository
	Audit AuditRepository
}

func (u *ReassignIqubGroupLeaderUseCase) Execute(ctx context.Context, in ReassignGroupLeaderInput) error {
	err := u.Repo.ReassignIqubGroupLeader(ctx, in.GroupID, in.NewLeaderID)
	if err != nil {
		return err
	}
	if u.Audit != nil {
		_ = u.Audit.Append(ctx, &in.AdminID, "SUPER_ADMIN", "REASSIGN_IQUB_GROUP_LEADER", in.GroupID.String(), "web", "0.0.0.0")
	}
	return nil
}

type ReassignIddirGroupLeaderUseCase struct {
	Repo  GroupManagementRepository
	Audit AuditRepository
}

func (u *ReassignIddirGroupLeaderUseCase) Execute(ctx context.Context, in ReassignGroupLeaderInput) error {
	err := u.Repo.ReassignIddirGroupLeader(ctx, in.GroupID, in.NewLeaderID)
	if err != nil {
		return err
	}
	if u.Audit != nil {
		_ = u.Audit.Append(ctx, &in.AdminID, "SUPER_ADMIN", "REASSIGN_IDDIR_GROUP_LEADER", in.GroupID.String(), "web", "0.0.0.0")
	}
	return nil
}
