package app

import (
	"context"

	"github.com/gofrs/uuid"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type UpdateIqubGroupStatusInput struct {
	ID     uuid.UUID
	Status string
	AdminID uuid.UUID
}

type UpdateIqubGroupStatusUseCase struct {
	Repo  GroupManagementRepository
	Audit AuditRepository
}

func (u *UpdateIqubGroupStatusUseCase) Execute(ctx context.Context, in UpdateIqubGroupStatusInput) error {
	if in.Status != "ACTIVE" && in.Status != "SUSPENDED" && in.Status != "CLOSED" {
		return &kiterr.DomainError{Code: "INVALID_STATUS", Message: "Invalid status value"}
	}

	err := u.Repo.UpdateIqubGroupStatus(ctx, in.ID, in.Status)
	if err != nil {
		return err
	}

	if u.Audit != nil {
		_ = u.Audit.Append(ctx, &in.AdminID, "SUPER_ADMIN", "UPDATE_IQUB_GROUP_STATUS", in.ID.String(), "web", "0.0.0.0")
	}

	return nil
}
