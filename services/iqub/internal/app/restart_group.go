package app

import (
	"context"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/iqub/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type RestartGroupInput struct {
	GroupID uuid.UUID
	UserID  uuid.UUID
}

type RestartGroupOutput struct {
	NewGroupID string `json:"new_group_id"`
	Status     string `json:"status"`
	JoinCode   string `json:"join_code"`
}

type RestartGroupUseCase struct {
	Groups      GroupRepository
	Memberships MembershipRepository
	Ledger      LedgerClient
	Events      EventPublisher
}

func (uc *RestartGroupUseCase) Execute(ctx context.Context, in RestartGroupInput) (*RestartGroupOutput, error) {
	if uc.Groups == nil || uc.Memberships == nil {
		return nil, &kiterr.DomainError{Code: "UNAVAILABLE", Message: "repositories not configured"}
	}

	oldGroup, err := uc.Groups.FindByID(ctx, in.GroupID)
	if err != nil {
		return nil, &kiterr.DomainError{Code: "NOT_FOUND", Message: "Group not found"}
	}

	if oldGroup.LeaderID != in.UserID {
		return nil, &kiterr.DomainError{Code: "FORBIDDEN", Message: "Only the leader can restart the group"}
	}

	if oldGroup.Status != domain.GroupComplete && oldGroup.Status != "COMPLETED" {
		return nil, &kiterr.DomainError{Code: "INVALID_STATUS", Message: "Only completed groups can be restarted"}
	}

	// Reset the existing group
	oldGroup.Status = domain.GroupForming
	oldGroup.RotationNumber++
	if err := uc.Groups.Save(ctx, oldGroup); err != nil {
		return nil, err
	}

	// Reset all memberships for this group
	members, err := uc.Memberships.ListByGroup(ctx, oldGroup.ID)
	if err == nil {
		for i := range members {
			mem := &members[i]
			mem.CycleState = domain.CycleStatePending
			_ = uc.Memberships.Save(ctx, mem)
		}
	}

	if uc.Events != nil {
		uc.Events.Publish(ctx, "IqubGroupRestarted", oldGroup.ID.String(), map[string]any{
			"group_id":  oldGroup.ID.String(),
			"name":      oldGroup.Name,
			"leader_id": oldGroup.LeaderID.String(),
		})
	}

	return &RestartGroupOutput{
		NewGroupID: oldGroup.ID.String(),
		Status:     string(oldGroup.Status),
		JoinCode:   oldGroup.JoinCode,
	}, nil
}
