package app

import (
	"context"

	"github.com/mesob-wallet/notification/internal/domain"
)

type InboxRepo interface {
	Save(ctx context.Context, n *domain.InAppNotification) error
	FindByUserID(ctx context.Context, userID string) ([]domain.InAppNotification, error)
	UpdateStatus(ctx context.Context, id, userID string, status domain.NotificationStatus) error
	MarkAllAsRead(ctx context.Context, userID string) error
	GetUnreadCount(ctx context.Context, userID string) (int, error)
}

type InboxUseCase struct {
	Repo InboxRepo
}

func (u *InboxUseCase) GetUserNotifications(ctx context.Context, userID string) ([]domain.InAppNotification, error) {
	return u.Repo.FindByUserID(ctx, userID)
}

func (u *InboxUseCase) GetUnreadCount(ctx context.Context, userID string) (int, error) {
	return u.Repo.GetUnreadCount(ctx, userID)
}

func (u *InboxUseCase) MarkAsRead(ctx context.Context, id, userID string) error {
	return u.Repo.UpdateStatus(ctx, id, userID, domain.StatusRead)
}

func (u *InboxUseCase) MarkAllAsRead(ctx context.Context, userID string) error {
	return u.Repo.MarkAllAsRead(ctx, userID)
}

func (u *InboxUseCase) MarkActionTaken(ctx context.Context, id, userID string) error {
	return u.Repo.UpdateStatus(ctx, id, userID, domain.StatusActionTaken)
}

func (u *InboxUseCase) SaveNotification(ctx context.Context, n *domain.InAppNotification) error {
	return u.Repo.Save(ctx, n)
}
