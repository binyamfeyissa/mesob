from unittest.mock import patch

from app.consumers.iqub import handle_iqub_contribution_recorded, handle_iqub_contribution_missed
from app.consumers.labels import handle_loan_repaid, handle_loan_defaulted
from app.consumers.transaction import handle_transaction_posted


@patch("app.consumers.iqub.get_features")
@patch("app.consumers.iqub.set_features")
def test_iqub_contribution_recorded(mock_set, mock_get):
    mock_get.return_value = {"iqub_total": 5, "iqub_on_time": 4}
    
    handle_iqub_contribution_recorded({"user_id": "u1"})
    
    mock_set.assert_called_once_with("u1", {
        "iqub_total": 6,
        "iqub_on_time": 5,
        "iqub_punctuality": round(5 / 6, 4)
    })

@patch("app.consumers.iqub.get_features")
@patch("app.consumers.iqub.set_features")
def test_iqub_contribution_missed(mock_set, mock_get):
    mock_get.return_value = {"iqub_total": 5, "iqub_on_time": 4}
    
    handle_iqub_contribution_missed({"user_id": "u1"})
    
    mock_set.assert_called_once_with("u1", {
        "iqub_total": 6,
        "iqub_on_time": 4,
        "iqub_punctuality": round(4 / 6, 4)
    })

@patch("app.consumers.labels._record_label")
@patch("app.infra.redis_store.get_features")
@patch("app.infra.redis_store.set_features")
def test_loan_repaid(mock_set, mock_get, mock_record):
    mock_get.return_value = {"prior_loan_repaid": 1}
    
    handle_loan_repaid({"user_id": "u1"})
    
    mock_set.assert_called_once_with("u1", {"prior_loan_repaid": 2})
    mock_record.assert_called_once_with("u1", "REPAID")

@patch("app.consumers.labels._record_label")
@patch("app.infra.redis_store.get_features")
@patch("app.infra.redis_store.set_features")
def test_loan_defaulted(mock_set, mock_get, mock_record):
    mock_get.return_value = {"prior_loan_defaulted": 0}
    
    handle_loan_defaulted({"user_id": "u1"})
    
    mock_set.assert_called_once_with("u1", {"prior_loan_defaulted": 1})
    mock_record.assert_called_once_with("u1", "DEFAULTED")

@patch("app.consumers.transaction.get_features")
@patch("app.consumers.transaction.set_features")
def test_transaction_posted_credit(mock_set, mock_get):
    mock_get.return_value = {"transaction_frequency": 10, "savings_velocity_minor": 5000}
    
    handle_transaction_posted({"user_id": "u1", "amount_minor": 1000, "direction": "C"})
    
    mock_set.assert_called_once_with("u1", {
        "transaction_frequency": 11,
        "savings_velocity_minor": 6000
    })

@patch("app.consumers.transaction.get_features")
@patch("app.consumers.transaction.set_features")
def test_transaction_posted_debit(mock_set, mock_get):
    mock_get.return_value = {"transaction_frequency": 10, "savings_velocity_minor": 5000}
    
    handle_transaction_posted({"user_id": "u1", "amount_minor": 1000, "direction": "D"})
    
    mock_set.assert_called_once_with("u1", {
        "transaction_frequency": 11,
        "savings_velocity_minor": 5000
    })
