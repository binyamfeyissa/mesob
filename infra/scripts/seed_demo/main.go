// seed_demo populates all Mesob Wallet databases with a complete, idempotent test account matrix.
//
// Usage:
//   go run ./infra/scripts/seed_demo
//
// Environment variables (optional, defaults match docker-compose exposed port 5433):
//   MESOB_IDENTITY_DB_URL
//   MESOB_LEDGER_DB_URL
//   MESOB_AGENT_DB_URL
//   MESOB_BRANCH_DB_URL
//   MESOB_LOANS_DB_URL
//   MESOB_IQUB_DB_URL
//   MESOB_IDDIR_DB_URL

package main

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"fmt"
	"log"
	"os"
	"time"

	_ "github.com/lib/pq"
	"golang.org/x/crypto/argon2"
)

const (
	argonTime    = 3
	argonMemory  = 64 * 1024
	argonThreads = 4
	argonKeyLen  = 32
	saltLen      = 16
)

type demoUser struct {
	id             string
	msisdn         string
	pin            string
	role           string
	kycTier        int
	regionID       string
	lang           string
	status         string
	walletAccount  string
	initialBalance int64 // in minor units
}

var users = []demoUser{
	// Legacy compatibility accounts
	{id: "01000000-0000-7000-8000-000000000001", msisdn: "+251911000001", pin: "111111", role: "SUPER_ADMIN", kycTier: 2, regionID: "00000000-0000-7000-8000-000000000001", lang: "en", status: "ACTIVE", walletAccount: "", initialBalance: 0},
	{id: "01000000-0000-7000-8000-000000000002", msisdn: "+251911000002", pin: "111111", role: "ADMIN", kycTier: 2, regionID: "00000000-0000-7000-8000-000000000001", lang: "en", status: "ACTIVE", walletAccount: "", initialBalance: 0},
	{id: "01000000-0000-7000-8000-000000000003", msisdn: "+251911000003", pin: "111111", role: "BRANCH_MANAGER", kycTier: 1, regionID: "00000000-0000-7000-8000-000000000001", lang: "am", status: "ACTIVE", walletAccount: "", initialBalance: 0},
	{id: "01000000-0000-7000-8000-000000000004", msisdn: "+251911000004", pin: "111111", role: "AGENT", kycTier: 1, regionID: "00000000-0000-7000-8000-000000000002", lang: "am", status: "ACTIVE", walletAccount: "", initialBalance: 0},
	{id: "01000000-0000-7000-8000-000000000005", msisdn: "+251911000005", pin: "111111", role: "USER", kycTier: 2, regionID: "00000000-0000-7000-8000-000000000001", lang: "am", status: "ACTIVE", walletAccount: "00000000-0000-7000-8000-200000000005", initialBalance: 10000000},
	{id: "01000000-0000-7000-8000-000000000006", msisdn: "+251911000006", pin: "111111", role: "USER", kycTier: 0, regionID: "00000000-0000-7000-8000-000000000003", lang: "am", status: "ACTIVE", walletAccount: "00000000-0000-7000-8000-200000000006", initialBalance: 5000000},

	// Test Matrix Accounts
	{id: "01000000-0000-7000-8000-000000000010", msisdn: "+251911900010", pin: "111111", role: "AGENT", kycTier: 2, regionID: "00000000-0000-7000-8000-000000000001", lang: "am", status: "ACTIVE", walletAccount: "", initialBalance: 0},
	{id: "01000000-0000-7000-8000-000000000011", msisdn: "+251911900011", pin: "111111", role: "AGENT", kycTier: 1, regionID: "00000000-0000-7000-8000-000000000002", lang: "am", status: "ACTIVE", walletAccount: "", initialBalance: 0},
	{id: "01000000-0000-7000-8000-000000000012", msisdn: "+251911900012", pin: "111111", role: "AGENT", kycTier: 1, regionID: "00000000-0000-7000-8000-000000000003", lang: "am", status: "ACTIVE", walletAccount: "", initialBalance: 0},
	{id: "01000000-0000-7000-8000-000000000013", msisdn: "+251911900013", pin: "111111", role: "AGENT", kycTier: 0, regionID: "00000000-0000-7000-8000-000000000004", lang: "am", status: "PENDING", walletAccount: "", initialBalance: 0},

	{id: "01000000-0000-7000-8000-000000000020", msisdn: "+251911900020", pin: "111111", role: "USER", kycTier: 2, regionID: "00000000-0000-7000-8000-000000000001", lang: "en", status: "ACTIVE", walletAccount: "00000000-0000-7000-8000-200000000020", initialBalance: 5000000000},
	{id: "01000000-0000-7000-8000-000000000021", msisdn: "+251911900021", pin: "111111", role: "USER", kycTier: 0, regionID: "00000000-0000-7000-8000-000000000002", lang: "am", status: "ACTIVE", walletAccount: "00000000-0000-7000-8000-200000000021", initialBalance: 0},
	{id: "01000000-0000-7000-8000-000000000022", msisdn: "+251911900022", pin: "111111", role: "USER", kycTier: 2, regionID: "00000000-0000-7000-8000-000000000001", lang: "am", status: "ACTIVE", walletAccount: "00000000-0000-7000-8000-200000000022", initialBalance: 250000000},
	{id: "01000000-0000-7000-8000-000000000023", msisdn: "+251911900023", pin: "111111", role: "USER", kycTier: 2, regionID: "00000000-0000-7000-8000-000000000001", lang: "am", status: "ACTIVE", walletAccount: "00000000-0000-7000-8000-200000000023", initialBalance: 1500000000},
	{id: "01000000-0000-7000-8000-000000000024", msisdn: "+251911900024", pin: "111111", role: "USER", kycTier: 1, regionID: "00000000-0000-7000-8000-000000000003", lang: "am", status: "ACTIVE", walletAccount: "00000000-0000-7000-8000-200000000024", initialBalance: 5000000},
	{id: "01000000-0000-7000-8000-000000000025", msisdn: "+251911900025", pin: "111111", role: "USER", kycTier: 2, regionID: "00000000-0000-7000-8000-000000000001", lang: "am", status: "ACTIVE", walletAccount: "00000000-0000-7000-8000-200000000025", initialBalance: 800000000},
	{id: "01000000-0000-7000-8000-000000000026", msisdn: "+251911900026", pin: "111111", role: "USER", kycTier: 1, regionID: "00000000-0000-7000-8000-000000000001", lang: "am", status: "ACTIVE", walletAccount: "00000000-0000-7000-8000-200000000026", initialBalance: 120000000},
	{id: "01000000-0000-7000-8000-000000000027", msisdn: "+251911900027", pin: "111111", role: "USER", kycTier: 0, regionID: "00000000-0000-7000-8000-000000000002", lang: "am", status: "PENDING", walletAccount: "00000000-0000-7000-8000-200000000027", initialBalance: 10000000},
}

type demoAgent struct {
	agentID        string
	userID         string
	floatAccountID    string
	earningsAccountID string
	floatLimit        int64
	regionID          string
	status            string
	floatBalance      int64
}

var agents = []demoAgent{
	{agentID: "00000000-0000-7000-8000-300000000001", userID: "01000000-0000-7000-8000-000000000004", floatAccountID: "00000000-0000-7000-8000-100000000001", earningsAccountID: "00000000-0000-7000-8000-200000000001", floatLimit: 100000000, regionID: "00000000-0000-7000-8000-000000000002", status: "ACTIVE", floatBalance: 50000000},
	{agentID: "00000000-0000-7000-8000-300000000010", userID: "01000000-0000-7000-8000-000000000010", floatAccountID: "00000000-0000-7000-8000-100000000010", earningsAccountID: "00000000-0000-7000-8000-200000000010", floatLimit: 50000000000, regionID: "00000000-0000-7000-8000-000000000001", status: "ACTIVE", floatBalance: 10000000000},
	{agentID: "00000000-0000-7000-8000-300000000011", userID: "01000000-0000-7000-8000-000000000011", floatAccountID: "00000000-0000-7000-8000-100000000011", earningsAccountID: "00000000-0000-7000-8000-200000000011", floatLimit: 1000000000, regionID: "00000000-0000-7000-8000-000000000002", status: "ACTIVE", floatBalance: 5000000},
	{agentID: "00000000-0000-7000-8000-300000000012", userID: "01000000-0000-7000-8000-000000000012", floatAccountID: "00000000-0000-7000-8000-100000000012", earningsAccountID: "00000000-0000-7000-8000-200000000012", floatLimit: 10000000000, regionID: "00000000-0000-7000-8000-000000000003", status: "ACTIVE", floatBalance: 9500000000},
	{agentID: "00000000-0000-7000-8000-300000000013", userID: "01000000-0000-7000-8000-000000000013", floatAccountID: "00000000-0000-7000-8000-100000000013", earningsAccountID: "00000000-0000-7000-8000-200000000013", floatLimit: 500000000, regionID: "00000000-0000-7000-8000-000000000004", status: "PENDING", floatBalance: 0},
}

func hashPIN(pin string) ([]byte, error) {
	salt := make([]byte, saltLen)
	if _, err := rand.Read(salt); err != nil {
		return nil, err
	}
	hash := argon2.IDKey([]byte(pin), salt, argonTime, argonMemory, argonThreads, argonKeyLen)
	return []byte(hex.EncodeToString(salt) + ":" + hex.EncodeToString(hash)), nil
}

func getenv(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func openDB(dsn string) (*sql.DB, error) {
	db, err := sql.Open("postgres", dsn)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := db.PingContext(ctx); err != nil {
		db.Close()
		return nil, err
	}
	return db, nil
}

func main() {
	ctx := context.Background()
	defaultBase := getenv("MESOB_IDENTITY_DB_URL", "postgres://mesob:mesob@localhost:5433/mesob_identity?sslmode=disable")

	log.Println("Starting Mesob E2E Test Matrix Database Seeder...")

	// 1. Seed mesob_identity
	identityDB, err := openDB(defaultBase)
	if err != nil {
		log.Fatalf("connect mesob_identity: %v", err)
	}
	defer identityDB.Close()

	// Ensure regions exist
	regions := []struct{ id, name, code string }{
		{"00000000-0000-7000-8000-000000000001", "Addis Ababa", "AA"},
		{"00000000-0000-7000-8000-000000000002", "Oromia", "OR"},
		{"00000000-0000-7000-8000-000000000003", "Amhara", "AM"},
		{"00000000-0000-7000-8000-000000000004", "Tigray", "TI"},
		{"00000000-0000-7000-8000-000000000005", "SNNPR", "SN"},
	}
	for _, r := range regions {
		_, _ = identityDB.ExecContext(ctx,
			`INSERT INTO regions (id, name, code) VALUES ($1,$2,$3) ON CONFLICT (code) DO NOTHING`,
			r.id, r.name, r.code,
		)
	}

	_, _ = identityDB.ExecContext(ctx, `ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(32) NOT NULL DEFAULT 'USER'`)
	_, _ = identityDB.ExecContext(ctx, `ALTER TABLE users ADD COLUMN IF NOT EXISTS wallet_account_id UUID`)

	for _, u := range users {
		var walletID sql.NullString
		if u.walletAccount != "" {
			walletID = sql.NullString{String: u.walletAccount, Valid: true}
		}

		_, err := identityDB.ExecContext(ctx, `
			INSERT INTO users (id, msisdn, kyc_tier, region_id, status, preferred_lang, role, wallet_account_id)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
			ON CONFLICT (id) DO UPDATE SET
				kyc_tier          = EXCLUDED.kyc_tier,
				status            = EXCLUDED.status,
				preferred_lang    = EXCLUDED.preferred_lang,
				role              = EXCLUDED.role,
				wallet_account_id = EXCLUDED.wallet_account_id,
				updated_at        = NOW()
		`, u.id, u.msisdn, u.kycTier, u.regionID, u.status, u.lang, u.role, walletID)
		if err != nil {
			log.Fatalf("upsert user %s: %v", u.msisdn, err)
		}

		pinHash, _ := hashPIN(u.pin)
		_, err = identityDB.ExecContext(ctx, `
			INSERT INTO credentials (user_id, pin_hash, failed_count, updated_at)
			VALUES ($1, $2, 0, NOW())
			ON CONFLICT (user_id) DO UPDATE SET
				pin_hash   = EXCLUDED.pin_hash,
				updated_at = NOW()
		`, u.id, pinHash)
		if err != nil {
			log.Fatalf("upsert credential %s: %v", u.msisdn, err)
		}

		fmt.Printf("✓ identity.user: %-15s %-16s role=%-15s kyc_tier=%d\n", u.msisdn, u.id, u.role, u.kycTier)
	}

	// 2. Seed mesob_ledger
	ledgerDSN := getenv("MESOB_LEDGER_DB_URL", "postgres://mesob:mesob@localhost:5433/mesob_ledger?sslmode=disable")
	ledgerDB, err := openDB(ledgerDSN)
	if err == nil {
		defer ledgerDB.Close()
		// Seed agent float accounts
		for _, a := range agents {
			_, _ = ledgerDB.ExecContext(ctx, `
				INSERT INTO accounts (id, owner_type, owner_id, type, currency, status, allow_negative)
				VALUES ($1, 'AGENT', $2, 'FLOAT', 'ETB', $3, false)
				ON CONFLICT (id) DO NOTHING
			`, a.floatAccountID, a.userID, a.status)

			_, _ = ledgerDB.ExecContext(ctx, `
				INSERT INTO account_balances (account_id, balance_minor)
				VALUES ($1, $2)
				ON CONFLICT (account_id) DO UPDATE SET balance_minor = EXCLUDED.balance_minor
			`, a.floatAccountID, a.floatBalance)

			_, _ = ledgerDB.ExecContext(ctx, `
				INSERT INTO accounts (id, owner_type, owner_id, type, currency, status, allow_negative)
				VALUES ($1, 'AGENT', $2, 'WALLET', 'ETB', $3, false)
				ON CONFLICT (id) DO NOTHING
			`, a.earningsAccountID, a.userID, a.status)

			_, _ = ledgerDB.ExecContext(ctx, `
				INSERT INTO account_balances (account_id, balance_minor)
				VALUES ($1, $2)
				ON CONFLICT (account_id) DO UPDATE SET balance_minor = EXCLUDED.balance_minor
			`, a.earningsAccountID, 0)
		}
		// Seed user wallet accounts
		for _, u := range users {
			if u.walletAccount != "" {
				_, _ = ledgerDB.ExecContext(ctx, `
					INSERT INTO accounts (id, owner_type, owner_id, type, currency, status, allow_negative)
					VALUES ($1, 'USER', $2, 'WALLET', 'ETB', $3, false)
					ON CONFLICT (id) DO NOTHING
				`, u.walletAccount, u.id, u.status)

				_, _ = ledgerDB.ExecContext(ctx, `
					INSERT INTO account_balances (account_id, balance_minor)
					VALUES ($1, $2)
					ON CONFLICT (account_id) DO UPDATE SET balance_minor = EXCLUDED.balance_minor
				`, u.walletAccount, u.initialBalance)
			}
		}
		fmt.Println("✓ ledger: seeded agent float & user wallet accounts")
	}

	// 3. Seed mesob_agent
	agentDSN := getenv("MESOB_AGENT_DB_URL", "postgres://mesob:mesob@localhost:5433/mesob_agent?sslmode=disable")
	agentDB, err := openDB(agentDSN)
	if err == nil {
		defer agentDB.Close()
		for _, a := range agents {
			_, _ = agentDB.ExecContext(ctx, `
				INSERT INTO agents (id, user_id, float_account_id, earnings_account_id, float_limit_minor, region_id, status)
				VALUES ($1, $2, $3, $4, $5, $6, $7)
				ON CONFLICT (user_id) DO UPDATE SET
					float_limit_minor   = EXCLUDED.float_limit_minor,
					earnings_account_id = EXCLUDED.earnings_account_id,
					status              = EXCLUDED.status
			`, a.agentID, a.userID, a.floatAccountID, a.earningsAccountID, a.floatLimit, a.regionID, a.status)
		}
		fmt.Println("✓ agent: seeded agents table")
	}

	// 4. Seed mesob_branch
	branchDSN := getenv("MESOB_BRANCH_DB_URL", "postgres://mesob:mesob@localhost:5433/mesob_branch?sslmode=disable")
	branchDB, err := openDB(branchDSN)
	if err == nil {
		defer branchDB.Close()
		_, _ = branchDB.ExecContext(ctx, `
			INSERT INTO branches (id, name, region_id, officer_id) VALUES
				('00000000-0000-7000-8000-800000000001', 'Addis Ababa Central Branch', '00000000-0000-7000-8000-000000000001', '01000000-0000-7000-8000-000000000003'),
				('00000000-0000-7000-8000-800000000002', 'Oromia Regional Branch',     '00000000-0000-7000-8000-000000000002', '01000000-0000-7000-8000-000000000004')
			ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name
		`)
		_, _ = branchDB.ExecContext(ctx, `
			INSERT INTO approvals (id, agent_id, branch_id, float_ceiling_minor, approved_by) VALUES
				('00000000-0000-7000-8000-810000000001', '00000000-0000-7000-8000-300000000010', '00000000-0000-7000-8000-800000000001', 50000000000, '01000000-0000-7000-8000-000000000003')
			ON CONFLICT (id) DO NOTHING
		`)
		fmt.Println("✓ branch: seeded branches & approvals")
	}

	// 5. Seed mesob_loans & mesob_scoring
	scoringDSN := getenv("MESOB_SCORING_DB_URL", "postgres://mesob:mesob@localhost:5433/mesob_scoring?sslmode=disable")
	scoringDB, errScoring := openDB(scoringDSN)

	loansDSN := getenv("MESOB_LOANS_DB_URL", "postgres://mesob:mesob@localhost:5433/mesob_loans?sslmode=disable")
	loansDB, err := openDB(loansDSN)
	if err == nil {
		defer loansDB.Close()
		scores := []struct {
			id, userID string
			score      int
			tier       string
			ceiling    int64
			shap       string
		}{
			{"00000000-0000-7000-8000-600000000020", "01000000-0000-7000-8000-000000000020", 820, "A", 5000000000, `[{"feature":"On-Time Repayments","contribution":0.45},{"feature":"Transaction Velocity","contribution":0.30},{"feature":"Account Tenure","contribution":0.15},{"feature":"Iqub Group Standing","contribution":0.10}]`},
			{"00000000-0000-7000-8000-600000000021", "01000000-0000-7000-8000-000000000021", 250, "E", 0,          `[{"feature":"Account History","contribution":-0.60},{"feature":"Low Activity","contribution":-0.40}]`},
			{"00000000-0000-7000-8000-600000000022", "01000000-0000-7000-8000-000000000022", 740, "B", 2500000000, `[{"feature":"Active Repayment","contribution":0.40},{"feature":"Wallet Balance","contribution":0.30},{"feature":"Iddir Membership","contribution":0.15}]`},
			{"00000000-0000-7000-8000-600000000023", "01000000-0000-7000-8000-000000000023", 810, "A", 5000000000, `[{"feature":"Settled Loan History","contribution":0.50},{"feature":"Transaction Velocity","contribution":0.25},{"feature":"High Wallet Balance","contribution":0.25}]`},
			{"00000000-0000-7000-8000-600000000024", "01000000-0000-7000-8000-000000000024", 350, "D", 200000000,  `[{"feature":"Past Default Record","contribution":-0.70},{"feature":"Low Balance","contribution":-0.20}]`},
		}
		for _, s := range scores {
			_, _ = loansDB.ExecContext(ctx, `
				INSERT INTO credit_scores (id, user_id, score, tier, ceiling_minor, model_ver, source, shap_json)
				VALUES ($1, $2, $3, $4, $5, 'v1.2.0', 'ML', $6)
				ON CONFLICT (id) DO UPDATE SET shap_json = EXCLUDED.shap_json
			`, s.id, s.userID, s.score, s.tier, s.ceiling, s.shap)

			if errScoring == nil {
				_, _ = scoringDB.ExecContext(ctx, `
					INSERT INTO credit_scores (id, user_id, score, tier, ceiling_minor, model_ver, source, shap_json)
					VALUES ($1, $2, $3, $4, $5, 'v1.2.0', 'ML', $6)
					ON CONFLICT (id) DO UPDATE SET shap_json = EXCLUDED.shap_json
				`, s.id, s.userID, s.score, s.tier, s.ceiling, s.shap)
			}
		}
		if errScoring == nil {
			scoringDB.Close()
		}

		_, _ = loansDB.ExecContext(ctx, `
			INSERT INTO loans (id, user_id, principal_minor, fee_minor, outstanding_minor, score_id, status, mode, due_date) VALUES
				('00000000-0000-7000-8000-610000000022', '01000000-0000-7000-8000-000000000022', 1000000000, 50000000, 650000000, '00000000-0000-7000-8000-600000000022', 'ACTIVE', 'INTERNAL', NOW() + INTERVAL '30 days'),
				('00000000-0000-7000-8000-610000000023', '01000000-0000-7000-8000-000000000023', 500000000,  25000000, 0,         '00000000-0000-7000-8000-610000000023', 'REPAID', 'INTERNAL', NOW() - INTERVAL '10 days'),
				('00000000-0000-7000-8000-610000000024', '01000000-0000-7000-8000-000000000024', 200000000,  10000000, 210000000, '00000000-0000-7000-8000-610000000024', 'DEFAULTED', 'INTERNAL', NOW() - INTERVAL '15 days')
			ON CONFLICT (id) DO NOTHING
		`)

		_, _ = loansDB.ExecContext(ctx, `
			INSERT INTO repayments (id, loan_id, amount_minor) VALUES
				('00000000-0000-7000-8000-620000000022', '00000000-0000-7000-8000-610000000022', 400000000),
				('00000000-0000-7000-8000-620000000023', '00000000-0000-7000-8000-610000000023', 525000000)
			ON CONFLICT (id) DO NOTHING
		`)
		fmt.Println("✓ loans & scoring: seeded credit scores, active loans & repayments")
	}

	// 6. Seed mesob_iqub
	iqubDSN := getenv("MESOB_IQUB_DB_URL", "postgres://mesob:mesob@localhost:5433/mesob_iqub?sslmode=disable")
	iqubDB, err := openDB(iqubDSN)
	if err == nil {
		defer iqubDB.Close()
		_, _ = iqubDB.ExecContext(ctx, `
			INSERT INTO iqub_groups (id, name, cycle_minor, frequency, member_limit, payout_order, status, leader_id, join_code) VALUES
				('00000000-0000-7000-8000-400000000001', 'Addis Merchants Iqub', 100000000, 'WEEKLY', 20, 'RANDOM', 'ACTIVE', '01000000-0000-7000-8000-000000000025', 'ADDIS123')
			ON CONFLICT (id) DO NOTHING
		`)
		_, _ = iqubDB.ExecContext(ctx, `
			INSERT INTO iqub_memberships (id, group_id, user_id, payout_order, cycle_state) VALUES
				('00000000-0000-7000-8000-410000000025', '00000000-0000-7000-8000-400000000001', '01000000-0000-7000-8000-000000000025', 1, 'ACTIVE'),
				('00000000-0000-7000-8000-410000000026', '00000000-0000-7000-8000-400000000001', '01000000-0000-7000-8000-000000000026', 2, 'ACTIVE'),
				('00000000-0000-7000-8000-410000000020', '00000000-0000-7000-8000-400000000001', '01000000-0000-7000-8000-000000000020', 3, 'ACTIVE')
			ON CONFLICT (id) DO NOTHING
		`)
		fmt.Println("✓ iqub: seeded savings group & memberships")
	}

	// 7. Seed mesob_iddir
	iddirDSN := getenv("MESOB_IDDIR_DB_URL", "postgres://mesob:mesob@localhost:5433/mesob_iddir?sslmode=disable")
	iddirDB, err := openDB(iddirDSN)
	if err == nil {
		defer iddirDB.Close()
		_, _ = iddirDB.ExecContext(ctx, `
			INSERT INTO iddir_groups (id, name, description, premium_minor, frequency, benefit_minor, status, leader_id) VALUES
				('00000000-0000-7000-8000-500000000001', 'Bole Community Iddir', 'Community mutual assistance association', 2000000, 'MONTHLY', 500000000, 'ACTIVE', '01000000-0000-7000-8000-000000000025')
			ON CONFLICT (id) DO NOTHING
		`)
		_, _ = iddirDB.ExecContext(ctx, `
			INSERT INTO iddir_memberships (id, group_id, user_id, coverage_status) VALUES
				('00000000-0000-7000-8000-510000000025', '00000000-0000-7000-8000-500000000001', '01000000-0000-7000-8000-000000000025', 'ACTIVE'),
				('00000000-0000-7000-8000-510000000026', '00000000-0000-7000-8000-500000000001', '01000000-0000-7000-8000-000000000026', 'ACTIVE'),
				('00000000-0000-7000-8000-510000000022', '00000000-0000-7000-8000-500000000001', '01000000-0000-7000-8000-000000000022', 'ACTIVE')
			ON CONFLICT (id) DO NOTHING
		`)
		fmt.Println("✓ iddir: seeded insurance group & memberships")
	}

	fmt.Println("\n=======================================================")
	fmt.Println("Mesob E2E Test Matrix Database Seeding Complete!")
	fmt.Println("All accounts configured with standard PIN: 111111")
	fmt.Println("=======================================================")
}
