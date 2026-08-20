"""PostgreSQL persistence for fraud alerts."""
import os
import uuid
from datetime import datetime, timezone
from typing import Optional

import psycopg2
import psycopg2.extras


from psycopg2.pool import ThreadedConnectionPool

_pool = None

def init_db():
    """Ensure database connection and auto-migrate missing table columns."""
    conn = None
    try:
        conn = get_connection()
        with conn, conn.cursor() as cur:
            cur.execute("""
                CREATE TABLE IF NOT EXISTS fraud_alerts (
                    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
                    user_id        UUID        NOT NULL,
                    transaction_id UUID,
                    rule           VARCHAR(64) NOT NULL DEFAULT 'UNKNOWN',
                    primary_rule   VARCHAR(64),
                    severity       VARCHAR(16) NOT NULL DEFAULT 'HIGH',
                    risk_score     NUMERIC(5,2) NOT NULL DEFAULT 0.0,
                    status         VARCHAR(16) NOT NULL DEFAULT 'OPEN',
                    disposition    VARCHAR(16),
                    note           TEXT,
                    disposed_by    UUID,
                    disposed_at    TIMESTAMPTZ,
                    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
                );
                ALTER TABLE fraud_alerts ADD COLUMN IF NOT EXISTS primary_rule VARCHAR(64);
                ALTER TABLE fraud_alerts ADD COLUMN IF NOT EXISTS rule VARCHAR(64) DEFAULT 'UNKNOWN';
            """)
    except Exception:
        pass
    finally:
        if conn:
            release_connection(conn)

def get_connection():
    global _pool
    if _pool is None:
        url = os.getenv(
            "MESOB_FRAUD_DB_URL",
            "postgresql://mesob:mesob@localhost:5432/mesob_fraud",
        )
        _pool = ThreadedConnectionPool(1, 20, url, cursor_factory=psycopg2.extras.RealDictCursor)
    return _pool.getconn()

def release_connection(conn):
    if _pool and conn:
        try:
            _pool.putconn(conn)
        except Exception:
            pass


def save_alert(
    transaction_id: str,
    user_id: str,
    risk_score: float,
    rules_hit: list[str],
    decision: str,
) -> str:
    """Persist a BLOCK or REVIEW fraud alert. Returns alert_id."""
    alert_id = str(uuid.uuid4())
    severity = "HIGH" if risk_score >= 0.7 else "MEDIUM"
    rule = rules_hit[0] if rules_hit else "UNKNOWN"
    txn_uuid = transaction_id if (transaction_id and len(transaction_id) == 36) else None
    user_uuid = user_id if (user_id and len(user_id) == 36) else str(uuid.uuid4())
    
    conn = get_connection()
    try:
        with conn, conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO fraud_alerts
                    (id, transaction_id, user_id, risk_score,
                     severity, rule, primary_rule, status, created_at)
                VALUES (%s, %s, %s, %s, %s, %s, %s, 'OPEN', %s)
                """,
                (
                    alert_id,
                    txn_uuid,
                    user_uuid,
                    risk_score,
                    severity,
                    rule,
                    rule,
                    datetime.now(timezone.utc),
                ),
            )
    finally:
        release_connection(conn)
    return alert_id


def get_open_alerts(limit: int = 50, cursor: Optional[str] = None) -> list[dict]:
    """Return open fraud alerts for admin review, newest first."""
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            if cursor and len(cursor) == 36:
                cur.execute(
                    """
                    SELECT id AS alert_id, severity,
                           COALESCE(NULLIF(rule, ''), primary_rule, 'UNKNOWN') AS rule,
                           transaction_id, status, created_at
                    FROM fraud_alerts
                    WHERE status = 'OPEN' AND created_at < (
                        SELECT created_at FROM fraud_alerts WHERE id = %s
                    )
                    ORDER BY created_at DESC
                    LIMIT %s
                    """,
                    (cursor, limit),
                )
            else:
                cur.execute(
                    """
                    SELECT id AS alert_id, severity,
                           COALESCE(NULLIF(rule, ''), primary_rule, 'UNKNOWN') AS rule,
                           transaction_id, status, created_at
                    FROM fraud_alerts
                    WHERE status = 'OPEN'
                    ORDER BY created_at DESC
                    LIMIT %s
                    """,
                    (limit,),
                )
            rows = cur.fetchall()
            return [
                {
                    "alert_id": str(r["alert_id"]),
                    "severity": r.get("severity") or "MEDIUM",
                    "rule": r.get("rule") or "UNKNOWN",
                    "transaction_id": str(r["transaction_id"]) if r.get("transaction_id") else "",
                    "status": r.get("status") or "OPEN",
                    "created_at": r["created_at"].isoformat() if r.get("created_at") else None,
                }
                for r in (rows or [])
            ]
    finally:
        release_connection(conn)


def update_alert_disposition(
    alert_id: str,
    disposition: str,
    note: str,
    actor_id: str,
) -> None:
    """
    Update alert status after admin disposition: CLEAR | CONFIRM | ESCALATE_SAR.
    """
    status_map = {
        "CLEAR": "CLEARED",
        "CONFIRM": "CONFIRMED",
        "ESCALATE_SAR": "ESCALATED_SAR",
    }
    new_status = status_map.get(disposition, disposition)
    now = datetime.now(timezone.utc)
    actor_uuid = actor_id if (actor_id and len(actor_id) == 36) else None

    conn = get_connection()
    try:
        with conn, conn.cursor() as cur:
            cur.execute(
                """
                UPDATE fraud_alerts
                SET status = %s,
                    disposition = %s,
                    note = %s,
                    disposed_by = %s,
                    disposed_at = %s
                WHERE id = %s
                """,
                (new_status, disposition, note, actor_uuid, now, alert_id),
            )
    finally:
        release_connection(conn)
