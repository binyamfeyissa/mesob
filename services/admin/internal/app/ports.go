package app

import (
	"context"
	"encoding/json"
	"github.com/gofrs/uuid"
	"github.com/mesob-wallet/admin/internal/domain"
)

type ConfigRepository interface {
	FindByKey(ctx context.Context, key string) (*domain.ConfigItem, error)
	Save(ctx context.Context, item *domain.ConfigItem) error
	SaveHistory(ctx context.Context, key string, value json.RawMessage, version int, changedBy uuid.UUID, reason string) error
}

type FeatureFlagRepository interface {
	FindByName(ctx context.Context, name string) (*domain.FeatureFlag, error)
	Update(ctx context.Context, flag *domain.FeatureFlag) error
	ListAll(ctx context.Context) ([]domain.FeatureFlag, error)
}

type MetricsRepository interface {
	GetFinanceOverview(ctx context.Context) (map[string]any, error)
}

type AuditRepository interface {
	Append(ctx context.Context, actorID *uuid.UUID, actorRole, action, target, channel, ip string) error
	List(ctx context.Context, filter AuditFilter) ([]AuditEntry, string, error)
}

type DisputeRepository interface {
	ListByGroup(ctx context.Context, groupID uuid.UUID) ([]Dispute, error)
}

type UserManagementRepository interface {
	ListUsers(ctx context.Context, limit, offset int, search, status string, kycTier int, sortBy, sortOrder string) ([]domain.AdminUser, int, error)
	GetUserProfile(ctx context.Context, id uuid.UUID) (*domain.AdminUser, error)
	GetUserLedger(ctx context.Context, id uuid.UUID) (*domain.UserLedger, error)
	GetUserTransactions(ctx context.Context, accountID uuid.UUID, limit, offset int) ([]domain.UserTransaction, int, error)
	GetUserIqub(ctx context.Context, id uuid.UUID) ([]domain.UserIqub, error)
	GetUserIddir(ctx context.Context, id uuid.UUID) ([]domain.UserIddir, error)
	UpdateUserStatus(ctx context.Context, id uuid.UUID, status string) error
	UpdateUserScore(ctx context.Context, id uuid.UUID, score float64) error
}

type GroupManagementRepository interface {
	ListIqubGroups(ctx context.Context, limit, offset int, search, status string) ([]domain.AdminIqubGroup, int, error)
	GetIqubGroupDetail(ctx context.Context, id uuid.UUID) (*domain.AdminIqubGroupDetail, error)
	UpdateIqubGroupStatus(ctx context.Context, id uuid.UUID, status string) error
	UpdateIqubCycleStatus(ctx context.Context, id uuid.UUID, status string) error
	RemoveIqubGroupMember(ctx context.Context, groupID, userID uuid.UUID) error
	ReassignIqubGroupLeader(ctx context.Context, groupID, newLeaderID uuid.UUID) error
	
	ListIddirGroups(ctx context.Context, limit, offset int, search, status string) ([]domain.AdminIddirGroup, int, error)
	GetIddirGroupDetail(ctx context.Context, id uuid.UUID) (*domain.AdminIddirGroupDetail, error)
	UpdateIddirGroupStatus(ctx context.Context, id uuid.UUID, status string) error
	UpdateIddirClaimStatus(ctx context.Context, id uuid.UUID, status string) error
	RemoveIddirGroupMember(ctx context.Context, groupID, userID uuid.UUID) error
	ReassignIddirGroupLeader(ctx context.Context, groupID, newLeaderID uuid.UUID) error
}

type AgentManagementRepository interface {
	ListAgents(ctx context.Context, limit, offset int, search, status string) ([]domain.AdminAgent, int, error)
	GetAgentDetail(ctx context.Context, id uuid.UUID) (*domain.AdminAgentDetail, error)
	ApproveAgentKYC(ctx context.Context, id uuid.UUID) error
	UpdateAgentStatus(ctx context.Context, id uuid.UUID, status string) error
	CreateAgent(ctx context.Context, nationalID, ownerName, phone, region, tin string) (uuid.UUID, error)
	ProcessAgentPayout(ctx context.Context, agentID, payoutID, adminID uuid.UUID) (int64, error)
	GetPendingSettlements(ctx context.Context) ([]map[string]any, error)
}

type AuditFilter struct {
	ActorID string
	Target  string
	Action  string
	From    string
	To      string
	Limit   int
	Cursor  string
}

type AuditEntry struct {
	ID        string `json:"id"`
	ActorID   string `json:"actor_id"`
	ActorRole string `json:"actor_role"`
	Action    string `json:"action"`
	Target    string `json:"target"`
	IP        string `json:"ip"`
	CreatedAt string `json:"created_at"`
}

type FraudClient interface {
	GetOpenAlerts(ctx context.Context, limit int, cursor string) ([]domain.FraudAlert, error)
	DispositionAlert(ctx context.Context, alertID, disposition, note, actorID string) (map[string]any, error)
}

type ScoringClient interface {
	ScoreUser(ctx context.Context, userID string, forceRecompute bool) (map[string]any, error)
	ListModels(ctx context.Context) ([]domain.ModelInfo, error)
	PromoteModel(ctx context.Context, version string, canaryPct int, secondAuthoriserID string) (map[string]any, error)
}
