package app

import (
	"context"

	"github.com/gofrs/uuid"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type UpdateIddirClaimStatusInput struct {
	ID     uuid.UUID
	Status string
	AdminID uuid.UUID
}

type UpdateIddirClaimStatusUseCase struct {
	Repo  GroupManagementRepository
	Audit AuditRepository
}

func (u *UpdateIddirClaimStatusUseCase) Execute(ctx context.Context, in UpdateIddirClaimStatusInput) error {
	if in.Status != "APPROVED" && in.Status != "REJECTED" && in.Status != "PENDING" {
		return &kiterr.DomainError{Code: "INVALID_STATUS", Message: "Invalid status value"}
	}

	err := u.Repo.UpdateIddirClaimStatus(ctx, in.ID, in.Status)
	if err != nil {
		return err
	}

	if u.Audit != nil {
		_ = u.Audit.Append(ctx, &in.AdminID, "SUPER_ADMIN", "UPDATE_IDDIR_CLAIM_STATUS", in.ID.String(), "web", "0.0.0.0")
	}

	return nil
}
