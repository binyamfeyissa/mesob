package app

import (
	"context"
	"github.com/mesob-wallet/admin/internal/domain"
)

type AIUseCase struct {
	FraudClient   FraudClient
	ScoringClient ScoringClient
}

func (uc *AIUseCase) GetOpenFraudAlerts(ctx context.Context, limit int, cursor string) ([]domain.FraudAlert, error) {
	return uc.FraudClient.GetOpenAlerts(ctx, limit, cursor)
}

func (uc *AIUseCase) DispositionFraudAlert(ctx context.Context, alertID, disposition, note, actorID string) (map[string]any, error) {
	return uc.FraudClient.DispositionAlert(ctx, alertID, disposition, note, actorID)
}

func (uc *AIUseCase) ScoreUser(ctx context.Context, userID string, forceRecompute bool) (map[string]any, error) {
	return uc.ScoringClient.ScoreUser(ctx, userID, forceRecompute)
}

func (uc *AIUseCase) ListScoringModels(ctx context.Context) ([]domain.ModelInfo, error) {
	return uc.ScoringClient.ListModels(ctx)
}

func (uc *AIUseCase) PromoteScoringModel(ctx context.Context, version string, canaryPct int, secondAuthoriserID string) (map[string]any, error) {
	return uc.ScoringClient.PromoteModel(ctx, version, canaryPct, secondAuthoriserID)
}
