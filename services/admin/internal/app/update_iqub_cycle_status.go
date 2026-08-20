package app

import (
	"context"

	"github.com/gofrs/uuid"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type UpdateIqubCycleStatusInput struct {
	ID     uuid.UUID
	Status string
	AdminID uuid.UUID
}

type UpdateIqubCycleStatusUseCase struct {
	Repo  GroupManagementRepository
	Audit AuditRepository
}

func (u *UpdateIqubCycleStatusUseCase) Execute(ctx context.Context, in UpdateIqubCycleStatusInput) error {
	if in.Status != "COMPLETED" && in.Status != "PENDING" && in.Status != "CANCELLED" {
		return &kiterr.DomainError{Code: "INVALID_STATUS", Message: "Invalid status value"}
	}

	err := u.Repo.UpdateIqubCycleStatus(ctx, in.ID, in.Status)
	if err != nil {
		return err
	}

	if u.Audit != nil {
		_ = u.Audit.Append(ctx, &in.AdminID, "SUPER_ADMIN", "UPDATE_IQUB_CYCLE_STATUS", in.ID.String(), "web", "0.0.0.0")
	}

	return nil
}
