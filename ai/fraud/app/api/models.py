from pydantic import BaseModel, Field
from typing import List, Optional, Literal


class ScreenRequest(BaseModel):
    user_id: str
    type: Literal["P2P", "MERCHANT", "BILL", "CASH_IN", "CASH_OUT"]
    amount_minor: int = Field(gt=0, description="Transaction amount must be positive")
    counterparty: str
    channel: Literal["APP", "USSD", "AGENT"]


class ScreenResponse(BaseModel):
    decision: Literal["ALLOW", "REVIEW", "BLOCK"]
    risk_score: float
    rules_hit: List[str]


class AlertRecord(BaseModel):
    alert_id: str
    severity: str
    rule: str
    transaction_id: str
    status: str


class DispositionRequest(BaseModel):
    disposition: Literal["CLEAR", "CONFIRM", "ESCALATE_SAR"]
    note: str
