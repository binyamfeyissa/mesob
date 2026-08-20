package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gofrs/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	kitlogging "github.com/mesob-wallet/go-kit/logging"
	"github.com/mesob-wallet/iqub/internal/infra/config"
	"github.com/rs/zerolog"
)

var log zerolog.Logger

func main() {
	cfg := config.Load()
	log = kitlogging.New("iqub-worker")

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	pool, err := pgxpool.New(ctx, cfg.DBURL)
	if err != nil || pool.Ping(ctx) != nil {
		log.Warn().Msg("iqub-worker: postgres unavailable, running in no-op mode")
		pool = nil
	} else {
		log.Info().Msg("postgres connected")
		defer pool.Close()
	}

	ledgerURL := getenv("MESOB_IQUB_LEDGER_URL", "http://ledger:8002")
	notifyURL := getenv("MESOB_NOTIFICATION_URL", "http://notification:8012")
	identityURL := getenv("MESOB_IDENTITY_URL", "http://identity:8001")

	go runCycleScheduler(ctx, pool, ledgerURL, notifyURL, identityURL)

	log.Info().Msg("iqub worker started")
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	cancel()
	log.Info().Msg("iqub worker stopped")
}

func runCycleScheduler(ctx context.Context, pool *pgxpool.Pool, ledgerURL, notifyURL, identityURL string) {
	closeDueCycles(ctx, pool, ledgerURL, notifyURL, identityURL)
	ticker := time.NewTicker(1 * time.Minute)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			closeDueCycles(ctx, pool, ledgerURL, notifyURL, identityURL)
		}
	}
}

type cycleRow struct {
	cycleID       string
	groupID       string
	poolAccountID string
	recipientID   string // user_id of this cycle's payout recipient
	amountMinor   int64
	cycleNumber   int
	memberLimit   int
	frequency     string
	payoutOrder   string
}

func closeDueCycles(ctx context.Context, pool *pgxpool.Pool, ledgerURL, notifyURL, identityURL string) {
	if pool == nil {
		return
	}
	now := time.Now().UTC()

	// Find OPEN cycles past their due date.
	rows, err := pool.Query(ctx, `
		SELECT c.id, c.group_id, g.pool_account_id, c.recipient_id,
		       g.cycle_minor * g.member_limit AS payout_minor,
		       c.number,
		       g.member_limit, g.frequency, g.payout_order
		FROM iqub_cycles c
		JOIN iqub_groups g ON g.id = c.group_id
		WHERE c.status = 'OPEN' AND c.due_date <= $1
	`, now)
	if err != nil {
		log.Error().Err(err).Msg("iqub-worker: cycle query failed")
		return
	}
	defer rows.Close()

	var cycles []cycleRow
	for rows.Next() {
		var cr cycleRow
		if err := rows.Scan(&cr.cycleID, &cr.groupID, &cr.poolAccountID,
			&cr.recipientID, &cr.amountMinor, &cr.cycleNumber, &cr.memberLimit, &cr.frequency, &cr.payoutOrder); err != nil {
			continue
		}
		cycles = append(cycles, cr)
	}
	rows.Close()

	for _, c := range cycles {
		// Mark non-payers.
		markMissedContributions(ctx, pool, c.cycleID, c.groupID, notifyURL)

		// Idempotency fix: query actual_payout_minor if it's already closed but crashed mid-way
		var dbPayoutMinor *int64
		_ = pool.QueryRow(ctx, `SELECT actual_payout_minor FROM iqub_cycles WHERE id = $1`, c.cycleID).Scan(&dbPayoutMinor)

		actualPayoutMinor := getPoolBalance(ctx, ledgerURL, c.poolAccountID)
		if actualPayoutMinor <= 0 {
			if dbPayoutMinor != nil && *dbPayoutMinor > 0 {
				actualPayoutMinor = *dbPayoutMinor
			} else {
				log.Info().Msg("pool is empty and no previous payout recorded, skipping payout")
				actualPayoutMinor = 0
			}
		}

		// Post ledger: pool → recipient (idempotent via cycle_id as key).
		if c.poolAccountID != "" && c.recipientID != "" && actualPayoutMinor > 0 && (dbPayoutMinor == nil || *dbPayoutMinor == 0) {
			postPayout(ctx, ledgerURL, identityURL, c, actualPayoutMinor)
		}

		// Close the cycle.
		_, err := pool.Exec(ctx,
			`UPDATE iqub_cycles SET status = 'CLOSED', closed_at = $1, actual_payout_minor = $2 WHERE id = $3`,
			now, actualPayoutMinor, c.cycleID,
		)
		if err != nil {
			log.Error().Err(err).Str("cycle_id", c.cycleID).Msg("iqub-worker: close cycle failed")
			continue
		}

		// Reset all cycle states to PENDING for the next round.
		_, resetErr := pool.Exec(ctx, `UPDATE iqub_memberships SET cycle_state = 'PENDING' WHERE group_id = $1`, c.groupID)
		if resetErr != nil {
			log.Error().Err(resetErr).Str("group_id", c.groupID).Msg("iqub-worker: failed to reset cycle states")
		}

		// Notify recipient.
		sendNotification(ctx, notifyURL, c.recipientID, "iqub.cycle_closed", map[string]string{
			"amount_etb": fmt.Sprintf("%.2f", float64(actualPayoutMinor)/100),
		})

		log.Info().Str("cycle_id", c.cycleID).Int64("payout_minor", actualPayoutMinor).Msg("iqub cycle closed")

		// Create the next cycle if the group is not yet finished
		if c.cycleNumber % c.memberLimit != 0 {
			generateNextCycle(ctx, pool, c, now)
		} else {
			// Complete the group
			_, err := pool.Exec(ctx, `UPDATE iqub_groups SET status = 'COMPLETED' WHERE id = $1`, c.groupID)
			if err != nil {
				log.Error().Err(err).Str("group_id", c.groupID).Msg("iqub-worker: failed to complete group")
			} else {
				log.Info().Str("group_id", c.groupID).Msg("iqub group completed")
			}
		}
	}
}

func generateNextCycle(ctx context.Context, pool *pgxpool.Pool, c cycleRow, now time.Time) {
	var nextRecipient string
	threshold := ((c.cycleNumber - 1) / c.memberLimit) * c.memberLimit
	
	var err error
	if c.payoutOrder == "FIXED" {
		currentRotation := ((c.cycleNumber) % c.memberLimit)
		if currentRotation == 0 {
			currentRotation = c.memberLimit
		}
		
		err = pool.QueryRow(ctx, `
			SELECT user_id FROM iqub_memberships 
			WHERE group_id = $1 AND payout_order = $2
			LIMIT 1
		`, c.groupID, currentRotation).Scan(&nextRecipient)
	} else {
		err = pool.QueryRow(ctx, `
			SELECT user_id FROM iqub_memberships 
			WHERE group_id = $1 
			  AND user_id NOT IN (
			      SELECT recipient_id FROM iqub_cycles 
			      WHERE group_id = $1 AND recipient_id IS NOT NULL AND number > $2
			  )
			ORDER BY (debt_minor = 0) DESC, RANDOM() LIMIT 1
		`, c.groupID, threshold).Scan(&nextRecipient)
	}
	
	if err != nil {
		log.Error().Err(err).Str("group_id", c.groupID).Msg("iqub-worker: failed to find next recipient")
		return
	}

	var duration time.Duration
	switch c.frequency {
	case "MINUTE":
		duration = time.Minute
	case "DAILY":
		duration = 24 * time.Hour
	case "WEEKLY":
		duration = 7 * 24 * time.Hour
	case "MONTHLY":
		duration = 30 * 24 * time.Hour
	default:
		duration = 30 * 24 * time.Hour
	}
	dueDate := now.Add(duration)
	cycleID, err := uuid.NewV7()
	if err != nil {
		return
	}

	_, err = pool.Exec(ctx, `
		INSERT INTO iqub_cycles (id, group_id, number, status, recipient_id, due_date, closed_at)
		VALUES ($1, $2, $3, 'OPEN', $4, $5, NULL)
	`, cycleID.String(), c.groupID, c.cycleNumber+1, nextRecipient, dueDate)
	
	if err != nil {
		log.Error().Err(err).Str("group_id", c.groupID).Msg("iqub-worker: failed to create next cycle")
	} else {
		log.Info().Str("cycle_id", cycleID.String()).Int("number", c.cycleNumber+1).Msg("iqub-worker: created next cycle")
	}
}

func markMissedContributions(ctx context.Context, pool *pgxpool.Pool, cycleID, groupID, notifyURL string) {
	// Find members who have not paid this cycle.
	rows, err := pool.Query(ctx, `
		SELECT user_id
		FROM iqub_memberships
		WHERE group_id = $1 AND cycle_state = 'PENDING'
	`, groupID, cycleID)
	if err != nil {
		return
	}
	defer rows.Close()
	for rows.Next() {
		var userID string
		if err := rows.Scan(&userID); err != nil {
			continue
		}
		
		// Missed payment -> add to debt.
		cycleMinor := int64(0)
		pool.QueryRow(ctx, "SELECT cycle_minor FROM iqub_groups WHERE id = $1", groupID).Scan(&cycleMinor)
		
		_, err = pool.Exec(ctx, "UPDATE iqub_memberships SET debt_minor = debt_minor + $1 WHERE group_id = $2 AND user_id = $3", cycleMinor, groupID, userID)
		
		sendNotification(ctx, notifyURL, userID, "iqub.contribution_missed", map[string]string{
			"cycle_id": cycleID,
		})
	}
}

func getWalletAccountID(ctx context.Context, identityURL, userID string) string {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, identityURL+"/identity/users/"+userID, nil)
	if err != nil {
		return ""
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil || resp.StatusCode != http.StatusOK {
		if resp != nil {
			resp.Body.Close()
		}
		return ""
	}
	defer resp.Body.Close()
	var payload struct {
		Data struct {
			WalletAccountID string `json:"wallet_account_id"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return ""
	}
	return payload.Data.WalletAccountID
}

func getPoolBalance(ctx context.Context, ledgerURL, accountID string) int64 {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, ledgerURL+"/ledger/accounts/"+accountID+"/balance", nil)
	if err != nil {
		return 0
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil || resp.StatusCode != http.StatusOK {
		if resp != nil {
			resp.Body.Close()
		}
		return 0
	}
	defer resp.Body.Close()
	var payload struct {
		Data struct {
			BalanceMinor int64 `json:"balance_minor"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return 0
	}
	return payload.Data.BalanceMinor
}

func postPayout(ctx context.Context, ledgerURL, identityURL string, c cycleRow, actualPayoutMinor int64) {
	recipientWalletAccountID := getWalletAccountID(ctx, identityURL, c.recipientID)
	if recipientWalletAccountID == "" {
		log.Error().Str("user_id", c.recipientID).Msg("iqub-worker: failed to resolve wallet account id")
		return
	}

	companyAccountID := "00000000-0000-7000-8000-900000000002"
	feeAmount := int64(float64(actualPayoutMinor) * 0.02) // 2%
	payoutAmount := actualPayoutMinor - feeAmount

	body, _ := json.Marshal(map[string]any{
		"type":            "IQUB_PAYOUT",
		"idempotency_key": "iqub-payout-" + c.cycleID,
		"initiated_by":    "iqub-worker",
		"channel":         "SYSTEM",
		"entries": []map[string]any{
			{"account_id": c.poolAccountID, "direction": "D", "amount_minor": actualPayoutMinor},
			{"account_id": recipientWalletAccountID, "direction": "C", "amount_minor": payoutAmount},
			{"account_id": companyAccountID, "direction": "C", "amount_minor": feeAmount},
		},
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, ledgerURL+"/ledger/transactions", bytes.NewReader(body))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		log.Warn().Err(err).Str("cycle_id", c.cycleID).Msg("iqub payout ledger post failed")
		return
	}
	resp.Body.Close()
}

func sendNotification(ctx context.Context, notifyURL, userID, templateKey string, params map[string]string) {
	body, _ := json.Marshal(map[string]any{
		"user_id":  userID,
		"template": templateKey,
		"params":   params,
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, notifyURL+"/notify/send", bytes.NewReader(body))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return
	}
	resp.Body.Close()
}

func getenv(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}
