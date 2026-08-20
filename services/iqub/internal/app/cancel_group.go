package app

import (
	"context"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/iqub/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type CancelGroupInput struct {
	GroupID uuid.UUID
	UserID  uuid.UUID
}

type CancelGroupUseCase struct {
	Groups      GroupRepository
	Memberships MembershipRepository
	Ledger      LedgerClient
	Identity    IdentityGateway
}

func (uc *CancelGroupUseCase) Execute(ctx context.Context, in CancelGroupInput) error {
	group, err := uc.Groups.FindByID(ctx, in.GroupID)
	if err != nil {
		return err
	}

	if group.Status != domain.GroupForming {
		return &kiterr.DomainError{Code: "INVALID_STATUS", Message: "only forming groups can be cancelled"}
	}

	if group.LeaderID != in.UserID {
		return &kiterr.DomainError{Code: "FORBIDDEN", Message: "only the group leader can cancel the group"}
	}

	members, err := uc.Memberships.ListByGroup(ctx, in.GroupID)
	if err != nil {
		return err
	}

	// Refund anyone who has paid
	if uc.Ledger != nil && group.PoolAccountID != nil {
		poolAccountID := group.PoolAccountID.String()
		entries := []LedgerEntry{}

		for _, m := range members {
			if m.CycleState == domain.CycleStatePaid {
				// We need their wallet ID
				walletID := ""
				if uc.Identity != nil {
					userInfo, err := uc.Identity.GetUserByID(ctx, m.UserID.String())
					if err != nil {
						return &kiterr.DomainError{Code: "INTERNAL_ERROR", Message: "failed to retrieve user wallet for refund"}
					}
					walletID = userInfo.WalletAccountID
				}
				if walletID == "" {
					return &kiterr.DomainError{Code: "INTERNAL_ERROR", Message: "user wallet account not found for refund"}
				}
				entries = append(entries, LedgerEntry{AccountID: poolAccountID, Direction: "D", AmountMinor: group.CycleMinor})
				entries = append(entries, LedgerEntry{AccountID: walletID, Direction: "C", AmountMinor: group.CycleMinor})
			}
		}

		if len(entries) > 0 {
			idemKey := "cancel-group-" + group.ID.String()
			_, err = uc.Ledger.PostTransaction(ctx, "IQUB_REFUND", idemKey, in.UserID.String(), "APP", entries)
			if err != nil {
				return err
			}
		}
	}

	group.Status = domain.GroupDisbanded
	return uc.Groups.Save(ctx, group)
}
