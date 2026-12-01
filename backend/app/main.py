import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from . import models  # noqa: F401 - registered before create_all
from .config import settings
from .db import Base, engine
from .routers import chat, payments, pilgrimage, recommend, subscribe
from .services import stripe_service

# Make dev-mode emails and lore fallbacks visible in `docker compose logs backend`.
g13_log = logging.getLogger("g13")
g13_log.setLevel(logging.INFO)
if not g13_log.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(levelname)s %(name)s: %(message)s"))
    g13_log.addHandler(handler)
g13_log.propagate = False


def _ensure_order_columns() -> None:
    """Safely migrate existing PostgreSQL `orders` table when upgrading from MVP schema."""
    alterations = (
        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS category VARCHAR(30) DEFAULT 'edition'",
        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS currency VARCHAR(10) DEFAULT 'usd'",
        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_provider VARCHAR(20) DEFAULT 'demo'",
        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS stripe_session_id VARCHAR(128)",
        "ALTER TABLE orders ADD COLUMN IF NOT EXISTS stripe_payment_intent_id VARCHAR(128)",
    )
    if engine.dialect.name != "postgresql":
        return
    with engine.begin() as connection:
        for stmt in alterations:
            connection.execute(text(stmt))


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _ensure_order_columns()
    yield


app = FastAPI(
    title="G13 Promo API",
    description="G13 backend: Stripe checkout, Pilgrimage ML survival predictor, OpenRouter lore chat, TF-IDF squad matcher.",
    version="0.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.CORS_ORIGINS.split(",")],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(subscribe.router)
app.include_router(payments.router)
app.include_router(chat.router)
app.include_router(recommend.router)
app.include_router(pilgrimage.router)


@app.get("/api/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception as exc:  # noqa: BLE001
        return JSONResponse(
            status_code=503,
            content={
                "status": "degraded",
                "database": f"unavailable: {exc}",
                "stripe_mode": stripe_service.active_mode(),
                "pilgrimage_ml": "ready",
            },
        )
    return {
        "status": "ok",
        "database": "connected",
        "ai_model": settings.OPENROUTER_MODEL,
        "ai_key_present": bool(settings.OPENROUTER_API_KEY),
        "mail_mode": "dev-log" if settings.MAIL_DEV_MODE else "smtp",
        "stripe_mode": stripe_service.active_mode(),
        "pilgrimage_ml": "ready",
    }
