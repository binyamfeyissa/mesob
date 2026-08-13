package postgres

import (
	"context"
	"errors"
	"time"

	"github.com/gofrs/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/loans/internal/domain"
)

type LoanRepo struct {
	DB *pgxpool.Pool
}

func (r *LoanRepo) Save(ctx context.Context, l *domain.Loan) error {
	_, err := r.DB.Exec(ctx, `
		INSERT INTO loans (id, user_id, principal_minor, fee_minor, outstanding_minor, score_id, status, mode, due_date, mfi_facility_id, purpose, repaid_at, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
		ON CONFLICT (id) DO UPDATE SET
			status = EXCLUDED.status,
			outstanding_minor = EXCLUDED.outstanding_minor,
			repaid_at = EXCLUDED.repaid_at
	`,
		l.ID, l.UserID, l.PrincipalMinor, l.FeeMinor, l.OutstandingMinor,
		l.ScoreID, string(l.Status), l.Mode, l.DueDate, l.MFIFacilityID, l.Purpose, l.RepaidAt, l.CreatedAt,
	)
	return err
}

func (r *LoanRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.Loan, error) {
	row := r.DB.QueryRow(ctx, `
		SELECT id, user_id, principal_minor, fee_minor, outstanding_minor, score_id, status, mode, due_date, mfi_facility_id, purpose, repaid_at, created_at
		FROM loans WHERE id = $1
	`, id)

	l := &domain.Loan{}
	var status string
	var dueDate time.Time
	var purpose *string
	err := row.Scan(
		&l.ID, &l.UserID, &l.PrincipalMinor, &l.FeeMinor, &l.OutstandingMinor,
		&l.ScoreID, &status, &l.Mode, &dueDate, &l.MFIFacilityID, &purpose, &l.RepaidAt, &l.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, &notFoundError{id: id.String()}
		}
		return nil, err
	}
	if purpose != nil {
		l.Purpose = *purpose
	}
	l.Status = domain.LoanStatus(status)
	l.DueDate = dueDate
	return l, nil
}

func (r *LoanRepo) ListByUser(ctx context.Context, userID uuid.UUID) ([]domain.Loan, error) {
	rows, err := r.DB.Query(ctx, `
		SELECT id, user_id, principal_minor, fee_minor, outstanding_minor, score_id, status, mode, due_date, mfi_facility_id, purpose, repaid_at, created_at
		FROM loans WHERE user_id = $1 ORDER BY created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var loans []domain.Loan
	for rows.Next() {
		l := domain.Loan{}
		var status string
		var dueDate time.Time
		var purpose *string
		if err := rows.Scan(
			&l.ID, &l.UserID, &l.PrincipalMinor, &l.FeeMinor, &l.OutstandingMinor,
			&l.ScoreID, &status, &l.Mode, &dueDate, &l.MFIFacilityID, &purpose, &l.RepaidAt, &l.CreatedAt,
		); err != nil {
			return nil, err
		}
		if purpose != nil {
			l.Purpose = *purpose
		}
		l.Status = domain.LoanStatus(status)
		l.DueDate = dueDate
		loans = append(loans, l)
	}
	return loans, rows.Err()
}

func (r *LoanRepo) Update(ctx context.Context, l *domain.Loan) error {
	_, err := r.DB.Exec(ctx, `
		UPDATE loans SET status = $1, outstanding_minor = $2, repaid_at = $3
		WHERE id = $4
	`, string(l.Status), l.OutstandingMinor, l.RepaidAt, l.ID)
	return err
}

func (r *LoanRepo) SaveRepayment(ctx context.Context, rep *domain.Repayment) error {
	_, err := r.DB.Exec(ctx, `
		INSERT INTO repayments (id, loan_id, amount_minor, transaction_id, created_at)
		VALUES ($1, $2, $3, $4, $5)
	`, rep.ID, rep.LoanID, rep.AmountMinor, rep.TransactionID, rep.CreatedAt)
	return err
}

func (r *LoanRepo) GetTransactions(ctx context.Context, loanID uuid.UUID) ([]domain.LoanTransaction, error) {
	var txns []domain.LoanTransaction
	
	// Get disbursement (from loans table)
	var pMinor int64
	var createdAt time.Time
	err := r.DB.QueryRow(ctx, `SELECT principal_minor, created_at FROM loans WHERE id = $1`, loanID).Scan(&pMinor, &createdAt)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}
	if err == nil {
		txns = append(txns, domain.LoanTransaction{
			Type:        "DISBURSEMENT",
			AmountMinor: pMinor,
			CreatedAt:   createdAt,
		})
	}
	
	// Get repayments
	rows, err := r.DB.Query(ctx, `
		SELECT amount_minor, transaction_id, created_at 
		FROM repayments WHERE loan_id = $1 ORDER BY created_at ASC
	`, loanID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var t domain.LoanTransaction
		if err := rows.Scan(&t.AmountMinor, &t.TransactionID, &t.CreatedAt); err != nil {
			return nil, err
		}
		t.Type = "REPAYMENT"
		txns = append(txns, t)
	}
	return txns, nil
}

type notFoundError struct{ id string }

func (e *notFoundError) Error() string { return "not found: " + e.id }
