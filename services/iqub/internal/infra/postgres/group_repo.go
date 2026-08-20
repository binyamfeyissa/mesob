package postgres

import (
	"context"
	"errors"
	"time"

	"github.com/gofrs/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/iqub/internal/app"
	"github.com/mesob-wallet/iqub/internal/domain"
)

type GroupRepo struct {
	DB *pgxpool.Pool
}

func (r *GroupRepo) Save(ctx context.Context, g *domain.Group) error {
	_, err := r.DB.Exec(ctx, `
		INSERT INTO iqub_groups (id, name, cycle_minor, frequency, member_limit, payout_order, status, leader_id, pool_account_id, join_code, rotation_number, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
		ON CONFLICT (id) DO UPDATE SET
			status = EXCLUDED.status,
			pool_account_id = EXCLUDED.pool_account_id,
			rotation_number = EXCLUDED.rotation_number
	`, g.ID, g.Name, g.CycleMinor, g.Frequency, g.MemberLimit, g.PayoutOrder,
		string(g.Status), g.LeaderID, g.PoolAccountID, g.JoinCode, g.RotationNumber, g.CreatedAt)
	return err
}

func (r *GroupRepo) ListByUserID(ctx context.Context, userID uuid.UUID) ([]app.GroupWithCycleInfo, error) {
	rows, err := r.DB.Query(ctx, `
		SELECT
			g.id, g.name, g.cycle_minor, g.frequency, g.member_limit, g.leader_id, g.status, COALESCE(g.join_code, ''), g.rotation_number,
			c.id,
			COALESCE(c.number, 0),
			c.due_date,
			COALESCE(c.recipient_id::text, ''),
			(SELECT COUNT(*) FROM iqub_memberships WHERE group_id = g.id AND cycle_state = 'PAID'),
			(SELECT COUNT(*) FROM iqub_memberships WHERE group_id = g.id),
			COALESCE((SELECT recipient_id::text FROM iqub_cycles WHERE group_id = g.id AND status = 'CLOSED' ORDER BY closed_at DESC LIMIT 1), '')
		FROM iqub_groups g
		LEFT JOIN iqub_memberships m ON g.id = m.group_id AND m.user_id = $1
		LEFT JOIN iqub_cycles c ON c.group_id = g.id AND c.status = 'OPEN'
		WHERE g.deleted_at IS NULL AND (m.user_id IS NOT NULL OR g.leader_id = $1)
		ORDER BY g.created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []app.GroupWithCycleInfo
	for rows.Next() {
		var g app.GroupWithCycleInfo
		var gid uuid.UUID
		var cycleID *uuid.UUID
		var cycleNumber int
		var dueDate *time.Time
		var nextPayout string
		var paid, total int64
		var leaderID uuid.UUID
		var rotationNumber int
		var lastPayout string
		if err := rows.Scan(&gid, &g.Name, &g.CycleMinor, &g.Frequency, &g.MemberLimit, &leaderID, &g.Status, &g.JoinCode, &rotationNumber,
			&cycleID, &cycleNumber, &dueDate, &nextPayout, &paid, &total, &lastPayout); err != nil {
			return nil, err
		}
		g.GroupID = gid.String()
		g.LeaderID = leaderID.String()
		g.RotationNumber = rotationNumber
		g.LastPayoutMember = lastPayout
		if cycleID != nil {
			dueDateStr := ""
			if dueDate != nil {
				dueDateStr = dueDate.Format("2006-01-02")
			}
			g.Cycle = &app.CycleInfo{
				ID:               cycleID.String(),
				Number:           cycleNumber,
				Paid:             int(paid),
				Total:            int(total),
				NextPayoutMember: nextPayout,
				DueDate:          dueDateStr,
			}
		}
		out = append(out, g)
	}
	return out, rows.Err()
}

func (r *GroupRepo) FindByIDWithCycleInfo(ctx context.Context, id uuid.UUID) (*app.GroupWithCycleInfo, error) {
	row := r.DB.QueryRow(ctx, `
		SELECT
			g.id, g.name, g.cycle_minor, g.frequency, g.member_limit, g.leader_id, g.status, COALESCE(g.join_code, ''), g.rotation_number,
			c.id,
			COALESCE(c.number, 0),
			c.due_date,
			COALESCE(c.recipient_id::text, ''),
			(SELECT COUNT(*) FROM iqub_memberships WHERE group_id = g.id AND cycle_state = 'PAID'),
			(SELECT COUNT(*) FROM iqub_memberships WHERE group_id = g.id),
			COALESCE((SELECT recipient_id::text FROM iqub_cycles WHERE group_id = g.id AND status = 'CLOSED' ORDER BY closed_at DESC LIMIT 1), '')
		FROM iqub_groups g
		LEFT JOIN iqub_cycles c ON c.group_id = g.id AND c.status = 'OPEN'
		WHERE g.id = $1 AND g.deleted_at IS NULL
	`, id)

	var g app.GroupWithCycleInfo
	var gid uuid.UUID
	var cycleID *uuid.UUID
	var cycleNumber int
	var dueDate *time.Time
	var nextPayout string
	var paid, total int64
	var leaderID uuid.UUID
	var rotationNumber int
	var lastPayout string

	if err := row.Scan(&gid, &g.Name, &g.CycleMinor, &g.Frequency, &g.MemberLimit, &leaderID, &g.Status, &g.JoinCode, &rotationNumber,
		&cycleID, &cycleNumber, &dueDate, &nextPayout, &paid, &total, &lastPayout); err != nil {
		return nil, err
	}
	g.GroupID = gid.String()
	g.LeaderID = leaderID.String()
	g.RotationNumber = rotationNumber
	g.LastPayoutMember = lastPayout
	if cycleID != nil {
		dueDateStr := ""
		if dueDate != nil {
			dueDateStr = dueDate.Format("2006-01-02")
		}
		g.Cycle = &app.CycleInfo{
			ID:               cycleID.String(),
			Number:           cycleNumber,
			Paid:             int(paid),
			Total:            int(total),
			NextPayoutMember: nextPayout,
			DueDate:          dueDateStr,
		}
	}
	return &g, nil
}

func (r *GroupRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.Group, error) {
	const q = `
		SELECT id, name, cycle_minor, frequency, member_limit, payout_order, status, leader_id, pool_account_id, join_code, rotation_number, created_at
		FROM iqub_groups
		WHERE id = $1 AND deleted_at IS NULL`
	row := r.DB.QueryRow(ctx, q, id)
	return scanGroup(row)
}

func (r *GroupRepo) FindByJoinCode(ctx context.Context, code string) (*domain.Group, error) {
	row := r.DB.QueryRow(ctx, `
		SELECT id, name, cycle_minor, frequency, member_limit, payout_order, status, leader_id, pool_account_id, join_code, rotation_number, created_at
		FROM iqub_groups WHERE join_code=$1 AND deleted_at IS NULL
	`, code)
	return scanGroup(row)
}

func scanGroup(row pgx.Row) (*domain.Group, error) {
	g := &domain.Group{}
	var status string
	var createdAt time.Time
	err := row.Scan(&g.ID, &g.Name, &g.CycleMinor, &g.Frequency, &g.MemberLimit,
		&g.PayoutOrder, &status, &g.LeaderID, &g.PoolAccountID, &g.JoinCode, &g.RotationNumber, &createdAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, &notFoundErr{"group"}
		}
		return nil, err
	}
	g.Status = domain.GroupStatus(status)
	g.CreatedAt = createdAt
	return g, nil
}

type notFoundErr struct{ entity string }

func (e *notFoundErr) Error() string { return e.entity + " not found" }
