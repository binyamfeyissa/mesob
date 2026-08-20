package app

import (
	"context"
	"time"

	"github.com/gofrs/uuid"
	kiterr "github.com/mesob-wallet/go-kit/errors"
	"github.com/mesob-wallet/iqub/internal/domain"
)

type CreateInvitationUseCase struct {
	Groups      GroupRepository
	Invitations InvitationRepository
	Memberships MembershipRepository
	Identity    IdentityGateway
	Events      EventPublisher
}

func (uc *CreateInvitationUseCase) Execute(ctx context.Context, inviterID uuid.UUID, groupID uuid.UUID, phone string) error {
	group, err := uc.Groups.FindByID(ctx, groupID)
	if err != nil {
		return &kiterr.DomainError{Code: "NOT_FOUND", Message: "Group not found"}
	}
	if group.LeaderID != inviterID {
		return &kiterr.DomainError{Code: "FORBIDDEN", Message: "Only the leader can invite members"}
	}
	if group.Status != domain.GroupForming {
		return &kiterr.DomainError{Code: "INVALID_REQUEST", Message: "Can only invite members to a forming group"}
	}

	userInfo, err := uc.Identity.GetUserByMSISDN(ctx, phone)
	if err != nil {
		return &kiterr.DomainError{Code: "NOT_FOUND", Message: "User not found with this phone number"}
	}
	inviteeID, err := uuid.FromString(userInfo.UserID)
	if err != nil {
		return err
	}

	if inviteeID == inviterID {
		return &kiterr.DomainError{Code: "INVALID_REQUEST", Message: "You cannot invite yourself"}
	}

	_, err = uc.Memberships.FindByGroupAndUser(ctx, groupID, inviteeID)
	if err == nil {
		return &kiterr.DomainError{Code: "ALREADY_MEMBER", Message: "User is already a member of this group"}
	}

	inv, err := domain.NewInvitation(groupID, inviterID, inviteeID)
	if err != nil {
		return err
	}

	if err := uc.Invitations.Save(ctx, inv); err != nil {
		return err
	}

	uc.Events.Publish(ctx, "iqub.invitation-created", inv.InviteeID.String(), map[string]string{
		"group_id":      inv.GroupID.String(),
		"inviter_id":    inv.InviterID.String(),
		"invitation_id": inv.ID.String(),
	})

	return nil
}

type ListInvitationsUseCase struct {
	Invitations InvitationRepository
	Groups      GroupRepository
}

type PendingInvitationDTO struct {
	ID        string `json:"id"`
	GroupID   string `json:"group_id"`
	GroupName string `json:"group_name"`
	InviterID string `json:"inviter_id"`
	CreatedAt string `json:"created_at"`
}

func (uc *ListInvitationsUseCase) Execute(ctx context.Context, userID uuid.UUID) ([]PendingInvitationDTO, error) {
	invites, err := uc.Invitations.ListPendingByUser(ctx, userID)
	if err != nil {
		return nil, err
	}

	var dtos []PendingInvitationDTO
	for _, inv := range invites {
		group, err := uc.Groups.FindByID(ctx, inv.GroupID)
		if err != nil {
			continue // Skip if group not found or deleted
		}
		dtos = append(dtos, PendingInvitationDTO{
			ID:        inv.ID.String(),
			GroupID:   inv.GroupID.String(),
			GroupName: group.Name,
			InviterID: inv.InviterID.String(),
			CreatedAt: inv.CreatedAt.Format("2006-01-02T15:04:05Z07:00"),
		})
	}
	if dtos == nil {
		dtos = []PendingInvitationDTO{}
	}
	return dtos, nil
}

type RespondInvitationUseCase struct {
	Invitations InvitationRepository
	Groups      GroupRepository
	Memberships MembershipRepository
}

func (uc *RespondInvitationUseCase) Execute(ctx context.Context, inviteeID uuid.UUID, invitationID uuid.UUID, accept bool) error {
	inv, err := uc.Invitations.FindByID(ctx, invitationID)
	if err != nil {
		return &kiterr.DomainError{Code: "NOT_FOUND", Message: "Invitation not found"}
	}
	if inv.InviteeID != inviteeID {
		return &kiterr.DomainError{Code: "FORBIDDEN", Message: "You are not the recipient of this invitation"}
	}
	if inv.Status != domain.InvitationStatusPending {
		return &kiterr.DomainError{Code: "INVALID_REQUEST", Message: "Invitation is no longer pending"}
	}

	if !accept {
		inv.Status = domain.InvitationStatusRejected
		return uc.Invitations.Save(ctx, inv)
	}

	group, err := uc.Groups.FindByID(ctx, inv.GroupID)
	if err != nil {
		return &kiterr.DomainError{Code: "NOT_FOUND", Message: "Group not found"}
	}
	if group.Status != domain.GroupForming {
		return &kiterr.DomainError{Code: "INVALID_REQUEST", Message: "Group has already started"}
	}

	members, err := uc.Memberships.ListByGroup(ctx, inv.GroupID)
	if err != nil {
		return err
	}
	if len(members) >= int(group.MemberLimit) {
		return &kiterr.DomainError{Code: "LIMIT_EXCEEDED", Message: "Group is full"}
	}
	
	for _, m := range members {
		if m.UserID == inv.InviteeID {
			return &kiterr.DomainError{Code: "ALREADY_MEMBER", Message: "You are already a member of this group"}
		}
	}

	inv.Status = domain.InvitationStatusAccepted
	if err := uc.Invitations.Save(ctx, inv); err != nil {
		return err
	}

	payoutOrder := len(members) + 1
	memberID, _ := uuid.NewV7()
	mem := &domain.Membership{
		ID:          memberID,
		GroupID:     inv.GroupID,
		UserID:      inv.InviteeID,
		PayoutOrder: payoutOrder,
		CycleState:  domain.CycleStatePending,
		JoinedAt:    time.Now().UTC(),
	}
	return uc.Memberships.Save(ctx, mem)
}
