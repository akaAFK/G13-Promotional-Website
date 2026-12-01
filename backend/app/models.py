import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Subscriber(Base):
    __tablename__ = "subscribers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    source: Mapped[str] = mapped_column(String(50), default="landing")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=lambda: uuid.uuid4().hex)
    email: Mapped[str] = mapped_column(String(255), index=True)
    edition: Mapped[str] = mapped_column(String(30), default="STANDARD")
    category: Mapped[str] = mapped_column(String(30), default="edition")
    amount_cents: Mapped[int] = mapped_column(Integer, default=1999)
    currency: Mapped[str] = mapped_column(String(10), default="usd")
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    payment_provider: Mapped[str] = mapped_column(String(20), default="demo")
    stripe_session_id: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    stripe_payment_intent_id: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(String(64), index=True)
    role: Mapped[str] = mapped_column(String(20))
    content: Mapped[str] = mapped_column(String(4000))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PilgrimageSimulation(Base):
    __tablename__ = "pilgrimage_simulations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    members_csv: Mapped[str] = mapped_column(String(120))
    tactic: Mapped[str] = mapped_column(String(30), index=True)
    route: Mapped[str] = mapped_column(String(40), index=True)
    threat: Mapped[str] = mapped_column(String(40))
    survival_probability: Mapped[float] = mapped_column(Float)
    verdict_code: Mapped[str] = mapped_column(String(32))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
