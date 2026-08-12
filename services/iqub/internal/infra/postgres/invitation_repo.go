package postgres

import (
	"context"
	"errors"
	"time"

	"github.com/gofrs/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/iqub/internal/domain"
)

type InvitationRepo struct {
	DB *pgxpool.Pool
}

func (r *InvitationRepo) Save(ctx context.Context, inv *domain.Invitation) error {
	_, err := r.DB.Exec(ctx, `
		INSERT INTO iqub_group_invitations (id, group_id, inviter_id, invitee_id, status, created_at)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (group_id, invitee_id) WHERE status = 'PENDING'
		DO UPDATE SET status = EXCLUDED.status, created_at = EXCLUDED.created_at
	`, inv.ID, inv.GroupID, inv.InviterID, inv.InviteeID, string(inv.Status), inv.CreatedAt)
	return err
}

func (r *InvitationRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.Invitation, error) {
	row := r.DB.QueryRow(ctx, `
		SELECT id, group_id, inviter_id, invitee_id, status, created_at
		FROM iqub_group_invitations WHERE id=$1
	`, id)
	return scanInvitation(row)
}

func (r *InvitationRepo) ListPendingByUser(ctx context.Context, userID uuid.UUID) ([]*domain.Invitation, error) {
	rows, err := r.DB.Query(ctx, `
		SELECT id, group_id, inviter_id, invitee_id, status, created_at
		FROM iqub_group_invitations WHERE invitee_id=$1 AND status='PENDING'
		ORDER BY created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []*domain.Invitation
	for rows.Next() {
		inv, err := scanInvitation(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, inv)
	}
	return out, rows.Err()
}

func scanInvitation(row pgx.Row) (*domain.Invitation, error) {
	var inv domain.Invitation
	var status string
	var createdAt time.Time
	err := row.Scan(&inv.ID, &inv.GroupID, &inv.InviterID, &inv.InviteeID, &status, &createdAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, errors.New("invitation not found")
		}
		return nil, err
	}
	inv.Status = domain.InvitationStatus(status)
	inv.CreatedAt = createdAt
	return &inv, nil
}
