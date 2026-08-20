package postgres

import (
	"context"
	"time"

	"github.com/gofrs/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/iqub/internal/domain"
)

type MembershipRepo struct {
	DB *pgxpool.Pool
}

func (r *MembershipRepo) Save(ctx context.Context, m *domain.Membership) error {
	_, err := r.DB.Exec(ctx, `
		INSERT INTO iqub_memberships (id, group_id, user_id, payout_order, cycle_state, debt_minor, joined_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (id) DO UPDATE SET
			cycle_state = EXCLUDED.cycle_state,
			debt_minor = EXCLUDED.debt_minor
	`, m.ID, m.GroupID, m.UserID, m.PayoutOrder, string(m.CycleState), m.DebtMinor, m.JoinedAt)
	return err
}

func (r *MembershipRepo) FindByGroupAndUser(ctx context.Context, groupID, userID uuid.UUID) (*domain.Membership, error) {
	m := &domain.Membership{}
	var cycleState string
	var joinedAt time.Time
	err := r.DB.QueryRow(ctx, `
		SELECT id, group_id, user_id, payout_order, cycle_state, debt_minor, joined_at
		FROM iqub_memberships WHERE group_id=$1 AND user_id=$2
	`, groupID, userID).Scan(&m.ID, &m.GroupID, &m.UserID, &m.PayoutOrder, &cycleState, &m.DebtMinor, &joinedAt)
	if err != nil {
		return nil, err
	}
	m.CycleState = domain.CycleState(cycleState)
	m.JoinedAt = joinedAt
	return m, nil
}

func (r *MembershipRepo) ListByUser(ctx context.Context, userID uuid.UUID) ([]domain.Membership, error) {
	rows, err := r.DB.Query(ctx, `
		SELECT id, group_id, user_id, payout_order, cycle_state, debt_minor, joined_at
		FROM iqub_memberships WHERE user_id=$1 ORDER BY joined_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var memberships []domain.Membership
	for rows.Next() {
		m := domain.Membership{}
		var cycleState string
		var joinedAt time.Time
		if err := rows.Scan(&m.ID, &m.GroupID, &m.UserID, &m.PayoutOrder, &cycleState, &m.DebtMinor, &joinedAt); err != nil {
			return nil, err
		}
		m.CycleState = domain.CycleState(cycleState)
		m.JoinedAt = joinedAt
		memberships = append(memberships, m)
	}
	return memberships, rows.Err()
}

func (r *MembershipRepo) ListByGroup(ctx context.Context, groupID uuid.UUID) ([]domain.Membership, error) {
	rows, err := r.DB.Query(ctx, `
		SELECT id, group_id, user_id, payout_order, cycle_state, debt_minor, joined_at
		FROM iqub_memberships WHERE group_id=$1 ORDER BY payout_order ASC
	`, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var memberships []domain.Membership
	for rows.Next() {
		m := domain.Membership{}
		var cycleState string
		var joinedAt time.Time
		if err := rows.Scan(&m.ID, &m.GroupID, &m.UserID, &m.PayoutOrder, &cycleState, &m.DebtMinor, &joinedAt); err != nil {
			return nil, err
		}
		m.CycleState = domain.CycleState(cycleState)
		m.JoinedAt = joinedAt
		memberships = append(memberships, m)
	}
	return memberships, rows.Err()
}

func (r *MembershipRepo) Remove(ctx context.Context, groupID, userID uuid.UUID) error {
	_, err := r.DB.Exec(ctx, "DELETE FROM iqub_memberships WHERE group_id = $1 AND user_id = $2", groupID, userID)
	return err
}

func (r *MembershipRepo) MarkAsPaidIfPending(ctx context.Context, groupID, userID uuid.UUID) (bool, error) {
	tag, err := r.DB.Exec(ctx, "UPDATE iqub_memberships SET cycle_state = 'PAID' WHERE group_id = $1 AND user_id = $2 AND cycle_state = 'PENDING'", groupID, userID)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

func (r *MembershipRepo) RevertToPending(ctx context.Context, groupID, userID uuid.UUID) error {
	_, err := r.DB.Exec(ctx, "UPDATE iqub_memberships SET cycle_state = 'PENDING' WHERE group_id = $1 AND user_id = $2 AND cycle_state = 'PAID'", groupID, userID)
	return err
}

func (r *MembershipRepo) ClearDebtIfGreaterThanZero(ctx context.Context, groupID, userID uuid.UUID) (bool, error) {
	tag, err := r.DB.Exec(ctx, "UPDATE iqub_memberships SET debt_minor = 0 WHERE group_id = $1 AND user_id = $2 AND debt_minor > 0", groupID, userID)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

func (r *MembershipRepo) RestoreDebt(ctx context.Context, groupID, userID uuid.UUID, amount int64) error {
	_, err := r.DB.Exec(ctx, "UPDATE iqub_memberships SET debt_minor = debt_minor + $3 WHERE group_id = $1 AND user_id = $2", groupID, userID, amount)
	return err
}
