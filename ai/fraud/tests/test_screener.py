import pytest
from unittest.mock import patch

from app.domain.rules import RulesContext, RulesResult
from app.domain.screener import screen, ScreenResult

@patch("app.domain.screener.run_rules")
@patch("app.domain.screener.detector.score")
def test_screen_rules_block(mock_score, mock_run_rules):
    # Setup mock to return BLOCK from rules
    mock_run_rules.return_value = RulesResult(
        decision="BLOCK",
        risk_score=1.0,
        rules_hit=["HIGH_VELOCITY_1H"]
    )

    ctx = RulesContext(
        user_id="u1",
        txn_type="P2P",
        amount_minor=1000,
        counterparty_id="u2",
        channel="MOBILE",
        count_1h=20,
        volume_1h_minor=1000,
        count_24h=25,
        unique_counterparties_1h=2,
        agent_float_minor=0,
        agent_float_ceiling_minor=0
    )

    result = screen(ctx)

    assert result.decision == "BLOCK"
    assert result.risk_score == 1.0
    assert "HIGH_VELOCITY_1H" in result.rules_hit
    # If rules block, anomaly detector should not be called
    mock_score.assert_not_called()

@patch("app.domain.screener.run_rules")
@patch("app.domain.screener.detector.score")
def test_screen_rules_allow_anomaly_escalates(mock_score, mock_run_rules):
    # Setup mock to return ALLOW from rules
    mock_run_rules.return_value = RulesResult(
        decision="ALLOW",
        risk_score=0.1,
        rules_hit=[]
    )
    
    # Anomaly detector returns high score (0.8)
    # Blend: 0.6 * 0.1 + 0.4 * 0.8 = 0.06 + 0.32 = 0.38
    # 0.38 >= 0.3, so it should escalate to REVIEW
    mock_score.return_value = 0.8

    ctx = RulesContext(
        user_id="u1",
        txn_type="P2P",
        amount_minor=1000,
        counterparty_id="u2",
        channel="MOBILE",
        count_1h=2,
        volume_1h_minor=1000,
        count_24h=5,
        unique_counterparties_1h=1,
        agent_float_minor=0,
        agent_float_ceiling_minor=0
    )

    result = screen(ctx)

    assert result.decision == "REVIEW"
    assert abs(result.risk_score - 0.38) < 0.001
    mock_score.assert_called_once()

@patch("app.domain.screener.run_rules")
@patch("app.domain.screener.detector.score")
def test_screen_rules_allow_anomaly_blocks(mock_score, mock_run_rules):
    # Setup mock to return ALLOW from rules, but risk score is 0.2
    mock_run_rules.return_value = RulesResult(
        decision="ALLOW",
        risk_score=0.6,  # Base rules risk is relatively high
        rules_hit=[]
    )
    
    # Anomaly detector returns extremely high score (0.9)
    # Blend: 0.6 * 0.6 + 0.4 * 0.9 = 0.36 + 0.36 = 0.72
    # 0.72 >= 0.7, so it should escalate to BLOCK
    mock_score.return_value = 0.9

    ctx = RulesContext(
        user_id="u1",
        txn_type="P2P",
        amount_minor=1000,
        counterparty_id="u2",
        channel="MOBILE",
        count_1h=2,
        volume_1h_minor=1000,
        count_24h=5,
        unique_counterparties_1h=1,
        agent_float_minor=0,
        agent_float_ceiling_minor=0
    )

    result = screen(ctx)

    assert result.decision == "BLOCK"
    assert abs(result.risk_score - 0.72) < 0.001

@patch("app.domain.screener.run_rules")
@patch("app.domain.screener.detector.score")
def test_screen_rules_allow_no_anomaly_model(mock_score, mock_run_rules):
    # Setup mock to return ALLOW from rules
    mock_run_rules.return_value = RulesResult(
        decision="ALLOW",
        risk_score=0.1,
        rules_hit=[]
    )
    
    # Anomaly detector is not loaded (returns None)
    mock_score.return_value = None

    ctx = RulesContext(
        user_id="u1",
        txn_type="P2P",
        amount_minor=1000,
        counterparty_id="u2",
        channel="MOBILE",
        count_1h=2,
        volume_1h_minor=1000,
        count_24h=5,
        unique_counterparties_1h=1,
        agent_float_minor=0,
        agent_float_ceiling_minor=0
    )

    result = screen(ctx)

    assert result.decision == "ALLOW"
    assert result.risk_score == 0.1
    mock_score.assert_called_once()
