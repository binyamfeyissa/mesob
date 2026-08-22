package postgres

import (
	"context"
	"fmt"
	"strings"

	"github.com/gofrs/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/admin/internal/app"
	"github.com/mesob-wallet/admin/internal/domain"
)

// UserManagementRepo implements app.UserManagementRepository.
type UserManagementRepo struct {
	IdentityDB *pgxpool.Pool
	LedgerDB   *pgxpool.Pool
	IqubDB     *pgxpool.Pool
	IddirDB    *pgxpool.Pool
}

var _ app.UserManagementRepository = (*UserManagementRepo)(nil)

func (r *UserManagementRepo) ListUsers(ctx context.Context, limit, offset int, search, status string, kycTier int, sortBy, sortOrder string) ([]domain.AdminUser, int, error) {
	if r.IdentityDB == nil {
		return nil, 0, fmt.Errorf("IdentityDB is not configured")
	}

	where := []string{"1=1"}
	args := []any{}
	argIdx := 1

	if search != "" {
		where = append(where, fmt.Sprintf("(msisdn ILIKE $%d OR id::text ILIKE $%d)", argIdx, argIdx))
		args = append(args, "%"+search+"%")
		argIdx++
	}

	if status != "" && status != "ALL" {
		where = append(where, fmt.Sprintf("status = $%d", argIdx))
		args = append(args, status)
		argIdx++
	}

	if kycTier >= 0 {
		where = append(where, fmt.Sprintf("kyc_tier = $%d", argIdx))
		args = append(args, kycTier)
		argIdx++
	}

	whereClause := strings.Join(where, " AND ")

	countQuery := fmt.Sprintf("SELECT COUNT(*) FROM users WHERE %s", whereClause)
	var total int
	if err := r.IdentityDB.QueryRow(ctx, countQuery, args...).Scan(&total); err != nil {
		return nil, 0, err
	}

	// Default sorting
	orderCol := "created_at"
	orderDir := "DESC"

	if sortBy == "created_at" || sortBy == "last_login" {
		// assuming updated_at represents last_login since it updates on auth
		if sortBy == "last_login" {
			orderCol = "updated_at"
		} else {
			orderCol = sortBy
		}
	}
	if sortOrder == "asc" || sortOrder == "ASC" {
		orderDir = "ASC"
	}

	query := fmt.Sprintf(`
		SELECT id, msisdn, full_name_enc, kyc_tier, role, status, preferred_lang, credit_score, created_at, updated_at
		FROM users
		WHERE %s
		ORDER BY %s %s
		LIMIT $%d OFFSET $%d
	`, whereClause, orderCol, orderDir, argIdx, argIdx+1)
	
	args = append(args, limit, offset)

	rows, err := r.IdentityDB.Query(ctx, query, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	var users []domain.AdminUser
	for rows.Next() {
		var u domain.AdminUser
		var nameBytes []byte
		var updatedAt interface{}
		if err := rows.Scan(
			&u.ID, &u.MSISDN, &nameBytes, &u.KYCTier, &u.Role, &u.Status, &u.PreferredLang, &u.CreditScore, &u.CreatedAt, &updatedAt,
		); err != nil {
			return nil, 0, err
		}
		u.FullName = string(nameBytes)
		if u.FullName == "" {
			u.FullName = "User (" + u.MSISDN + ")"
		}
		users = append(users, u)
	}

	return users, total, nil
}

func (r *UserManagementRepo) GetUserProfile(ctx context.Context, id uuid.UUID) (*domain.AdminUser, error) {
	if r.IdentityDB == nil {
		return nil, fmt.Errorf("IdentityDB is not configured")
	}

	var u domain.AdminUser
	var nameBytes []byte
	var updatedAt interface{}
	err := r.IdentityDB.QueryRow(ctx, `
		SELECT id, msisdn, full_name_enc, kyc_tier, role, status, preferred_lang, credit_score, created_at, updated_at
		FROM users WHERE id = $1
	`, id).Scan(
		&u.ID, &u.MSISDN, &nameBytes, &u.KYCTier, &u.Role, &u.Status, &u.PreferredLang, &u.CreditScore, &u.CreatedAt, &updatedAt,
	)
	if err != nil {
		if err == pgx.ErrNoRows {
			return nil, fmt.Errorf("user not found")
		}
		return nil, err
	}
	u.FullName = string(nameBytes)
	if u.FullName == "" {
		u.FullName = "User (" + u.MSISDN + ")"
	}

	return &u, nil
}

func (r *UserManagementRepo) GetUserLedger(ctx context.Context, id uuid.UUID) (*domain.UserLedger, error) {
	if r.LedgerDB == nil {
		return nil, fmt.Errorf("LedgerDB is not configured")
	}

	var ledger domain.UserLedger
	
	err := r.LedgerDB.QueryRow(ctx, `
		SELECT id, currency FROM accounts WHERE owner_id = $1 LIMIT 1
	`, id).Scan(&ledger.AccountID, &ledger.Currency)
	
	if err != nil {
		if err == pgx.ErrNoRows {
			return nil, nil // No wallet yet
		}
		return nil, err
	}

	// Calculate balance (Credit - Debit)
	// Notice: checking ledger schema direction is 'C' or 'D'
	err = r.LedgerDB.QueryRow(ctx, `
		SELECT COALESCE(SUM(CASE WHEN direction = 'C' THEN amount_minor ELSE -amount_minor END), 0)
		FROM ledger_entries WHERE account_id = $1
	`, ledger.AccountID).Scan(&ledger.BalanceMinor)
	if err != nil {
		ledger.BalanceMinor = 0
	}

	return &ledger, nil
}

func (r *UserManagementRepo) GetUserTransactions(ctx context.Context, accountID uuid.UUID, limit, offset int) ([]domain.UserTransaction, int, error) {
	if r.LedgerDB == nil {
		return nil, 0, fmt.Errorf("LedgerDB is not configured")
	}

	var total int
	err := r.LedgerDB.QueryRow(ctx, `SELECT COUNT(DISTINCT transaction_id) FROM ledger_entries WHERE account_id = $1`, accountID).Scan(&total)
	if err != nil {
		return nil, 0, err
	}

	rows, err := r.LedgerDB.Query(ctx, `
		SELECT t.id, t.type, t.status, e.amount_minor, e.direction, t.created_at
		FROM ledger_entries e
		JOIN transactions t ON e.transaction_id = t.id
		WHERE e.account_id = $1
		ORDER BY t.created_at DESC
		LIMIT $2 OFFSET $3
	`, accountID, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	var txns []domain.UserTransaction
	for rows.Next() {
		var t domain.UserTransaction
		if err := rows.Scan(&t.ID, &t.Type, &t.Status, &t.AmountMinor, &t.Direction, &t.CreatedAt); err != nil {
			return nil, 0, err
		}
		txns = append(txns, t)
	}

	return txns, total, nil
}

func (r *UserManagementRepo) GetUserIqub(ctx context.Context, id uuid.UUID) ([]domain.UserIqub, error) {
	if r.IqubDB == nil {
		return nil, nil
	}

	rows, err := r.IqubDB.Query(ctx, `
		SELECT m.id, g.id, g.name, COALESCE(m.payout_order, 0), m.cycle_state, g.cycle_minor, g.frequency, m.joined_at
		FROM iqub_memberships m
		JOIN iqub_groups g ON m.group_id = g.id
		WHERE m.user_id = $1
	`, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var iqubs []domain.UserIqub
	for rows.Next() {
		var i domain.UserIqub
		if err := rows.Scan(&i.ID, &i.GroupID, &i.GroupName, &i.PayoutOrder, &i.CycleState, &i.CycleMinor, &i.Frequency, &i.JoinedAt); err != nil {
			return nil, err
		}
		iqubs = append(iqubs, i)
	}

	return iqubs, nil
}

func (r *UserManagementRepo) GetUserIddir(ctx context.Context, id uuid.UUID) ([]domain.UserIddir, error) {
	if r.IddirDB == nil {
		return nil, nil
	}

	rows, err := r.IddirDB.Query(ctx, `
		SELECT m.id, g.id, g.name, m.coverage_status, g.premium_minor, g.frequency, m.joined_at
		FROM iddir_memberships m
		JOIN iddir_groups g ON m.group_id = g.id
		WHERE m.user_id = $1
	`, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var iddirs []domain.UserIddir
	for rows.Next() {
		var i domain.UserIddir
		if err := rows.Scan(&i.ID, &i.GroupID, &i.GroupName, &i.CoverageStatus, &i.PremiumMinor, &i.Frequency, &i.JoinedAt); err != nil {
			return nil, err
		}
		iddirs = append(iddirs, i)
	}

	return iddirs, nil
}

func (r *UserManagementRepo) UpdateUserStatus(ctx context.Context, id uuid.UUID, status string) error {
	if r.IdentityDB == nil {
		return fmt.Errorf("IdentityDB is not configured")
	}

	_, err := r.IdentityDB.Exec(ctx, `UPDATE users SET status = $1, updated_at = NOW() WHERE id = $2`, status, id)
	return err
}

func (r *UserManagementRepo) UpdateUserScore(ctx context.Context, id uuid.UUID, score float64) error {
	if r.IdentityDB == nil {
		return fmt.Errorf("IdentityDB is not configured")
	}

	_, err := r.IdentityDB.Exec(ctx, `UPDATE users SET credit_score = $1, updated_at = NOW() WHERE id = $2`, score, id)
	return err
}

