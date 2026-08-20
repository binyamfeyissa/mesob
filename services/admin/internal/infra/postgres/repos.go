package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/gofrs/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/admin/internal/app"
	"github.com/mesob-wallet/admin/internal/domain"
)

// ConfigRepo implements app.ConfigRepository.
type ConfigRepo struct {
	DB *pgxpool.Pool
}

func (r *ConfigRepo) FindByKey(ctx context.Context, key string) (*domain.ConfigItem, error) {
	item := &domain.ConfigItem{}
	var updatedAt time.Time
	err := r.DB.QueryRow(ctx,
		`SELECT key, value, version, updated_by, updated_at FROM admin_config_items WHERE key=$1`,
		key,
	).Scan(&item.Key, &item.Value, &item.Version, &item.UpdatedBy, &updatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, &notFoundErr{key}
		}
		return nil, err
	}
	item.UpdatedAt = updatedAt
	return item, nil
}

func (r *ConfigRepo) Save(ctx context.Context, item *domain.ConfigItem) error {
	_, err := r.DB.Exec(ctx, `
		INSERT INTO admin_config_items (key, value, version, updated_by, updated_at)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (key) DO UPDATE SET
			value = EXCLUDED.value,
			version = EXCLUDED.version,
			updated_by = EXCLUDED.updated_by,
			updated_at = EXCLUDED.updated_at
	`, item.Key, item.Value, item.Version, item.UpdatedBy, time.Now().UTC())
	return err
}

func (r *ConfigRepo) SaveHistory(ctx context.Context, key string, value json.RawMessage, version int, changedBy uuid.UUID, reason string) error {
	id, _ := uuid.NewV7()
	_, err := r.DB.Exec(ctx, `
		INSERT INTO admin_config_history (id, key, value, version, changed_by, reason, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
	`, id, key, value, version, changedBy, reason, time.Now().UTC())
	return err
}

// FlagRepo implements app.FeatureFlagRepository.
type FlagRepo struct {
	DB *pgxpool.Pool
}

func (r *FlagRepo) FindByName(ctx context.Context, name string) (*domain.FeatureFlag, error) {
	f := &domain.FeatureFlag{}
	var updatedAt time.Time
	err := r.DB.QueryRow(ctx,
		`SELECT id, name, enabled, rollout_pct, updated_by, updated_at FROM admin_feature_flags WHERE name=$1`,
		name,
	).Scan(&f.ID, &f.Name, &f.Enabled, &f.RolloutPct, &f.UpdatedBy, &updatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, &notFoundErr{name}
		}
		return nil, err
	}
	f.UpdatedAt = updatedAt
	return f, nil
}

func (r *FlagRepo) Update(ctx context.Context, flag *domain.FeatureFlag) error {
	_, err := r.DB.Exec(ctx, `
		INSERT INTO admin_feature_flags (id, name, enabled, rollout_pct, updated_by, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (name) DO UPDATE SET
			enabled = EXCLUDED.enabled,
			rollout_pct = EXCLUDED.rollout_pct,
			updated_by = EXCLUDED.updated_by,
			updated_at = EXCLUDED.updated_at
	`, flag.ID, flag.Name, flag.Enabled, flag.RolloutPct, flag.UpdatedBy, time.Now().UTC())
	return err
}

// AuditRepo implements app.AuditRepository.
type AuditRepo struct {
	DB *pgxpool.Pool
}

func (r *AuditRepo) Append(ctx context.Context, actorID *uuid.UUID, actorRole, action, target, channel, ip string) error {
	id, _ := uuid.NewV7()
	_, err := r.DB.Exec(ctx, `
		INSERT INTO audit_log (id, actor_id, actor_role, action, target, channel, ip, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`, id, actorID, actorRole, action, target, channel, ip, time.Now().UTC())
	return err
}

func (r *AuditRepo) List(ctx context.Context, filter app.AuditFilter) ([]app.AuditEntry, string, error) {
	query := `
		SELECT id, actor_id, COALESCE(actor_role, 'SYSTEM'), action, target, COALESCE(ip::text, '127.0.0.1'), created_at
		FROM audit_log
		WHERE 1=1
	`
	args := []interface{}{}
	argCount := 1

	if filter.Target != "" {
		query += fmt.Sprintf(" AND target = $%d", argCount)
		args = append(args, filter.Target)
		argCount++
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d", argCount)
	args = append(args, filter.Limit)

	rows, err := r.DB.Query(ctx, query, args...)
	if err != nil {
		return nil, "", err
	}
	defer rows.Close()
	var entries []app.AuditEntry
	for rows.Next() {
		e := app.AuditEntry{}
		var createdAt time.Time
		var actorID, target *string
		if err := rows.Scan(&e.ID, &actorID, &e.ActorRole, &e.Action, &target, &e.IP, &createdAt); err != nil {
			return nil, "", err
		}
		if actorID != nil { e.ActorID = *actorID }
		if target != nil { e.Target = *target }
		e.CreatedAt = createdAt.Format(time.RFC3339)
		entries = append(entries, e)
	}
	return entries, "", rows.Err()
}

// MetricsRepo provides analytical queries across multiple databases
type MetricsRepo struct {
	IdentityDB *pgxpool.Pool
	LedgerDB   *pgxpool.Pool
}

func (r *MetricsRepo) GetSummary(ctx context.Context) (map[string]any, error) {
	var totalUsers int
	if r.IdentityDB != nil {
		r.IdentityDB.QueryRow(ctx, "SELECT COUNT(*) FROM users").Scan(&totalUsers)
	}

	var txnToday int
	var volToday int64
	var companyBalance int64
	if r.LedgerDB != nil {
		todayStart := time.Now().UTC().Truncate(24 * time.Hour)
		r.LedgerDB.QueryRow(ctx, "SELECT COUNT(*), COALESCE(SUM(amount_minor), 0) FROM transactions WHERE created_at >= $1", todayStart).Scan(&txnToday, &volToday)
		r.LedgerDB.QueryRow(ctx, "SELECT balance_minor FROM account_balances WHERE account_id = '00000000-0000-7000-8000-900000000002'").Scan(&companyBalance)
	}

	return map[string]any{
		"users_active":          totalUsers,
		"txn_today":             txnToday,
		"volume_today_minor":    volToday,
		"company_balance_minor": companyBalance,
		"loans_active":          0,
		"open_alerts":           0,
		"float_health":          "OK",
	}, nil
}

func (r *MetricsRepo) GetCompanyTransactions(ctx context.Context) ([]map[string]any, error) {
	if r.LedgerDB == nil {
		return nil, fmt.Errorf("ledger db not initialized")
	}

	query := `
		SELECT e.direction, e.amount_minor, t.id, t.type, t.created_at
		FROM ledger_entries e
		JOIN transactions t ON e.transaction_id = t.id
		WHERE e.account_id = '00000000-0000-7000-8000-900000000002'
		ORDER BY t.created_at DESC
		LIMIT 100
	`
	rows, err := r.LedgerDB.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var txns []map[string]any
	for rows.Next() {
		var dir, txnType string
		var amount int64
		var txnID uuid.UUID
		var createdAt time.Time

		if err := rows.Scan(&dir, &amount, &txnID, &txnType, &createdAt); err != nil {
			return nil, err
		}

		txns = append(txns, map[string]any{
			"direction":    dir,
			"amount_minor": amount,
			"txn_id":       txnID.String(),
			"type":         txnType,
			"created_at":   createdAt.Format(time.RFC3339),
		})
	}
	return txns, nil
}

func (r *MetricsRepo) GetFinanceOverview(ctx context.Context) (map[string]any, error) {
	var userWalletBal int64
	var companyProfit int64
	var agentProfitOwed int64
	var totalMoney int64

	if r.LedgerDB != nil {
		// 1. User Wallet Balances
		r.LedgerDB.QueryRow(ctx, `
			SELECT COALESCE(SUM(b.balance_minor), 0) 
			FROM account_balances b
			JOIN accounts a ON a.id = b.account_id
			WHERE a.type = 'WALLET'
		`).Scan(&userWalletBal)

		// 2. Company Profits (System Fee Pool)
		r.LedgerDB.QueryRow(ctx, `
			SELECT COALESCE(balance_minor, 0)
			FROM account_balances
			WHERE account_id = '00000000-0000-7000-8000-900000000002'
		`).Scan(&companyProfit)

		// 3. Agent Profits Owed
		r.LedgerDB.QueryRow(ctx, `
			SELECT COALESCE(SUM(b.balance_minor), 0) 
			FROM account_balances b
			JOIN accounts a ON a.id = b.account_id
			WHERE a.type IN ('EARNINGS', 'AGENT_EARNINGS')
		`).Scan(&agentProfitOwed)

		// 4. Total Money (Clearing Account)
		r.LedgerDB.QueryRow(ctx, `
			SELECT COALESCE(balance_minor, 0)
			FROM account_balances
			WHERE account_id = '00000000-0000-7000-8000-900000000001'
		`).Scan(&totalMoney)
	}

	return map[string]any{
		"user_wallet_balances_minor": userWalletBal,
		"company_profits_minor":      companyProfit,
		"agent_profits_owed_minor":   agentProfitOwed,
		"total_money_minor":          totalMoney,
	}, nil
}

func (r *MetricsRepo) GetAllSystemTransactions(ctx context.Context, limit int) ([]map[string]any, error) {
	if r.LedgerDB == nil {
		return nil, nil
	}
	
	query := `
		SELECT 
			t.id, t.type, t.status, t.created_at,
			(SELECT COALESCE(MAX(amount_minor), 0) FROM ledger_entries le WHERE le.transaction_id = t.id AND le.direction = 'C') as principal_amount,
			(SELECT COALESCE(SUM(CASE WHEN direction = 'C' THEN amount_minor ELSE -amount_minor END), 0) FROM ledger_entries le WHERE le.transaction_id = t.id AND le.account_id = '00000000-0000-7000-8000-900000000002') as fee_minor
		FROM transactions t
		ORDER BY t.created_at DESC
		LIMIT $1
	`
	rows, err := r.LedgerDB.Query(ctx, query, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var txns []map[string]any
	for rows.Next() {
		var id, txnType, status string
		var amount, fee int64
		var createdAt time.Time
		if err := rows.Scan(&id, &txnType, &status, &createdAt, &amount, &fee); err != nil {
			return nil, err
		}
		txns = append(txns, map[string]any{
			"id":           id,
			"type":         txnType,
			"status":       status,
			"amount_minor": amount,
			"fee_minor":    fee,
			"created_at":   createdAt.Format(time.RFC3339),
		})
	}
	return txns, nil
}


type notFoundErr struct{ key string }

func (e *notFoundErr) Error() string { return "not found: " + e.key }
