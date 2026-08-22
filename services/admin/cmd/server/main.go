package main

import (
	"context"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mesob-wallet/admin/internal/app"
	"github.com/mesob-wallet/admin/internal/infra/config"
	httpinfra "github.com/mesob-wallet/admin/internal/infra/http"
	"github.com/mesob-wallet/admin/internal/infra/postgres"
	adminhttp "github.com/mesob-wallet/admin/internal/transport/http"
	kitlogging "github.com/mesob-wallet/go-kit/logging"
	kitmw "github.com/mesob-wallet/go-kit/middleware"
)

func main() {
	cfg := config.Load()
	log := kitlogging.New("admin")
	ctx := context.Background()

	pool, err := pgxpool.New(ctx, cfg.DBURL)
	if err != nil {
		log.Warn().Err(err).Msg("admin: could not connect to postgres — running without DB")
	} else if pingErr := pool.Ping(ctx); pingErr != nil {
		log.Warn().Err(pingErr).Msg("admin: postgres ping failed — running without DB")
		pool = nil
	} else {
		log.Info().Msg("postgres connected")
		defer pool.Close()
	}

	identityPool, _ := pgxpool.New(ctx, cfg.IdentityDBURL)
	if identityPool != nil { defer identityPool.Close() }
	
	ledgerPool, _ := pgxpool.New(ctx, cfg.LedgerDBURL)
	if ledgerPool != nil { defer ledgerPool.Close() }

	iqubPool, _ := pgxpool.New(ctx, cfg.IqubDBURL)
	if iqubPool != nil { defer iqubPool.Close() }

	iddirPool, _ := pgxpool.New(ctx, cfg.IddirDBURL)
	if iddirPool != nil { defer iddirPool.Close() }

	agentPool, _ := pgxpool.New(ctx, cfg.AgentDBURL)
	if agentPool != nil { defer agentPool.Close() }

	var configRepo app.ConfigRepository
	var flagRepo app.FeatureFlagRepository
	var auditRepo app.AuditRepository
	var userRepo app.UserManagementRepository
	var groupRepo app.GroupManagementRepository
	var agentRepo app.AgentManagementRepository
	if pool != nil {
		configRepo = &postgres.ConfigRepo{DB: pool}
		flagRepo = &postgres.FlagRepo{DB: pool}
		auditRepo = &postgres.AuditRepo{DB: pool}
	}
	
	userRepo = &postgres.UserManagementRepo{
		IdentityDB: identityPool,
		LedgerDB:   ledgerPool,
		IqubDB:     iqubPool,
		IddirDB:    iddirPool,
	}
	groupRepo = &postgres.GroupManagementRepo{
		IqubDB:     iqubPool,
		IddirDB:    iddirPool,
		IdentityDB: identityPool,
	}
	agentRepo = &postgres.AgentManagementRepo{
		AgentDB:    agentPool,
		IdentityDB: identityPool,
		LedgerDB:   ledgerPool,
		IqubDB:     iqubPool,
		IddirDB:    iddirPool,
		AdminDB:    pool,
	}

	fraudClient := &httpinfra.FraudHTTPClient{
		BaseURL:    cfg.FraudServiceURL,
		HTTPClient: &http.Client{Timeout: 5 * time.Second},
	}
	scoringClient := &httpinfra.ScoringHTTPClient{
		BaseURL:    cfg.ScoringServiceURL,
		HTTPClient: &http.Client{Timeout: 5 * time.Second},
	}

	h := &adminhttp.Handler{
		UpdateConfig: &app.UpdateConfigUseCase{
			Config: configRepo,
			Audit:  auditRepo,
		},
		UpdateFlag: &app.UpdateFlagUseCase{
			Flags: flagRepo,
			Audit: auditRepo,
		},
		Metrics: &postgres.MetricsRepo{
			IdentityDB: identityPool,
			LedgerDB:   ledgerPool,
		},
		ListUsers: &app.ListUsersUseCase{
			Users: userRepo,
		},
		GetUser: &app.GetUserDetailUseCase{
			Users: userRepo,
		},
		UpdateStatus: &app.UpdateUserStatusUseCase{
			Users: userRepo,
			Audit: auditRepo,
		},
		Users: userRepo,
		ListAgents: &app.ListAgentsUseCase{
			Agents: agentRepo,
		},
		CreateAgent: &app.CreateAgentUseCase{
			Repo: agentRepo,
		},
		GetAgentDetail: &app.GetAgentDetailUseCase{
			Agents: agentRepo,
		},
		ApproveAgentKYC: &app.ApproveAgentKYCUseCase{
			Agents: agentRepo,
			Audit:  auditRepo,
		},
		UpdateAgentStatus: &app.UpdateAgentStatusUseCase{
			Agents: agentRepo,
			Audit:  auditRepo,
		},
		ProcessAgentPayout: &app.ProcessAgentPayoutUseCase{
			Agents: agentRepo,
			Audit:  auditRepo,
		},
		ListIqubGroups: &app.ListIqubGroupsUseCase{
			Repo: groupRepo,
		},
		GetIqubGroup: &app.GetIqubGroupDetailUseCase{
			Repo: groupRepo,
		},
		UpdateIqubGroupStatus: &app.UpdateIqubGroupStatusUseCase{
			Repo:  groupRepo,
			Audit: auditRepo,
		},
		UpdateIqubCycleStatus: &app.UpdateIqubCycleStatusUseCase{
			Repo:  groupRepo,
			Audit: auditRepo,
		},
		RemoveIqubGroupMember: &app.RemoveIqubGroupMemberUseCase{
			Repo:  groupRepo,
			Audit: auditRepo,
		},
		ReassignIqubGroupLeader: &app.ReassignIqubGroupLeaderUseCase{
			Repo:  groupRepo,
			Audit: auditRepo,
		},
		ListIddirGroups: &app.ListIddirGroupsUseCase{
			Repo: groupRepo,
		},
		GetIddirGroup: &app.GetIddirGroupDetailUseCase{
			Repo: groupRepo,
		},
		UpdateIddirGroupStatus: &app.UpdateIddirGroupStatusUseCase{
			Repo:  groupRepo,
			Audit: auditRepo,
		},
		UpdateIddirClaimStatus: &app.UpdateIddirClaimStatusUseCase{
			Repo:  groupRepo,
			Audit: auditRepo,
		},
		RemoveIddirGroupMember: &app.RemoveIddirGroupMemberUseCase{
			Repo:  groupRepo,
			Audit: auditRepo,
		},
		ReassignIddirGroupLeader: &app.ReassignIddirGroupLeaderUseCase{
			Repo:  groupRepo,
			Audit: auditRepo,
		},
		ListGroupAudit: &app.ListGroupAuditUseCase{
			Repo: auditRepo,
		},
		GetGroupDisputes: &app.GetGroupDisputesUseCase{
			Repo: &postgres.DisputeRepo{DB: pool},
		},
		AuditRepo:           auditRepo,
		FlagRepo:            flagRepo,
		AgentManagementRepo: agentRepo,
		AI: &app.AIUseCase{
			FraudClient:   fraudClient,
			ScoringClient: scoringClient,
		},
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"status":"ok"}`))
	})
	mux.HandleFunc("GET /ready", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"status":"ready"}`))
	})
	adminhttp.RegisterRoutes(mux, h)

	srv := &http.Server{
		Addr:         ":" + cfg.HTTPPort,
		Handler:      kitmw.CORS(kitmw.Recovery(kitmw.Logging(kitmw.RequestID(mux)))),
		ReadTimeout:  30 * time.Second,
		WriteTimeout: 60 * time.Second,
	}
	go func() {
		log.Info().Str("port", cfg.HTTPPort).Msg("admin starting")
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatal().Err(err).Msg("admin failed")
		}
	}()
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	shutCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	srv.Shutdown(shutCtx)
	log.Info().Msg("admin stopped")
}
