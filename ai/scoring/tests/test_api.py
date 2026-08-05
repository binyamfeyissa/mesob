import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock

from app.main import app

client = TestClient(app)

@patch("app.api.routes.redis_store")
@patch("app.api.routes.db")
def test_score_user_cached(mock_db, mock_redis):
    # Setup mock to return a cached score
    mock_db.get_latest_score.return_value = {
        "score_id": "cache-123",
        "score": 600,
        "tier": "BRONZE",
        "ceiling_minor": 50000,
        "model_ver": "rules-v1",
        "source": "RULES",
        "factors": [{"feature": "history", "contribution": 100}]
    }

    response = client.post(
        "/scoring/score",
        json={"user_id": "u1", "force_recompute": False}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["score_id"] == "cache-123"
    assert data["score"] == 600
    
    mock_db.get_latest_score.assert_called_once_with("u1")
    # Redis should not be called if cached score is used and force_recompute is False
    mock_redis.get_features.assert_not_called()

@patch("app.api.routes.redis_store")
@patch("app.api.routes.db")
def test_score_user_recompute(mock_db, mock_redis):
    # Setup mock to simulate missing cache or forced recompute
    mock_db.get_latest_score.return_value = None
    
    # Return some features from redis
    mock_redis.get_features.return_value = {
        "months_active": 10,
        "iqub_cycles_completed": 2,
        "iqub_cycles_missed": 0,
        "avg_monthly_balance_minor": 100000,
        "prior_loan_repaid": True,
        "prior_loan_defaulted": False
    }

    mock_db.save_score.return_value = "new-score-123"

    response = client.post(
        "/scoring/score",
        json={"user_id": "u1", "force_recompute": True}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["score_id"] == "new-score-123"
    # Should get a valid score based on features (base 300 + 50 tenure + 200 Iqub + 20 balance + 200 repaid = 770)
    assert data["score"] == 770
    assert data["tier"] == "A"
    
    mock_redis.get_features.assert_called_once_with("u1")
    mock_db.save_score.assert_called_once()

@patch("app.api.routes.redis_store")
@patch("app.api.routes.db")
def test_score_user_insufficient_history(mock_db, mock_redis):
    # Setup mock to return empty features (less than 1 months active causes InsufficientHistoryError)
    mock_db.get_latest_score.return_value = None
    mock_redis.get_features.return_value = {
        "months_active": 0,
        "iqub_cycles_completed": 0
    }

    response = client.post(
        "/scoring/score",
        json={"user_id": "u1", "force_recompute": True}
    )
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "INSUFFICIENT_HISTORY"

def test_list_models():
    response = client.get("/scoring/models")
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["version"] == "rules-v1"

def test_promote_model():
    # Test successful promotion
    response = client.post(
        "/scoring/models/v2/promote",
        json={"canary_pct": 10, "second_authoriser_id": "admin-1"}
    )
    assert response.status_code == 200
    assert response.json()["status"] == "promoted"
    
    # Test missing authoriser
    response = client.post(
        "/scoring/models/v2/promote",
        json={"canary_pct": 10, "second_authoriser_id": ""}
    )
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "MISSING_SECOND_AUTHORISER"
    
    # Test invalid canary_pct
    response = client.post(
        "/scoring/models/v2/promote",
        json={"canary_pct": 110, "second_authoriser_id": "admin-1"}
    )
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "INVALID_CANARY_PCT"
