package postgres

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/notification/internal/domain"
)

type InboxRepo struct {
	DB *pgxpool.Pool
}

func (r *InboxRepo) Save(ctx context.Context, n *domain.InAppNotification) error {
	_, err := r.DB.Exec(ctx,
		`INSERT INTO in_app_notifications
		 (id, user_id, type, title, message, status, metadata, created_at, updated_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
		n.ID, n.UserID, n.Type, n.Title, n.Message, string(n.Status), n.Metadata, n.CreatedAt, n.UpdatedAt,
	)
	return err
}

func (r *InboxRepo) FindByUserID(ctx context.Context, userID string) ([]domain.InAppNotification, error) {
	rows, err := r.DB.Query(ctx,
		`SELECT id, user_id, type, title, message, status, metadata, created_at, updated_at
		 FROM in_app_notifications
		 WHERE user_id = $1
		 ORDER BY created_at DESC`,
		userID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var notifications []domain.InAppNotification
	for rows.Next() {
		var n domain.InAppNotification
		var status string
		err := rows.Scan(
			&n.ID, &n.UserID, &n.Type, &n.Title, &n.Message, &status, &n.Metadata, &n.CreatedAt, &n.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}
		n.Status = domain.NotificationStatus(status)
		notifications = append(notifications, n)
	}
	return notifications, rows.Err()
}

func (r *InboxRepo) UpdateStatus(ctx context.Context, id, userID string, status domain.NotificationStatus) error {
	_, err := r.DB.Exec(ctx,
		`UPDATE in_app_notifications
		 SET status = $1, updated_at = $2
		 WHERE id = $3 AND user_id = $4`,
		string(status), time.Now().UTC(), id, userID,
	)
	return err
}

func (r *InboxRepo) MarkAllAsRead(ctx context.Context, userID string) error {
	_, err := r.DB.Exec(ctx,
		`UPDATE in_app_notifications
		 SET status = $1, updated_at = $2
		 WHERE user_id = $3 AND status = $4`,
		string(domain.StatusRead), time.Now().UTC(), userID, string(domain.StatusUnread),
	)
	return err
}

func (r *InboxRepo) GetUnreadCount(ctx context.Context, userID string) (int, error) {
	var count int
	err := r.DB.QueryRow(ctx,
		`SELECT COUNT(*)
		 FROM in_app_notifications
		 WHERE user_id = $1 AND status = $2`,
		userID, string(domain.StatusUnread),
	).Scan(&count)
	return count, err
}
