package postgres

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// QueryRepo provides data access for branch dashboard workflows
// fetching directly from mesob_identity and mesob_branch.
type QueryRepo struct {
	BranchDB   *pgxpool.Pool
	IdentityDB *pgxpool.Pool
	LedgerDB   *pgxpool.Pool
}

func (r *QueryRepo) GetAgents(ctx context.Context) ([]map[string]any, error) {
	rows, err := r.IdentityDB.Query(ctx, `
		SELECT id, msisdn as business_name, status
		FROM users
		WHERE role = 'AGENT' AND deleted_at IS NULL
		ORDER BY created_at DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var agents []map[string]any
	for rows.Next() {
		var id, businessName, status string
		if err := rows.Scan(&id, &businessName, &status); err != nil {
			return nil, err
		}
		agents = append(agents, map[string]any{
			"id":            id,
			"business_name": businessName,
			"status":        status,
		})
	}
	if agents == nil {
		agents = []map[string]any{}
	}
	return agents, nil
}

func (r *QueryRepo) GetKYCQueue(ctx context.Context) ([]map[string]any, error) {
	rows, err := r.IdentityDB.Query(ctx, `
		SELECT id, msisdn, kyc_tier, created_at, status
		FROM users
		WHERE status = 'PENDING' AND role != 'AGENT' AND deleted_at IS NULL
		ORDER BY created_at ASC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var queue []map[string]any
	for rows.Next() {
		var id, msisdn, status string
		var currentTier int
		var createdAt time.Time
		if err := rows.Scan(&id, &msisdn, &currentTier, &createdAt, &status); err != nil {
			return nil, err
		}
		queue = append(queue, map[string]any{
			"user_id":        id,
			"msisdn":         msisdn,
			"current_tier":   currentTier,
			"requested_tier": currentTier + 1, // Basic assumption for demo purposes
			"submitted_at":   createdAt.Format(time.RFC3339),
			"status":         status,
		})
	}
	if queue == nil {
		queue = []map[string]any{}
	}
	return queue, nil
}

func (r *QueryRepo) ReviewKYC(ctx context.Context, userID, decision string, targetTier int) error {
	var status string
	if decision == "APPROVE" {
		status = "ACTIVE"
	} else {
		status = "REJECTED"
	}
	
	_, err := r.IdentityDB.Exec(ctx, `
		UPDATE users 
		SET status = $1, kyc_tier = $2, updated_at = $3
		WHERE id = $4
	`, status, targetTier, time.Now().UTC(), userID)
	return err
}

func (r *QueryRepo) GetSettlements(ctx context.Context) ([]map[string]any, error) {
	rows, err := r.BranchDB.Query(ctx, `
		SELECT id, agent_id, amount_minor, 'CONFIRMED' as status, confirmed_at
		FROM branch_settlements
		ORDER BY confirmed_at DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var settlements []map[string]any
	for rows.Next() {
		var id, agentID string
		var amount int64
		var status string
		var confirmedAt time.Time
		if err := rows.Scan(&id, &agentID, &amount, &status, &confirmedAt); err != nil {
			return nil, err
		}
		settlements = append(settlements, map[string]any{
			"id":           id,
			"agent_id":     agentID,
			"amount_minor": amount,
			"status":       status,
			"confirmed_at": confirmedAt.Format(time.RFC3339),
		})
	}
	if settlements == nil {
		settlements = []map[string]any{}
	}
	return settlements, nil
}

func (r *QueryRepo) GetDisputes(ctx context.Context) ([]map[string]any, error) {
	rows, err := r.BranchDB.Query(ctx, `
		SELECT id, transaction_id, raised_by, reason, resolution, created_at
		FROM branch_disputes
		ORDER BY created_at DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var disputes []map[string]any
	for rows.Next() {
		var id, transactionID, raisedBy, reason string
		var resolution *string
		var createdAt time.Time
		if err := rows.Scan(&id, &transactionID, &raisedBy, &reason, &resolution, &createdAt); err != nil {
			return nil, err
		}
		disputes = append(disputes, map[string]any{
			"id":             id,
			"transaction_id": transactionID,
			"raised_by":      raisedBy,
			"reason":         reason,
			"resolution":     resolution,
			"created_at":     createdAt.Format(time.RFC3339),
		})
	}
	if disputes == nil {
		disputes = []map[string]any{}
	}
	return disputes, nil
}
