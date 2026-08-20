package app

import (
	"context"

	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/admin/internal/domain"
)

type ListUsersInput struct {
	Limit   int
	Offset  int
	Search    string
	Status    string
	KYCTier   int
	SortBy    string
	SortOrder string
}

type ListUsersOutput struct {
	Users []domain.AdminUser `json:"users"`
	Total int                `json:"total"`
}

type ListUsersUseCase struct {
	Users UserManagementRepository
}

func (uc *ListUsersUseCase) Execute(ctx context.Context, in ListUsersInput) (ListUsersOutput, error) {
	if in.Limit <= 0 {
		in.Limit = 50
	}
	if in.Limit > 200 {
		in.Limit = 200
	}
	if in.Offset < 0 {
		in.Offset = 0
	}

	users, total, err := uc.Users.ListUsers(ctx, in.Limit, in.Offset, in.Search, in.Status, in.KYCTier, in.SortBy, in.SortOrder)
	if err != nil {
		return ListUsersOutput{}, err
	}
	if users == nil {
		users = []domain.AdminUser{}
	}

	return ListUsersOutput{
		Users: users,
		Total: total,
	}, nil
}

type GetUserDetailInput struct {
	UserID uuid.UUID
}

type GetUserDetailOutput struct {
	Profile      *domain.AdminUser        `json:"profile"`
	Ledger       *domain.UserLedger       `json:"ledger"`
	Transactions []domain.UserTransaction `json:"transactions"`
	Iqub         []domain.UserIqub        `json:"iqub"`
	Iddir        []domain.UserIddir       `json:"iddir"`
}

type GetUserDetailUseCase struct {
	Users UserManagementRepository
}

func (uc *GetUserDetailUseCase) Execute(ctx context.Context, in GetUserDetailInput) (GetUserDetailOutput, error) {
	profile, err := uc.Users.GetUserProfile(ctx, in.UserID)
	if err != nil {
		return GetUserDetailOutput{}, err
	}

	ledger, err := uc.Users.GetUserLedger(ctx, in.UserID)
	var transactions []domain.UserTransaction
	if ledger != nil {
		txns, _, _ := uc.Users.GetUserTransactions(ctx, ledger.AccountID, 50, 0) // Limit to 50 for the detail page
		transactions = txns
	}

	iqubs, _ := uc.Users.GetUserIqub(ctx, in.UserID)
	if iqubs == nil {
		iqubs = []domain.UserIqub{}
	}

	iddirs, _ := uc.Users.GetUserIddir(ctx, in.UserID)
	if iddirs == nil {
		iddirs = []domain.UserIddir{}
	}

	if transactions == nil {
		transactions = []domain.UserTransaction{}
	}

	return GetUserDetailOutput{
		Profile:      profile,
		Ledger:       ledger,
		Transactions: transactions,
		Iqub:         iqubs,
		Iddir:        iddirs,
	}, nil
}

type UpdateUserStatusInput struct {
	UserID  uuid.UUID
	Status  string
	Reason  string
	ActorID uuid.UUID
}

type UpdateUserStatusUseCase struct {
	Users UserManagementRepository
	Audit AuditRepository
}

func (uc *UpdateUserStatusUseCase) Execute(ctx context.Context, in UpdateUserStatusInput) error {
	err := uc.Users.UpdateUserStatus(ctx, in.UserID, in.Status)
	if err != nil {
		return err
	}

	// Log the action
	action := "USER_" + in.Status // e.g., USER_SUSPENDED
	target := "user:" + in.UserID.String()
	
	actorID := in.ActorID
	_ = uc.Audit.Append(ctx, &actorID, "SUPER_ADMIN", action, target, "WEB", "0.0.0.0")

	return nil
}
