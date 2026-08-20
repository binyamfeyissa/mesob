package app

import (
	"context"

	"github.com/gofrs/uuid"
)

type ListGroupAuditUseCase struct {
	Repo AuditRepository
}

func (u *ListGroupAuditUseCase) Execute(ctx context.Context, groupID uuid.UUID) ([]AuditEntry, error) {
	entries, _, err := u.Repo.List(ctx, AuditFilter{
		Target: groupID.String(),
		Limit:  50,
	})
	if err != nil {
		return nil, err
	}
	if entries == nil {
		entries = []AuditEntry{}
	}
	return entries, nil
}
