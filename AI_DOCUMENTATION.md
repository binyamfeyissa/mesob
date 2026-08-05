# Mesob Wallet: AI Documentation

## 1. Overview
The Mesob Wallet AI system consists of two primary services designed to enhance decision-making and operational security:
1. **Credit Scoring (`ai/scoring`)**: Evaluates a user's financial health, platform engagement (e.g., Iqub participation, savings velocity), and repayment history to assign a dynamic credit score. This score determines loan tiers and limits.
2. **Fraud & AML (`ai/fraud`)**: Monitors peer-to-peer (P2P), agent, and merchant transactions in real-time to detect suspicious behavior such as account structuring, smurfing, or high-velocity fraud.

**Why AI over traditional rules?**
While traditional rule-based systems are excellent for catching known, deterministic patterns (e.g., "more than 10 transactions in an hour"), they fail to adapt to complex, multi-variable anomalies that emerge dynamically. We utilize a **hybrid approach**: rules catch obvious violations instantly, while a Machine Learning (ML) anomaly detection model flags subtle, non-linear patterns of fraud. This ensures high explainability alongside adaptive intelligence.

## 2. AI Architecture
Both services follow a highly decoupled, event-driven microservices architecture:

- **FastAPI Core**: Exposes REST APIs for Go microservices (e.g., the Ledger or Loan engines) to request scores or fraud screenings synchronously.
- **Kafka Consumers**: Asynchronously ingest domain events (e.g., `LoanRepaid`, `TransactionPosted`, `IqubContributionRecorded`) to update user features.
- **Online Feature Store (Redis)**: Caches ultra-low-latency behavioral features (e.g., transaction velocity, Iqub punctuality).
- **PostgreSQL**: Stores persistent historical data, such as cached scores, generated fraud alerts, and training labels.
- **Model Layer**: 
  - **Scoring**: XGBoost ML model with a deterministic rules-based fallback (Scorecard).
  - **Fraud**: Deterministic Rules Engine blended with an Isolation Forest (Scikit-Learn) anomaly detector.

## 3. How the AI Works (Request Lifecycle)

### Fraud Screening Lifecycle
1. **Trigger**: A user initiates a transaction (e.g., P2P transfer). The Ledger service calls `/fraud/screen` synchronously before executing the transfer.
2. **Feature Hydration**: The Fraud service fetches real-time velocity metrics (e.g., 1-hour transaction volume, counterparty counts) from the Redis Feature Store.
3. **Deterministic Rules Engine**: The transaction is first evaluated against deterministic math rules (e.g., is the transaction near the structuring threshold?).
4. **ML Anomaly Score**: The Isolation Forest model evaluates the feature vector and outputs a normalized anomaly score (0.0 to 1.0).
5. **Hybrid Blending**: The system blends the rules score (60% weight) and the ML anomaly score (40% weight). 
6. **Decision**: The blended score determines the outcome: `ALLOW`, `REVIEW`, or `BLOCK`.
7. **Response**: The decision is returned to the Ledger, and if flagged, an alert is persisted in PostgreSQL.

### Credit Scoring Lifecycle
1. **Trigger**: The Loan service calls `/scoring/score` when a user applies for a loan or requests a limit increase.
2. **Feature Hydration**: The Scoring service fetches historical behavioral features from Redis (e.g., `avg_monthly_balance`, `iqub_cycles_completed`).
3. **ML Score or Fallback**: The system attempts to score the user using the XGBoost model. If the ML model is unavailable or the user lacks sufficient history (e.g., active for less than 1 month), it falls back to a transparent Rules Scorecard.
4. **Response**: The score is mapped to a Tier (e.g., Bronze, Silver, Gold, S) and a credit ceiling. The result is cached in Postgres and returned to the Loan service.

## 4. AI Models

### Credit Scoring: XGBoost
- **Why Chosen**: XGBoost is highly robust for tabular data (which dominates financial services). It handles missing data gracefully and provides excellent feature importance (explainability) via SHAP values, which is critical for regulatory compliance in lending.

### Fraud / AML: Isolation Forest
- **Why Chosen**: Fraud is highly imbalanced—most transactions are legitimate. Isolation Forest is an unsupervised anomaly detection algorithm that excels at identifying outliers in high-dimensional tabular data without requiring massive amounts of labeled "fraud" data upfront.

## 5. Training and Knowledge

### Fraud System (Isolation Forest)
The Fraud model is **trained** periodically.
- **Data Source**: Historical transaction features (volume, velocity, counterparty count) stored in JSONL format.
- **Training Pipeline**: `ai/fraud/training/train_anomaly.py`. It ingests the JSONL dataset and trains the Scikit-Learn `IsolationForest` model.
- **Labels**: Because it is unsupervised, it does not need explicit "fraud/not fraud" labels. It learns what a "normal" transaction distribution looks like and flags deviations.

### Scoring System (XGBoost)
The Scoring model is **trained** using historical repayment outcomes.
- **Data Source**: Kafka consumers (e.g., `handle_loan_repaid`, `handle_loan_defaulted`) continuously write repayment labels into the PostgreSQL `scoring_labels` table.
- **Training**: Periodically, the XGBoost model is trained against the historical Redis feature snapshots joined with the PostgreSQL labels. 
- **Cold Start**: Until enough data is collected to train the XGBoost model confidently, the system relies completely on the deterministic Rules Scorecard.

*Note: The Mesob AI system relies entirely on custom models trained on internal proprietary data. It does NOT use external LLMs, prompting, RAG, or 3rd-party APIs. This guarantees data privacy, low latency, and zero dependency on expensive API calls.*

## 6. Data Flow

- **Incoming Data**: Sourced directly from internal Kafka topics published by the core Go microservices (`ledger`, `iqub`, `loans`).
- **Temporary / Hot Data**: Real-time velocity aggregations are stored in **Redis**. Keys are set to expire (e.g., 24-hour windows) to keep memory usage minimal.
- **Persistent Data**: Audit trails (calculated scores, fraud alerts, and training labels) are stored in **PostgreSQL**.
- **Privacy & Security**: All AI processing happens locally within the Mesob VPC. Feature stores track aggregated metrics (e.g., "count of transactions") rather than PII (Personal Identifiable Information).

## 7. Files and Components

### `ai/scoring/`
- **`app/api/routes.py`**: Exposes FastAPI endpoints for calculating scores and promoting models.
- **`app/domain/scorecard.py`**: The deterministic fallback logic (rules-based scoring).
- **`app/domain/fallback.py`**: Manages the routing between ML logic and the rules scorecard, handling `InsufficientHistoryError`.
- **`app/domain/tiers.py`**: Maps numerical credit scores to literal Tiers (D, C, B, A, S) and loan limits.
- **`app/consumers/`**: Kafka listeners that ingest Iqub, Loan, and Transaction events to hydrate the Redis feature store.
- **`tests/test_api.py` & `tests/test_consumers.py`**: Unit tests verifying scoring logic and event handlers.

### `ai/fraud/`
- **`app/api/routes.py`**: Exposes FastAPI endpoints for transaction screening.
- **`app/domain/screener.py`**: The hybrid engine blending the math rules and the Isolation Forest anomaly score.
- **`app/domain/rules.py`**: Deterministic fraud rules (e.g., high velocity, near-ceiling agent floats).
- **`app/domain/anomaly.py`**: Wrapper for loading and executing inference on the Scikit-Learn `IsolationForest.pkl` model.
- **`training/train_anomaly.py`**: Script to ingest historical JSONL data and train the Isolation Forest model.
- **`tests/test_api.py` & `tests/test_screener.py`**: Unit tests verifying the rules engine and hybrid risk weighting.

## 8. Dependencies
Both services run on Python 3.11+ and rely on:
- **FastAPI & Uvicorn**: High-performance async web framework for serving inference APIs.
- **Pydantic**: Strict data validation for API requests and internal domain models.
- **Scikit-Learn**: Used for the Fraud Isolation Forest implementation.
- **XGBoost**: Used for the core Credit Scoring predictive model.
- **Pandas & NumPy**: High-performance data manipulation during inference and training.
- **Redis (redis-py)**: Ultra-fast feature store access.
- **PostgreSQL (psycopg2)**: Persistent storage for audit logs and training labels.
- **Kafka-Python**: Listening to core domain events for feature hydration.
- **Pytest**: Automated testing framework.

## 9. Configuration
The AI systems rely on the following environment variables:
- `MESOB_REDIS_URL`: Connection string for the feature store.
- `MESOB_SCORING_DB_URL` / `MESOB_FRAUD_DB_URL`: PostgreSQL connection strings.
- `MESOB_KAFKA_BROKERS`: Kafka broker addresses.
- Model paths are currently resolved relative to the deployment directory (e.g., loading `.pkl` or `.json` models from disk).

## 10. Limitations & Edge Cases
- **Cold Start (Scoring)**: New users lack enough history to receive a high ML score. The Rules Scorecard mitigates this by capping them at lower tiers until they build history.
- **Unsupervised Anomaly (Fraud)**: Because Isolation Forest is unsupervised, it flags *anything* unusual. Not all unusual behavior is fraud (e.g., a user buying a highly expensive item for the first time). This is why the ML score only contributes 40% to the final decision.
- **In-Memory Limitations**: The current implementation of `train_anomaly.py` loads all training data into RAM (Pandas). If the dataset grows to millions of rows, the training pipeline will need to be upgraded to use distributed training (e.g., PySpark or Dask).

## 11. Testing and Validation
Both systems are thoroughly verified using `pytest`:
- **API Tests**: Validates HTTP status codes, request parsing, and response formatting (using `TestClient`).
- **Logic Tests**: Mocks the ML models and databases to strictly verify the mathematical blending and deterministic rules.
- **Consumer Tests**: Validates that Kafka event payloads correctly translate into Redis feature increments.

## 12. Future Improvements
- **Shadow Deployments (Canary)**: Implement native shadow-mode scoring where a new XGBoost model processes live traffic in the background without affecting real credit limits, allowing for real-world validation before full promotion.
- **Graph Neural Networks (Fraud)**: Evolve the Fraud service to use GNNs to detect coordinated fraud rings based on transaction network graphs.
- **Feature Store Evolution**: Migrate from raw Redis keys to a dedicated feature store like Feast for standardized online/offline feature parity.
