package postgres

import (
	"context"

	"github.com/gofrs/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/iqub/internal/domain"
)

type CycleRepo struct {
	DB *pgxpool.Pool
}

func (r *CycleRepo) Create(ctx context.Context, c *domain.Cycle) error {
	_, err := r.DB.Exec(ctx, `
		INSERT INTO iqub_cycles (id, group_id, number, status, recipient_id, due_date, closed_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
	`, c.ID, c.GroupID, c.Number, c.Status, c.RecipientID, c.DueDate, c.ClosedAt)
	return err
}

func (r *CycleRepo) Close(ctx context.Context, cycleID uuid.UUID) error {
	_, err := r.DB.Exec(ctx, `
		UPDATE iqub_cycles SET status = 'CLOSED', closed_at = NOW()
		WHERE id = $1 AND status = 'OPEN'
	`, cycleID)
	return err
}
