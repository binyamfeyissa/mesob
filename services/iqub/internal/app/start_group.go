package app

import (
	"context"
	"math/rand"
	"time"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/iqub/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type StartGroupInput struct {
	GroupID uuid.UUID
	UserID  uuid.UUID
}

type StartGroupUseCase struct {
	Groups      GroupRepository
	Cycles      CycleRepository
	Memberships MembershipRepository
}

func (uc *StartGroupUseCase) Execute(ctx context.Context, in StartGroupInput) error {
	group, err := uc.Groups.FindByID(ctx, in.GroupID)
	if err != nil {
		return err
	}

	if group.Status != domain.GroupForming {
		return &kiterr.DomainError{Code: "INVALID_STATUS", Message: "Group is already started or closed"}
	}

	if group.LeaderID != in.UserID {
		return &kiterr.DomainError{Code: "FORBIDDEN", Message: "Only the group leader can start the group"}
	}

	members, err := uc.Memberships.ListByGroup(ctx, in.GroupID)
	if err != nil {
		return err
	}
	if len(members) != group.MemberLimit {
		return &kiterr.DomainError{Code: "INVALID_REQUEST", Message: "Cannot start group until it is fully funded (members = limit)"}
	}

	group.Status = domain.GroupActive
	if err := uc.Groups.Save(ctx, group); err != nil {
		return err
	}

	cycleID, err := uuid.NewV7()
	if err != nil {
		return err
	}

	var firstRecipient uuid.UUID
	if group.PayoutOrder == "FIXED" {
		for _, m := range members {
			if m.PayoutOrder == 1 {
				firstRecipient = m.UserID
				break
			}
		}
		if firstRecipient == uuid.Nil {
			// Fallback if something went wrong
			firstRecipient = members[0].UserID
		}
	} else {
		// Pick a random recipient for the first cycle
		r := rand.New(rand.NewSource(time.Now().UnixNano()))
		firstRecipient = members[r.Intn(len(members))].UserID
	}

	startCycleNum := (int(group.RotationNumber) - 1) * int(group.MemberLimit) + 1

	cycle := &domain.Cycle{
		ID:          cycleID,
		GroupID:     in.GroupID,
		Number:      startCycleNum,
		Status:      "OPEN",
		RecipientID: &firstRecipient,
		DueDate:     time.Now().UTC().Add(getDurationByFrequency(string(group.Frequency))),
	}

	return uc.Cycles.Create(ctx, cycle)
}

func getDurationByFrequency(freq string) time.Duration {
	switch freq {
	case "MINUTE":
		return time.Minute
	case "DAILY":
		return 24 * time.Hour
	case "WEEKLY":
		return 7 * 24 * time.Hour
	case "MONTHLY":
		return 30 * 24 * time.Hour
	default:
		return 30 * 24 * time.Hour
	}
}
