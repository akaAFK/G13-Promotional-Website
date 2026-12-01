from typing import Any

from pydantic import BaseModel, EmailStr, Field


class SubscribeIn(BaseModel):
    email: EmailStr
    source: str = Field(default="landing", max_length=50)


class SubscribeOut(BaseModel):
    ok: bool
    already_subscribed: bool = False
    delivery: str = "dev"


class CheckoutIn(BaseModel):
    email: EmailStr
    edition: str = Field(default="STANDARD", max_length=30)
    flow: str = Field(default="checkout_session", max_length=30)
    success_url: str | None = Field(default=None, max_length=400)
    cancel_url: str | None = Field(default=None, max_length=400)


class CheckoutOut(BaseModel):
    order_id: str
    session_id: str | None = None
    payment_intent_id: str | None = None
    client_secret: str | None = None
    status: str
    edition: str
    category: str = "edition"
    amount_cents: int
    currency: str = "usd"
    provider: str = "demo"
    checkout_url: str


class PaymentIntentIn(BaseModel):
    email: EmailStr
    edition: str = Field(default="STANDARD", max_length=30)


class PaymentIntentOut(BaseModel):
    order_id: str
    payment_intent_id: str
    client_secret: str
    amount_cents: int
    currency: str = "usd"
    edition: str
    provider: str = "demo"
    publishable_key: str = ""


class ConfirmIn(BaseModel):
    order_id: str
    card_number: str = Field(default="4242 4242 4242 4242", max_length=32)
    payment_intent_id: str | None = Field(default=None, max_length=128)


class CancelOrderIn(BaseModel):
    order_id: str


class OrderOut(BaseModel):
    id: str
    email: str
    edition: str
    category: str = "edition"
    amount_cents: int
    currency: str = "usd"
    status: str
    payment_provider: str = "demo"
    stripe_session_id: str | None = None
    stripe_payment_intent_id: str | None = None
    paid_at: str | None = None


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    history: list[dict[str, str]] = Field(default_factory=list, max_length=12)
    session_id: str = Field(default="anon", max_length=64)


class RecommendIn(BaseModel):
    interests: str = Field(default="", max_length=1000)
    top_k: int = Field(default=2, ge=1, le=6)


class RecommendOut(BaseModel):
    results: list[dict[str, Any]]


class PilgrimageIn(BaseModel):
    members: list[str] = Field(default_factory=lambda: ["captain", "tim", "kevin"], min_length=1, max_length=6)
    tactic: str = Field(default="assault", max_length=30)
    route: str = Field(default="ash_settlements", max_length=40)
    threat: str = Field(default="patrols", max_length=40)
    focus: str = Field(default="balanced", max_length=30)
    supply_reserve: int = Field(default=60, ge=0, le=100)
    ruthlessness: int = Field(default=55, ge=0, le=100)


class PilgrimageOut(BaseModel):
    survival_probability: float
    injury_risk: float
    loss_risk: float
    verdict_code: str
    verdict_title: str
    verdict_summary: str
    class_probabilities: dict[str, float]
    squad: dict[str, Any]
    factors: list[dict[str, Any]]
    stages: list[dict[str, str]]
    model_info: dict[str, Any]
