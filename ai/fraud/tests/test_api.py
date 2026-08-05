import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch

from app.main import app

client = TestClient(app)


@patch("app.api.routes.redis_store")
@patch("app.api.routes.db")
def test_screen_transaction_allow(mock_db, mock_redis):
    # Setup mock to return normal velocity
    mock_redis.get_velocity.return_value = {
        "count_1h": 1,
        "volume_1h_minor": 1000,
        "count_24h": 2,
        "unique_counterparties_1h": 1,
        "agent_float_minor": 100000,
        "agent_float_ceiling_minor": 200000
    }

    response = client.post(
        "/fraud/screen",
        json={
            "user_id": "u1",
            "type": "P2P",
            "amount_minor": 5000,
            "counterparty": "u2",
            "channel": "MOBILE"
        }
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["decision"] == "ALLOW"
    mock_db.save_alert.assert_not_called()

@patch("app.api.routes.redis_store")
@patch("app.api.routes.db")
def test_screen_transaction_block(mock_db, mock_redis):
    # Setup mock to return high velocity (exceeds count_1h)
    mock_redis.get_velocity.return_value = {
        "count_1h": 15,  # > 10 triggers BLOCK
        "volume_1h_minor": 6000000,
        "count_24h": 20,
        "unique_counterparties_1h": 2,
        "agent_float_minor": 100000,
        "agent_float_ceiling_minor": 200000
    }

    response = client.post(
        "/fraud/screen",
        json={
            "user_id": "u1",
            "type": "P2P",
            "amount_minor": 5000,
            "counterparty": "txn-123",
            "channel": "MOBILE"
        }
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["decision"] == "BLOCK"
    assert "HIGH_VELOCITY_1H" in data["rules_hit"]
    
    mock_db.save_alert.assert_called_once_with(
        transaction_id="txn-123",
        user_id="u1",
        risk_score=0.7,
        rules_hit=["HIGH_VELOCITY_1H", "HIGH_VOLUME_1H"],
        decision="BLOCK"
    )

@patch("app.api.routes.db")
def test_list_alerts(mock_db):
    mock_db.get_open_alerts.return_value = [
        {
            "alert_id": "a1",
            "severity": "HIGH",
            "rule": "VELOCITY_1H",
            "transaction_id": "txn1",
            "status": "OPEN"
        }
    ]

    response = client.get("/fraud/alerts?limit=10")
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["alert_id"] == "a1"
    
@patch("app.api.routes.db")
def test_disposition_alert(mock_db):
    response = client.post(
        "/fraud/alerts/a1/disposition",
        json={"disposition": "CLEAR", "note": "False positive"},
        headers={"X-User-ID": "admin1"}
    )
    assert response.status_code == 200
    assert response.json()["status"] == "processed"
    
    mock_db.update_alert_disposition.assert_called_once_with(
        alert_id="a1",
        disposition="CLEAR",
        note="False positive",
        actor_id="admin1"
    )

def test_disposition_alert_invalid():
    response = client.post(
        "/fraud/alerts/a1/disposition",
        json={"disposition": "UNKNOWN", "note": "test"}
    )
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "INVALID_DISPOSITION"
