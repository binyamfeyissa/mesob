package postgres

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/gofrs/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/admin/internal/app"
	"github.com/mesob-wallet/admin/internal/domain"
)

type AgentManagementRepo struct {
	AgentDB    *pgxpool.Pool
	IdentityDB *pgxpool.Pool
	LedgerDB   *pgxpool.Pool
	IqubDB     *pgxpool.Pool
	IddirDB    *pgxpool.Pool
	AdminDB    *pgxpool.Pool
}

var _ app.AgentManagementRepository = (*AgentManagementRepo)(nil)

func (r *AgentManagementRepo) ListAgents(ctx context.Context, limit, offset int, search, status string) ([]domain.AdminAgent, int, error) {
	if r.AgentDB == nil || r.IdentityDB == nil {
		return nil, 0, fmt.Errorf("databases not configured")
	}

	// This should ideally be a federated query or a single database view.
	// Since they are microservices with separate DBs, we query AgentDB first,
	// then decorate with IdentityDB and LedgerDB data.
	
	// Query AgentDB
	query := `
		SELECT id, user_id, float_account_id, region_id, status, created_at
		FROM agents
		WHERE deleted_at IS NULL
	`
	args := []interface{}{}
	argCount := 1

	if status != "" {
		query += fmt.Sprintf(" AND status = $%d", argCount)
		args = append(args, status)
		argCount++
	}

	query += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", argCount, argCount+1)
	args = append(args, limit, offset)

	query = strings.Replace(query, "SELECT id, user_id, float_account_id, region_id, status, created_at", "SELECT id, user_id, float_account_id, region_id, status, created_at, tin", 1)
	
	rows, err := r.AgentDB.Query(ctx, query, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	var agents []domain.AdminAgent
	type agentRow struct {
		ID             uuid.UUID
		UserID         uuid.UUID
		FloatAccountID *uuid.UUID
		RegionID       uuid.UUID
		Status         string
		CreatedAt      time.Time
		TIN            *string
	}
	var agentRows []agentRow
	for rows.Next() {
		var a agentRow
		if err := rows.Scan(&a.ID, &a.UserID, &a.FloatAccountID, &a.RegionID, &a.Status, &a.CreatedAt, &a.TIN); err != nil {
			return nil, 0, err
		}
		agentRows = append(agentRows, a)
	}
	rows.Close()

	// Query count
	var total int
	countQuery := "SELECT COUNT(*) FROM agents WHERE deleted_at IS NULL"
	countArgs := []interface{}{}
	if status != "" {
		countQuery += " AND status = $1"
		countArgs = append(countArgs, status)
	}
	_ = r.AgentDB.QueryRow(ctx, countQuery, countArgs...).Scan(&total)

	// Decorate with Identity and Ledger Data
	for _, ar := range agentRows {
		agent := domain.AdminAgent{
			ID:        ar.ID,
			UserID:    ar.UserID,
			Status:    ar.Status,
			CreatedAt: ar.CreatedAt,
		}
		if ar.TIN != nil {
			agent.TIN = *ar.TIN
		}

		// Identity
		var msisdn string
		var fullName []byte
		err := r.IdentityDB.QueryRow(ctx, "SELECT msisdn, full_name_enc FROM users WHERE id = $1", ar.UserID).Scan(&msisdn, &fullName)
		if err == nil {
			agent.Phone = msisdn
			nameStr := string(fullName)
			if nameStr == "" {
				nameStr = "Agent (" + msisdn + ")"
			}
			agent.OwnerName = nameStr
			agent.BusinessName = nameStr + " Business"
		} else {
			agent.Phone = "+251911000000"
			agent.OwnerName = "Agent Owner"
			agent.BusinessName = "Agent Business"
		}

		var regionName string
		err = r.IdentityDB.QueryRow(ctx, "SELECT name FROM regions WHERE id = $1", ar.RegionID).Scan(&regionName)
		if err == nil {
			agent.Region = regionName
		} else {
			agent.Region = "Unknown"
		}

		// Ledger
		if r.LedgerDB != nil {
			if ar.FloatAccountID != nil {
				var balanceMinor int64
				err = r.LedgerDB.QueryRow(ctx, "SELECT balance_minor FROM account_balances WHERE account_id = $1", *ar.FloatAccountID).Scan(&balanceMinor)
				if err == nil {
					agent.WalletBalance = float64(balanceMinor) / 100.0
				}
			} else {
				var balanceMinor int64
				err = r.LedgerDB.QueryRow(ctx, `
					SELECT balance_minor
					FROM account_balances
					WHERE account_id IN (
						SELECT id FROM accounts WHERE owner_id = $1 ORDER BY created_at ASC LIMIT 1
					)
				`, ar.UserID).Scan(&balanceMinor)
				if err == nil {
					agent.WalletBalance = float64(balanceMinor) / 100.0
				}
			}
		}

		agents = append(agents, agent)
	}

	return agents, total, nil
}

func (r *AgentManagementRepo) CreateAgent(ctx context.Context, nationalID, ownerName, phone, region, tin string) (uuid.UUID, error) {
	// 1. Get region ID from mesob_identity
	var regionID uuid.UUID
	err := r.IdentityDB.QueryRow(ctx, "SELECT id FROM regions WHERE name ILIKE $1 LIMIT 1", region).Scan(&regionID)
	if err != nil {
		// fallback to addis ababa if region not found, for safety
		err = r.IdentityDB.QueryRow(ctx, "SELECT id FROM regions WHERE name = 'Addis Ababa' LIMIT 1").Scan(&regionID)
		if err != nil {
			return uuid.Nil, fmt.Errorf("could not find region: %v", err)
		}
	}

	// 2. Create User in mesob_identity
	userID, _ := uuid.NewV4()
	_, err = r.IdentityDB.Exec(ctx, `
		INSERT INTO users (id, msisdn, full_name_enc, fan_ciphertext, role, status, created_at, updated_at) 
		VALUES ($1, $2, $3, $4, 'AGENT', 'PENDING_KYC', NOW(), NOW())
	`, userID, phone, []byte(ownerName), []byte(nationalID))
	if err != nil {
		return uuid.Nil, fmt.Errorf("failed to create user: %v", err)
	}

	// 3. Create Agent in mesob_agent
	agentID, _ := uuid.NewV4()
	floatLimit := int64(100000000) // Default 1 million ETB limit
	_, err = r.AgentDB.Exec(ctx, `
		INSERT INTO agents (id, user_id, region_id, status, float_limit_minor, created_at, tin)
		VALUES ($1, $2, $3, 'PENDING_KYC', $4, NOW(), $5)
	`, agentID, userID, regionID, floatLimit, tin)
	if err != nil {
		return uuid.Nil, fmt.Errorf("failed to create agent: %v", err)
	}

	return agentID, nil
}

func (r *AgentManagementRepo) GetAgentDetail(ctx context.Context, id uuid.UUID) (*domain.AdminAgentDetail, error) {
	if r.AgentDB == nil || r.IdentityDB == nil {
		return nil, fmt.Errorf("databases not configured")
	}

	var ar struct {
		ID                uuid.UUID
		UserID            uuid.UUID
		FloatAccountID    *uuid.UUID
		EarningsAccountID *uuid.UUID
		RegionID          uuid.UUID
		Status            string
		TIN               *string
		CreatedAt         time.Time
	}

	err := r.AgentDB.QueryRow(ctx, `
		SELECT id, user_id, float_account_id, earnings_account_id, region_id, status, tin, created_at
		FROM agents WHERE (id = $1 OR user_id = $1) AND deleted_at IS NULL
	`, id).Scan(&ar.ID, &ar.UserID, &ar.FloatAccountID, &ar.EarningsAccountID, &ar.RegionID, &ar.Status, &ar.TIN, &ar.CreatedAt)
	if err != nil {
		return nil, err
	}

	agent := domain.AdminAgent{
		ID:        ar.ID,
		UserID:    ar.UserID,
		Status:    ar.Status,
		CreatedAt: ar.CreatedAt,
	}
	if ar.TIN != nil {
		agent.TIN = *ar.TIN
	}

	// Identity
	var msisdn string
	var fullName []byte
	var fanCiphertext []byte
	err = r.IdentityDB.QueryRow(ctx, "SELECT msisdn, full_name_enc, fan_ciphertext FROM users WHERE id = $1", ar.UserID).Scan(&msisdn, &fullName, &fanCiphertext)
	if err == nil {
		agent.Phone = msisdn
		nameStr := string(fullName)
		if nameStr == "" {
			nameStr = "Agent (" + msisdn + ")"
		}
		agent.OwnerName = nameStr
		agent.BusinessName = nameStr + " Business"
		if len(fanCiphertext) > 0 {
			agent.NationalID = string(fanCiphertext)
		}
	} else {
		agent.Phone = "+251911000000"
		agent.OwnerName = "Agent Owner"
		agent.BusinessName = "Agent Business"
	}

	var regionName string
	err = r.IdentityDB.QueryRow(ctx, "SELECT name FROM regions WHERE id = $1", ar.RegionID).Scan(&regionName)
	if err == nil {
		agent.Region = regionName
	} else {
		agent.Region = "Unknown"
	}

	// Ledger Account & Balance Lookup
	var accountID *uuid.UUID = ar.FloatAccountID
	if r.LedgerDB != nil {
		if accountID == nil {
			var accID uuid.UUID
			err := r.LedgerDB.QueryRow(ctx, `
				SELECT id FROM accounts
				WHERE (owner_id = $1 OR owner_id = $2) AND status = 'ACTIVE'
				ORDER BY created_at ASC LIMIT 1
			`, ar.ID, ar.UserID).Scan(&accID)
			if err == nil {
				accountID = &accID
			}
		}

		if accountID != nil {
			var netBalance int64
			err := r.LedgerDB.QueryRow(ctx, `
				SELECT balance_minor FROM account_balances WHERE account_id = $1
			`, *accountID).Scan(&netBalance)
			if err == nil {
				agent.WalletBalance = float64(netBalance) / 100.0
			}
		}
	}

	// Ledger Transactions
	transactions := make([]domain.UserTransaction, 0)
	if r.LedgerDB != nil {
		query := `
			SELECT t.id, t.type, t.status, e.amount_minor, e.direction, t.created_at
			FROM ledger_entries e
			JOIN transactions t ON e.transaction_id = t.id
			WHERE e.account_id IN (
				SELECT id FROM accounts WHERE owner_id = $1 OR owner_id = $2
			)
			ORDER BY t.created_at DESC LIMIT 50
		`
		if accountID != nil {
			query = `
				SELECT t.id, t.type, t.status, e.amount_minor, e.direction, t.created_at
				FROM ledger_entries e
				JOIN transactions t ON e.transaction_id = t.id
				WHERE e.account_id = $1 OR e.account_id IN (
					SELECT id FROM accounts WHERE owner_id = $2 OR owner_id = $3
				)
				ORDER BY t.created_at DESC LIMIT 50
			`
		}

		var rows pgx.Rows
		if accountID != nil {
			rows, err = r.LedgerDB.Query(ctx, query, *accountID, ar.ID, ar.UserID)
		} else {
			rows, err = r.LedgerDB.Query(ctx, query, ar.ID, ar.UserID)
		}

		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var tx domain.UserTransaction
				if err := rows.Scan(&tx.ID, &tx.Type, &tx.Status, &tx.AmountMinor, &tx.Direction, &tx.CreatedAt); err == nil {
					transactions = append(transactions, tx)
				}
			}
		}
	}

	// Payout Requests / Settlements
	payoutRequests := make([]domain.AgentSettlement, 0)
	settlementRows, err := r.AgentDB.Query(ctx, `
		SELECT id, branch_id, amount_minor, COALESCE(authorised_by, '00000000-0000-0000-0000-000000000000'::uuid), confirmed_at, created_at
		FROM settlements WHERE agent_id = $1 OR agent_id = $2 ORDER BY created_at DESC LIMIT 50
	`, ar.ID, ar.UserID)
	if err == nil {
		defer settlementRows.Close()
		for settlementRows.Next() {
			var s domain.AgentSettlement
			var branchID *uuid.UUID
			var authorisedBy uuid.UUID
			var confirmedAt *time.Time
			if err := settlementRows.Scan(&s.ID, &branchID, &s.AmountMinor, &authorisedBy, &confirmedAt, &s.CreatedAt); err == nil {
				s.BranchID = branchID
				s.AuthorisedBy = authorisedBy
				s.ConfirmedAt = confirmedAt
				payoutRequests = append(payoutRequests, s)
			}
		}
	}


	// Onboarded Users (Users registered in agent's region or linked network)
	// Currently there is no 'onboarded_by' column in IdentityDB. 
	// We will return an empty list instead of faking it with region users.
	onboardedUsers := make([]domain.AgentOnboardedUser, 0)

	// Groups Created (Iqub & Iddir groups led or managed by agent)
	groupsCreated := make([]domain.AgentGroup, 0)
	if r.IqubDB != nil {
		iqubRows, err := r.IqubDB.Query(ctx, `
			SELECT id, name, member_limit, cycle_minor, status, created_at
			FROM iqub_groups
			WHERE (leader_id = $1 OR agent_id = $1 OR agent_id = $2) AND deleted_at IS NULL
			ORDER BY created_at DESC LIMIT 20
		`, ar.UserID, ar.ID)
		if err == nil {
			defer iqubRows.Close()
			for iqubRows.Next() {
				var g domain.AgentGroup
				var cycleMinor int64
				if err := iqubRows.Scan(&g.ID, &g.Name, &g.MemberCount, &cycleMinor, &g.Status, &g.CreatedAt); err == nil {
					g.Type = "IQUB"
					g.AmountMinor = cycleMinor
					groupsCreated = append(groupsCreated, g)
				}
			}
		}
	}

	if r.IddirDB != nil {
		iddirRows, err := r.IddirDB.Query(ctx, `
			SELECT id, name, premium_minor, status, created_at
			FROM iddir_groups
			WHERE (leader_id = $1 OR leader_id = $2) AND deleted_at IS NULL
			ORDER BY created_at DESC LIMIT 20
		`, ar.UserID, ar.ID)
		if err == nil {
			defer iddirRows.Close()
			for iddirRows.Next() {
				var g domain.AgentGroup
				var premiumMinor int64
				if err := iddirRows.Scan(&g.ID, &g.Name, &premiumMinor, &g.Status, &g.CreatedAt); err == nil {
					g.Type = "IDDIR"
					g.AmountMinor = premiumMinor
					g.MemberCount = 1
					groupsCreated = append(groupsCreated, g)
				}
			}
		}
	}

	// Action Logs (Audit Trail in AdminDB)
	actionLogs := make([]domain.AgentActionLog, 0)
	if r.AdminDB != nil {
		idPattern := "%" + ar.ID.String() + "%"
		userPattern := "%" + ar.UserID.String() + "%"
		logRows, err := r.AdminDB.Query(ctx, `
			SELECT id, action, COALESCE(ip::text, '127.0.0.1'), COALESCE(target, 'agent'), created_at
			FROM audit_log
			WHERE actor_id = $1 OR actor_id = $2
			   OR target LIKE $3 OR target LIKE $4
			ORDER BY created_at DESC LIMIT 50
		`, ar.UserID, ar.ID, idPattern, userPattern)
		if err == nil {
			defer logRows.Close()
			for logRows.Next() {
				var l domain.AgentActionLog
				if err := logRows.Scan(&l.ID, &l.Action, &l.IP, &l.Details, &l.CreatedAt); err == nil {
					actionLogs = append(actionLogs, l)
				}
			}
		}

	}

	// Total Platform Earnings Calculation
	var totalEarnings float64
	if r.LedgerDB != nil && ar.EarningsAccountID != nil {
		var netEarnings int64
		err := r.LedgerDB.QueryRow(ctx, `
			SELECT balance_minor FROM account_balances WHERE account_id = $1
		`, *ar.EarningsAccountID).Scan(&netEarnings)
		if err == nil {
			totalEarnings = float64(netEarnings) / 100.0
		}
	} else if r.LedgerDB != nil {
		// Fallback for agents without an earnings account yet
		totalEarnings = agent.WalletBalance * 0.05
		// Subtract payouts manually for the fallback logic
		var payoutSum int64
		err = r.AgentDB.QueryRow(ctx, `
			SELECT COALESCE(SUM(amount_minor), 0) FROM settlements WHERE agent_id = $1
		`, ar.ID).Scan(&payoutSum)
		if err == nil {
			totalEarnings -= float64(payoutSum) / 100.0
			if totalEarnings < 0 {
				totalEarnings = 0
			}
		}
	}

	return &domain.AdminAgentDetail{
		Agent:          agent,
		Transactions:   transactions,
		OnboardedUsers: onboardedUsers,
		GroupsCreated:  groupsCreated,
		PayoutRequests: payoutRequests,
		ActionLogs:     actionLogs,
		TotalEarnings:  totalEarnings,
	}, nil
}

func (r *AgentManagementRepo) ApproveAgentKYC(ctx context.Context, id uuid.UUID) error {
	if r.AgentDB == nil {
		return fmt.Errorf("AgentDB not configured")
	}
	
	_, err := r.AgentDB.Exec(ctx, "UPDATE agents SET status = 'ACTIVE' WHERE id = $1", id)
	return err
}

func (r *AgentManagementRepo) UpdateAgentStatus(ctx context.Context, id uuid.UUID, status string) error {
	if r.AgentDB == nil {
		return fmt.Errorf("AgentDB not configured")
	}
	
	_, err := r.AgentDB.Exec(ctx, "UPDATE agents SET status = $1 WHERE id = $2", status, id)
	return err
}

func (r *AgentManagementRepo) ProcessAgentPayout(ctx context.Context, agentID, payoutID, adminID uuid.UUID) (int64, error) {
	var amountMinor int64
	var confirmedAt *time.Time

	tx, err := r.AgentDB.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)

	err = tx.QueryRow(ctx, "SELECT amount_minor, confirmed_at FROM settlements WHERE id = $1 AND agent_id = $2 FOR UPDATE", payoutID, agentID).Scan(&amountMinor, &confirmedAt)
	if err != nil {
		if err == pgx.ErrNoRows {
			return 0, fmt.Errorf("payout request not found")
		}
		return 0, err
	}

	if confirmedAt != nil {
		return 0, fmt.Errorf("payout request already processed")
	}

	_, err = tx.Exec(ctx, "UPDATE settlements SET confirmed_at = NOW(), authorised_by = $1 WHERE id = $2", adminID, payoutID)
	if err != nil {
		return 0, err
	}

	if err := tx.Commit(ctx); err != nil {
		return 0, err
	}

	if r.LedgerDB != nil {
		ledgerTx, err := r.LedgerDB.Begin(ctx)
		if err == nil {
			defer ledgerTx.Rollback(ctx)
			
			txnID, _ := uuid.NewV4()
			_, err = ledgerTx.Exec(ctx, `
				INSERT INTO transactions (id, type, idempotency_key, initiated_by, channel, created_at)
				VALUES ($1, $2, $3, $4, $5, NOW())
			`, txnID, "AGENT_PAYOUT", payoutID.String(), adminID, "WEB")
			if err != nil {
				return 0, err
			}
			
			_, err = ledgerTx.Exec(ctx, `
				INSERT INTO ledger_entries (transaction_id, account_id, direction, amount_minor, created_at)
				VALUES ($1, $2, 'D', $3, NOW())
			`, txnID, "00000000-0000-7000-8000-900000000002", amountMinor)
			if err != nil {
				return 0, err
			}
				
			_, err = ledgerTx.Exec(ctx, `
				INSERT INTO ledger_entries (transaction_id, account_id, direction, amount_minor, created_at)
				VALUES ($1, $2, 'C', $3, NOW())
			`, txnID, "00000000-0000-7000-8000-900000000001", amountMinor)
			if err != nil {
				return 0, err
			}
			
			_, err = ledgerTx.Exec(ctx, `UPDATE account_balances SET balance_minor = balance_minor - $1 WHERE account_id = $2`, amountMinor, "00000000-0000-7000-8000-900000000002")
			if err != nil {
				return 0, err
			}

			_, err = ledgerTx.Exec(ctx, `UPDATE account_balances SET balance_minor = balance_minor + $1 WHERE account_id = $2`, amountMinor, "00000000-0000-7000-8000-900000000001")
			if err != nil {
				return 0, err
			}
			
			if err := ledgerTx.Commit(ctx); err != nil {
				return 0, err
			}
		}
	}

	return amountMinor, nil
}

func (r *AgentManagementRepo) GetPendingSettlements(ctx context.Context) ([]map[string]any, error) {
	if r.IdentityDB == nil {
		return nil, nil
	}
	
	// Fetch from AgentDB first since settlements are there
	query := `
		SELECT s.id, s.agent_id, a.user_id, s.amount_minor, s.created_at
		FROM settlements s
		JOIN agents a ON s.agent_id = a.id
		WHERE s.confirmed_at IS NULL
		ORDER BY s.created_at DESC
		LIMIT 100
	`
	
	rows, err := r.AgentDB.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var settlements []map[string]any
	for rows.Next() {
		var id, agentID, userID uuid.UUID
		var amount int64
		var createdAt time.Time
		
		if err := rows.Scan(&id, &agentID, &userID, &amount, &createdAt); err != nil {
			return nil, err
		}
		
		var name string = "Unknown Agent"
		if r.IdentityDB != nil {
			var nameEnc []byte
			_ = r.IdentityDB.QueryRow(ctx, "SELECT full_name_enc FROM users WHERE id = $1", userID).Scan(&nameEnc)
			if len(nameEnc) > 0 {
				name = string(nameEnc)
			}
		}
		
		settlements = append(settlements, map[string]any{
			"id":           id.String(),
			"agent_id":     agentID.String(),
			"agent_name":   name,
			"amount_minor": amount,
			"type":         "WITHDRAWAL", // Settlements are cash outs for agents
			"status":       "PENDING_TREASURY",
			"created_at":   createdAt.Format(time.RFC3339),
		})
	}
	return settlements, nil
}
