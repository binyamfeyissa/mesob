package postgres

import (
	"context"
	"fmt"
	"time"

	"github.com/gofrs/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/admin/internal/app"
	"github.com/mesob-wallet/admin/internal/domain"
)

type GroupManagementRepo struct {
	IqubDB     *pgxpool.Pool
	IddirDB    *pgxpool.Pool
	IdentityDB *pgxpool.Pool
}

var _ app.GroupManagementRepository = (*GroupManagementRepo)(nil)

func (r *GroupManagementRepo) fetchPhones(ctx context.Context, userIDs []uuid.UUID) map[uuid.UUID]string {
	phoneMap := make(map[uuid.UUID]string)
	if r.IdentityDB == nil || len(userIDs) == 0 {
		return phoneMap
	}

	rows, err := r.IdentityDB.Query(ctx, `SELECT id, msisdn FROM users WHERE id = ANY($1)`, userIDs)
	if err != nil {
		return phoneMap
	}
	defer rows.Close()

	for rows.Next() {
		var uid uuid.UUID
		var phone string
		if err := rows.Scan(&uid, &phone); err == nil {
			phoneMap[uid] = phone
		}
	}
	return phoneMap
}

func (r *GroupManagementRepo) ListIqubGroups(ctx context.Context, limit, offset int, search, status string) ([]domain.AdminIqubGroup, int, error) {
	if r.IqubDB == nil {
		return nil, 0, fmt.Errorf("IqubDB is not configured")
	}

	whereClause := "deleted_at IS NULL"
	args := []interface{}{}
	argIdx := 1

	if search != "" {
		// Since search can be an ID or a partial name
		whereClause += fmt.Sprintf(" AND (name ILIKE $%d OR id::text ILIKE $%d)", argIdx, argIdx)
		args = append(args, "%"+search+"%")
		argIdx++
	}
	if status != "" && status != "ALL" {
		whereClause += fmt.Sprintf(" AND status = $%d", argIdx)
		args = append(args, status)
		argIdx++
	}

	var count int
	countQuery := fmt.Sprintf("SELECT COUNT(*) FROM iqub_groups WHERE %s", whereClause)
	err := r.IqubDB.QueryRow(ctx, countQuery, args...).Scan(&count)
	if err != nil {
		return nil, 0, err
	}

	query := fmt.Sprintf(`
		SELECT id, name, cycle_minor, frequency, member_limit, 
			(SELECT COUNT(*) FROM iqub_memberships WHERE group_id = iqub_groups.id), 
			leader_id, status, created_at 
		FROM iqub_groups 
		WHERE %s
		ORDER BY created_at DESC 
		LIMIT $%d OFFSET $%d`, whereClause, argIdx, argIdx+1)
	
	args = append(args, limit, offset)

	rows, err := r.IqubDB.Query(ctx, query, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	groups := make([]domain.AdminIqubGroup, 0)
	for rows.Next() {
		var g domain.AdminIqubGroup
		if err := rows.Scan(&g.ID, &g.Name, &g.CycleMinor, &g.Frequency, &g.MemberLimit, &g.MemberCount, &g.LeaderID, &g.Status, &g.CreatedAt); err != nil {
			return nil, 0, err
		}
		groups = append(groups, g)
	}

	return groups, count, nil
}

func (r *GroupManagementRepo) GetIqubGroupDetail(ctx context.Context, id uuid.UUID) (*domain.AdminIqubGroupDetail, error) {
	if r.IqubDB == nil {
		return nil, fmt.Errorf("IqubDB is not configured")
	}

	row := r.IqubDB.QueryRow(ctx, `
		SELECT id, name, cycle_minor, frequency, member_limit, 
			(SELECT COUNT(*) FROM iqub_memberships WHERE group_id = $1), 
			leader_id, status, created_at 
		FROM iqub_groups 
		WHERE id = $1 AND deleted_at IS NULL`, id)

	var detail domain.AdminIqubGroupDetail
	err := row.Scan(&detail.Group.ID, &detail.Group.Name, &detail.Group.CycleMinor, &detail.Group.Frequency, &detail.Group.MemberLimit, &detail.Group.MemberCount, &detail.Group.LeaderID, &detail.Group.Status, &detail.Group.CreatedAt)
	if err != nil {
		return nil, err
	}

	var userIDs []uuid.UUID
	if detail.Group.LeaderID != uuid.Nil {
		userIDs = append(userIDs, detail.Group.LeaderID)
	}

	// Fetch members
	mRows, err := r.IqubDB.Query(ctx, `
		SELECT user_id, joined_at, cycle_state, COALESCE(payout_order, 0) 
		FROM iqub_memberships 
		WHERE group_id = $1`, id)
	if err == nil {
		defer mRows.Close()
		for mRows.Next() {
			var m domain.IqubMember
			if err := mRows.Scan(&m.UserID, &m.JoinedAt, &m.CycleState, &m.PayoutOrder); err == nil {
				detail.Members = append(detail.Members, m)
				userIDs = append(userIDs, m.UserID)
			}
		}
	}

	// Fetch cycles and analytics
	var expectedMinor, actualMinor int64
	var totalClosed, totalOnTime int
	cRows, err := r.IqubDB.Query(ctx, `
		SELECT id, number, status, due_date, recipient_id, actual_payout_minor, closed_at 
		FROM iqub_cycles 
		WHERE group_id = $1 ORDER BY number DESC`, id)
	if err == nil {
		defer cRows.Close()
		for cRows.Next() {
			var c domain.IqubCycle
			var actMinor *int64
			var closedAt *time.Time
			if err := cRows.Scan(&c.ID, &c.Number, &c.Status, &c.DueDate, &c.RecipientID, &actMinor, &closedAt); err == nil {
				detail.Cycles = append(detail.Cycles, c)
				if c.RecipientID != nil && *c.RecipientID != uuid.Nil {
					userIDs = append(userIDs, *c.RecipientID)
				}
				if c.Status == "COMPLETED" || c.Status == "CLOSED" {
					expectedMinor += detail.Group.CycleMinor
					if actMinor != nil {
						actualMinor += *actMinor
					}
					totalClosed++
					if closedAt != nil && !closedAt.After(c.DueDate) {
						totalOnTime++
					}
				}
			}
		}
	}

	// Calculate Collection Rate
	if expectedMinor > 0 {
		detail.Analytics.CollectionRate = (float64(actualMinor) / float64(expectedMinor)) * 100
	} else {
		detail.Analytics.CollectionRate = 100.0 // default if no closed cycles
	}

	// Calculate Payout On-Time
	if totalClosed > 0 {
		detail.Analytics.PayoutOnTime = (float64(totalOnTime) / float64(totalClosed)) * 100
	} else {
		detail.Analytics.PayoutOnTime = 100.0
	}

	// Calculate Default Risk (based on members in arrears)
	totalMembers := len(detail.Members)
	var arrearsCount int
	for _, m := range detail.Members {
		if m.CycleState == "ARREARS" || m.CycleState == "DEFAULT" {
			arrearsCount++
		}
	}
	if totalMembers > 0 {
		detail.Analytics.DefaultRisk = (float64(arrearsCount) / float64(totalMembers)) * 100
	} else {
		detail.Analytics.DefaultRisk = 0.0
	}

	// Lookup phone numbers
	phones := r.fetchPhones(ctx, userIDs)
	detail.Group.LeaderPhone = phones[detail.Group.LeaderID]
	for i := range detail.Members {
		detail.Members[i].Phone = phones[detail.Members[i].UserID]
	}
	for i := range detail.Cycles {
		if detail.Cycles[i].RecipientID != nil {
			detail.Cycles[i].RecipientPhone = phones[*detail.Cycles[i].RecipientID]
		}
	}

	return &detail, nil
}

func (r *GroupManagementRepo) ListIddirGroups(ctx context.Context, limit, offset int, search, status string) ([]domain.AdminIddirGroup, int, error) {
	if r.IddirDB == nil {
		return nil, 0, fmt.Errorf("IddirDB is not configured")
	}

	whereClause := "deleted_at IS NULL"
	args := []interface{}{}
	argIdx := 1

	if search != "" {
		// Since search can be an ID or a partial name
		whereClause += fmt.Sprintf(" AND (name ILIKE $%d OR id::text = $%d)", argIdx, argIdx)
		args = append(args, "%"+search+"%")
		argIdx++
	}
	if status != "" && status != "ALL" {
		whereClause += fmt.Sprintf(" AND status = $%d", argIdx)
		args = append(args, status)
		argIdx++
	}

	var count int
	countQuery := fmt.Sprintf("SELECT COUNT(*) FROM iddir_groups WHERE %s", whereClause)
	err := r.IddirDB.QueryRow(ctx, countQuery, args...).Scan(&count)
	if err != nil {
		return nil, 0, err
	}

	query := fmt.Sprintf(`
		SELECT id, name, premium_minor, frequency, 
			(SELECT COUNT(*) FROM iddir_memberships WHERE group_id = iddir_groups.id), 
			leader_id, status, created_at 
		FROM iddir_groups 
		WHERE %s
		ORDER BY created_at DESC 
		LIMIT $%d OFFSET $%d`, whereClause, argIdx, argIdx+1)
		
	args = append(args, limit, offset)

	rows, err := r.IddirDB.Query(ctx, query, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	groups := make([]domain.AdminIddirGroup, 0)
	for rows.Next() {
		var g domain.AdminIddirGroup
		if err := rows.Scan(&g.ID, &g.Name, &g.PremiumMinor, &g.Frequency, &g.MemberCount, &g.LeaderID, &g.Status, &g.CreatedAt); err != nil {
			return nil, 0, err
		}
		groups = append(groups, g)
	}

	return groups, count, nil
}

func (r *GroupManagementRepo) GetIddirGroupDetail(ctx context.Context, id uuid.UUID) (*domain.AdminIddirGroupDetail, error) {
	if r.IddirDB == nil {
		return nil, fmt.Errorf("IddirDB is not configured")
	}

	row := r.IddirDB.QueryRow(ctx, `
		SELECT id, name, premium_minor, frequency, 
			(SELECT COUNT(*) FROM iddir_memberships WHERE group_id = $1), 
			leader_id, status, created_at 
		FROM iddir_groups 
		WHERE id = $1 AND deleted_at IS NULL`, id)

	var detail domain.AdminIddirGroupDetail
	err := row.Scan(&detail.Group.ID, &detail.Group.Name, &detail.Group.PremiumMinor, &detail.Group.Frequency, &detail.Group.MemberCount, &detail.Group.LeaderID, &detail.Group.Status, &detail.Group.CreatedAt)
	if err != nil {
		return nil, err
	}

	var userIDs []uuid.UUID
	if detail.Group.LeaderID != uuid.Nil {
		userIDs = append(userIDs, detail.Group.LeaderID)
	}

	// Fetch members
	mRows, err := r.IddirDB.Query(ctx, `
		SELECT user_id, joined_at, status 
		FROM iddir_memberships 
		WHERE group_id = $1`, id)
	if err == nil {
		defer mRows.Close()
		for mRows.Next() {
			var m domain.IddirMember
			if err := mRows.Scan(&m.UserID, &m.JoinedAt, &m.Status); err == nil {
				detail.Members = append(detail.Members, m)
				userIDs = append(userIDs, m.UserID)
			}
		}
	}

	// Fetch claims
	cRows, err := r.IddirDB.Query(ctx, `
		SELECT id, claimant_id, amount_minor, status, COALESCE(reason, ''), created_at 
		FROM iddir_claims 
		WHERE group_id = $1 ORDER BY created_at DESC`, id)
	if err == nil {
		defer cRows.Close()
		for cRows.Next() {
			var c domain.IddirClaim
			if err := cRows.Scan(&c.ID, &c.ClaimantID, &c.AmountMinor, &c.Status, &c.Reason, &c.CreatedAt); err == nil {
				detail.Claims = append(detail.Claims, c)
				if c.ClaimantID != uuid.Nil {
					userIDs = append(userIDs, c.ClaimantID)
				}
			}
		}
	}

	// Calculate Analytics for Iddir
	totalMembers := len(detail.Members)
	var activeMembers int
	for _, m := range detail.Members {
		if m.Status == "ACTIVE" {
			activeMembers++
		}
	}

	if totalMembers > 0 {
		detail.Analytics.CollectionRate = (float64(activeMembers) / float64(totalMembers)) * 100
		detail.Analytics.DefaultRisk = (float64(totalMembers-activeMembers) / float64(totalMembers)) * 100
	} else {
		detail.Analytics.CollectionRate = 100.0
		detail.Analytics.DefaultRisk = 0.0
	}

	// claims payout on time
	var settledClaims, totalClaims int
	for _, c := range detail.Claims {
		if c.Status != "REJECTED" {
			totalClaims++
			if c.Status == "SETTLED" {
				settledClaims++
			}
		}
	}
	if totalClaims > 0 {
		detail.Analytics.PayoutOnTime = (float64(settledClaims) / float64(totalClaims)) * 100
	} else {
		detail.Analytics.PayoutOnTime = 100.0
	}

	// Lookup phone numbers
	phones := r.fetchPhones(ctx, userIDs)
	detail.Group.LeaderPhone = phones[detail.Group.LeaderID]
	for i := range detail.Members {
		detail.Members[i].Phone = phones[detail.Members[i].UserID]
	}
	for i := range detail.Claims {
		detail.Claims[i].ClaimantPhone = phones[detail.Claims[i].ClaimantID]
	}

	return &detail, nil
}

func (r *GroupManagementRepo) UpdateIqubGroupStatus(ctx context.Context, id uuid.UUID, status string) error {
	if r.IqubDB == nil {
		return fmt.Errorf("IqubDB is not configured")
	}

	res, err := r.IqubDB.Exec(ctx, `UPDATE iqub_groups SET status = $1, updated_at = NOW() WHERE id = $2`, status, id)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return fmt.Errorf("no rows in result set")
	}
	return nil
}

func (r *GroupManagementRepo) UpdateIddirGroupStatus(ctx context.Context, id uuid.UUID, status string) error {
	if r.IddirDB == nil {
		return fmt.Errorf("IddirDB is not configured")
	}

	res, err := r.IddirDB.Exec(ctx, `UPDATE iddir_groups SET status = $1, updated_at = NOW() WHERE id = $2`, status, id)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return fmt.Errorf("no rows in result set")
	}
	return nil
}

func (r *GroupManagementRepo) UpdateIqubCycleStatus(ctx context.Context, id uuid.UUID, status string) error {
	if r.IqubDB == nil {
		return fmt.Errorf("IqubDB is not configured")
	}

	res, err := r.IqubDB.Exec(ctx, `UPDATE iqub_cycles SET status = $1, updated_at = NOW() WHERE id = $2`, status, id)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return fmt.Errorf("no rows in result set")
	}
	return nil
}

func (r *GroupManagementRepo) UpdateIddirClaimStatus(ctx context.Context, id uuid.UUID, status string) error {
	if r.IddirDB == nil {
		return fmt.Errorf("IddirDB is not configured")
	}

	res, err := r.IddirDB.Exec(ctx, `UPDATE iddir_claims SET status = $1, updated_at = NOW() WHERE id = $2`, status, id)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return fmt.Errorf("no rows in result set")
	}
	return nil
}

func (r *GroupManagementRepo) RemoveIqubGroupMember(ctx context.Context, groupID, userID uuid.UUID) error {
	if r.IqubDB == nil {
		return fmt.Errorf("IqubDB is not configured")
	}

	res, err := r.IqubDB.Exec(ctx, `DELETE FROM iqub_memberships WHERE group_id = $1 AND user_id = $2`, groupID, userID)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return fmt.Errorf("membership not found")
	}
	return nil
}

func (r *GroupManagementRepo) ReassignIqubGroupLeader(ctx context.Context, groupID, newLeaderID uuid.UUID) error {
	if r.IqubDB == nil {
		return fmt.Errorf("IqubDB is not configured")
	}

	res, err := r.IqubDB.Exec(ctx, `UPDATE iqub_groups SET leader_id = $1, updated_at = NOW() WHERE id = $2`, newLeaderID, groupID)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return fmt.Errorf("group not found")
	}
	return nil
}

func (r *GroupManagementRepo) RemoveIddirGroupMember(ctx context.Context, groupID, userID uuid.UUID) error {
	if r.IddirDB == nil {
		return fmt.Errorf("IddirDB is not configured")
	}

	res, err := r.IddirDB.Exec(ctx, `DELETE FROM iddir_memberships WHERE group_id = $1 AND user_id = $2`, groupID, userID)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return fmt.Errorf("membership not found")
	}
	return nil
}

func (r *GroupManagementRepo) ReassignIddirGroupLeader(ctx context.Context, groupID, newLeaderID uuid.UUID) error {
	if r.IddirDB == nil {
		return fmt.Errorf("IddirDB is not configured")
	}

	res, err := r.IddirDB.Exec(ctx, `UPDATE iddir_groups SET leader_id = $1, updated_at = NOW() WHERE id = $2`, newLeaderID, groupID)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return fmt.Errorf("group not found")
	}
	return nil
}
