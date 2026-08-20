package app

import (
	"context"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/iqub/internal/domain"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type ContributeInput struct {
	GroupID        uuid.UUID
	UserID         uuid.UUID
	CycleID        uuid.UUID
	IdempotencyKey string
}

type ContributeOutput struct {
	ContributionID string `json:"contribution_id"`
	TransactionID  string `json:"transaction_id"`
	CycleStatus    string `json:"cycle_status"`
}

type ContributeUseCase struct {
	Groups      GroupRepository
	Memberships MembershipRepository
	Ledger      LedgerClient
	Events      EventPublisher
	Identity    IdentityGateway
}

func (uc *ContributeUseCase) Execute(ctx context.Context, in ContributeInput) (*ContributeOutput, error) {
	if uc.Groups == nil {
		return nil, &kiterr.DomainError{Code: "GROUP_UNAVAILABLE", Message: "group repository not configured"}
	}
	group, err := uc.Groups.FindByID(ctx, in.GroupID)
	if err != nil {
		return nil, &kiterr.DomainError{Code: "GROUP_NOT_FOUND", Message: "group not found"}
	}
	if group.Status != domain.GroupActive {
		return nil, &kiterr.DomainError{Code: "GROUP_INACTIVE", Message: "group is not active"}
	}

	var m *domain.Membership
	if uc.Memberships != nil {
		m, err = uc.Memberships.FindByGroupAndUser(ctx, in.GroupID, in.UserID)
		if err != nil {
			return nil, &kiterr.DomainError{Code: "NOT_MEMBER", Message: "user is not a member of this group"}
		}
		if m.CycleState == domain.CycleStatePaid && m.DebtMinor <= 0 {
			return nil, &kiterr.DomainError{Code: "ALREADY_CONTRIBUTED", Message: "user has already contributed to this cycle"}
		}
	}

	userWalletID := ""
	if uc.Identity != nil {
		userInfo, err := uc.Identity.GetUserByID(ctx, in.UserID.String())
		if err != nil {
			return nil, err
		}
		userWalletID = userInfo.WalletAccountID
	}
	if userWalletID == "" {
		return nil, &kiterr.DomainError{Code: "NO_WALLET", Message: "user wallet account not found"}
	}

	// Determine if this is a debt payment or regular contribution
	isDebtPayment := false
	amountToCharge := group.CycleMinor
	if m != nil && m.DebtMinor > 0 {
		isDebtPayment = true
		amountToCharge = m.DebtMinor
		
		// Atomic lock for debt payment
		cleared, err := uc.Memberships.ClearDebtIfGreaterThanZero(ctx, in.GroupID, in.UserID)
		if err != nil {
			return nil, err
		}
		if !cleared {
			return nil, &kiterr.DomainError{Code: "NO_DEBT", Message: "user has no debt to pay"}
		}
	} else if m != nil {
		// Atomic lock for regular contribution
		updated, err := uc.Memberships.MarkAsPaidIfPending(ctx, in.GroupID, in.UserID)
		if err != nil {
			return nil, err
		}
		if !updated {
			return nil, &kiterr.DomainError{Code: "ALREADY_CONTRIBUTED", Message: "user has already contributed to this cycle"}
		}
	}

	// Post ledger: user_wallet(D) → group pool_account(C)
	poolAccountID := ""
	if group.PoolAccountID != nil {
		poolAccountID = group.PoolAccountID.String()
	}

	var txnID string
	if uc.Ledger != nil && poolAccountID != "" {
		txnID, err = uc.Ledger.PostTransaction(ctx, "IQUB_CONTRIBUTION", in.IdempotencyKey, in.UserID.String(), "APP", []LedgerEntry{
			{AccountID: userWalletID, Direction: "D", AmountMinor: amountToCharge},
			{AccountID: poolAccountID, Direction: "C", AmountMinor: amountToCharge},
		})
		if err != nil {
			// Revert state if ledger fails
			if isDebtPayment {
				uc.Memberships.RestoreDebt(ctx, in.GroupID, in.UserID, amountToCharge)
			} else if m != nil {
				uc.Memberships.RevertToPending(ctx, in.GroupID, in.UserID)
			}
			return nil, err
		}
	} else {
		id, _ := uuid.NewV7()
		txnID = id.String()
	}

	if uc.Events != nil {
		uc.Events.Publish(ctx, "IqubContributionRecorded", txnID, map[string]any{
			"group_id":    in.GroupID.String(),
			"user_id":     in.UserID.String(),
			"cycle_minor": amountToCharge,
			"is_debt":     isDebtPayment,
		})
	}

	contribID := txnID + "-contrib"
	return &ContributeOutput{
		ContributionID: contribID,
		TransactionID:  txnID,
		CycleStatus:    string(domain.CycleStatePaid),
	}, nil
}
