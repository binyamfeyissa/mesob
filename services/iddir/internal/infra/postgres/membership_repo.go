package postgres

import (
	"context"

	"github.com/gofrs/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/iddir/internal/domain"
)

type MembershipRepo struct {
	DB *pgxpool.Pool
}

func (r *MembershipRepo) Save(ctx context.Context, groupID, userID uuid.UUID) error {
	id, _ := uuid.NewV7()
	_, err := r.DB.Exec(ctx, `
		INSERT INTO iddir_memberships (id, group_id, user_id, coverage_status, joined_at)
		VALUES ($1, $2, $3, 'ACTIVE', NOW())
		ON CONFLICT (group_id, user_id) DO NOTHING
	`, id, groupID, userID)
	return err
}

func (r *MembershipRepo) Remove(ctx context.Context, groupID, userID uuid.UUID) error {
	_, err := r.DB.Exec(ctx, "DELETE FROM iddir_memberships WHERE group_id = $1 AND user_id = $2", groupID, userID)
	return err
}

func (r *MembershipRepo) CountByGroup(ctx context.Context, groupID uuid.UUID) (int, error) {
	var count int
	err := r.DB.QueryRow(ctx, "SELECT COUNT(*) FROM iddir_memberships WHERE group_id = $1", groupID).Scan(&count)
	return count, err
}

func (r *MembershipRepo) ListByGroup(ctx context.Context, groupID uuid.UUID) ([]domain.IddirMembership, error) {
	rows, err := r.DB.Query(ctx, `
		SELECT id, group_id, user_id, coverage_status, joined_at
		FROM iddir_memberships
		WHERE group_id = $1
		ORDER BY joined_at ASC
	`, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.IddirMembership
	for rows.Next() {
		var m domain.IddirMembership
		if err := rows.Scan(&m.ID, &m.GroupID, &m.UserID, &m.CoverageStatus, &m.JoinedAt); err != nil {
			return nil, err
		}
		out = append(out, m)
	}
	return out, rows.Err()
}
