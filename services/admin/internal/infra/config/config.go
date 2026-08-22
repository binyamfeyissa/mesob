package config

import "os"

type Config struct {
	HTTPPort     string
	GRPCPort     string
	DBURL        string
	IdentityDBURL string
	LedgerDBURL   string
	IqubDBURL     string
	IddirDBURL    string
	AgentDBURL    string
	KafkaBrokers string
	RedisURL     string
	FraudServiceURL string
	ScoringServiceURL string
}

func Load() Config {
	return Config{
		HTTPPort:     getenv("MESOB_ADMIN_HTTP_PORT", "8009"),
		GRPCPort:     getenv("MESOB_ADMIN_GRPC_PORT", "9109"),
		DBURL:        getenv("MESOB_ADMIN_DB_URL", "postgres://mesob:mesob@localhost:5432/mesob_admin?sslmode=disable"),
		IdentityDBURL: getenv("MESOB_IDENTITY_DB_URL", "postgres://mesob:mesob@localhost:5432/mesob_identity?sslmode=disable"),
		LedgerDBURL:   getenv("MESOB_LEDGER_DB_URL", "postgres://mesob:mesob@localhost:5432/mesob_ledger?sslmode=disable"),
		IqubDBURL:     getenv("MESOB_IQUB_DB_URL", "postgres://mesob:mesob@localhost:5432/mesob_iqub?sslmode=disable"),
		IddirDBURL:    getenv("MESOB_IDDIR_DB_URL", "postgres://mesob:mesob@localhost:5432/mesob_iddir?sslmode=disable"),
		AgentDBURL:    getenv("MESOB_AGENT_DB_URL", "postgres://mesob:mesob@localhost:5432/mesob_agent?sslmode=disable"),
		KafkaBrokers: getenv("MESOB_ADMIN_KAFKA_BROKERS", "localhost:9092"),
		RedisURL:     getenv("MESOB_ADMIN_REDIS_URL", "localhost:6379"),
		FraudServiceURL: getenv("MESOB_FRAUD_SERVICE_URL", "http://localhost:9002"),
		ScoringServiceURL: getenv("MESOB_SCORING_SERVICE_URL", "http://localhost:9001"),
	}
}

func getenv(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}
