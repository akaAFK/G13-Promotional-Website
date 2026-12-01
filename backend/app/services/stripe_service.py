"""Stripe payment integration with seamless test/demo fallback.

Supports:
1. Live/Test Stripe API via `stripe` SDK when `STRIPE_SECRET_KEY` is configured (`sk_test_...` / `sk_live_...`).
2. Local deterministic Demo Checkout Session & PaymentIntent simulator when `STRIPE_MODE=demo`
   or when no Stripe key is configured in `.env`.
"""

from __future__ import annotations

import logging
import uuid
from typing import Any
from urllib.parse import urlencode, urlparse

from ..config import settings

log = logging.getLogger("g13.stripe")

TEST_CARD = "4242424242424242"

CATALOG: dict[str, dict[str, Any]] = {
    "STANDARD": {
        "code": "STANDARD",
        "title": "Standard Edition",
        "category": "edition",
        "amount_cents": 1999,
        "currency": "usd",
        "tagline": "Digital Game + Cavern OST",
        "description": "Full digital release on Steam/Epic plus the dark magepunk soundtrack.",
    },
    "SUPPORTER": {
        "code": "SUPPORTER",
        "title": "Supporter Pack",
        "category": "support",
        "amount_cents": 3499,
        "currency": "usd",
        "tagline": "Game + Digital Lore Codex + Supporter Mark",
        "description": "Back the pilgrimage directly with annotated character dossiers and digital artbook.",
    },
    "MERCH": {
        "code": "MERCH",
        "title": "13° Below Merch Pack",
        "category": "merch",
        "amount_cents": 4999,
        "currency": "usd",
        "tagline": "Heavyweight Sanctuary Tee + Brass G13 Pin",
        "description": "Physical distressed ash-black tee and cast brass insignia from the surface trek.",
    },
    "DELUXE": {
        "code": "DELUXE",
        "title": "Deluxe Edition",
        "category": "edition",
        "amount_cents": 3999,
        "currency": "usd",
        "tagline": "Game + Lore Codex + Early Beta",
        "description": "Digital deluxe release with early surface playtest access.",
    },
    "COLLECTOR": {
        "code": "COLLECTOR",
        "title": "Collector's Pack",
        "category": "edition",
        "amount_cents": 7999,
        "currency": "usd",
        "tagline": "Game + Steel Cavern Map + Pin + Playtest",
        "description": "Full digital bundle plus etched steel map of the tunnels and Captain's enamel relic.",
    },
    "PATRON": {
        "code": "PATRON",
        "title": "Sanctuary Support Tier",
        "category": "support",
        "amount_cents": 1499,
        "currency": "usd",
        "tagline": "Direct Dev Support + Cavern Wall Credit",
        "description": "Pure project support tier to fund indie combat prototyping and playtest servers.",
    },
}

FEATURED_ORDER = ("STANDARD", "SUPPORTER", "MERCH", "COLLECTOR")


def is_real_stripe_enabled() -> bool:
    mode = (settings.STRIPE_MODE or "auto").strip().lower()
    if mode == "demo":
        return False
    key = (settings.STRIPE_SECRET_KEY or "").strip()
    has_valid_key = key.startswith(("sk_test_", "sk_live_", "rk_test_", "rk_live_")) and "..." not in key
    if mode == "stripe" and not has_valid_key:
        log.warning("STRIPE_MODE=stripe requested without a valid STRIPE_SECRET_KEY; falling back to demo mode.")
        return False
    return has_valid_key


def active_mode() -> str:
    return "stripe" if is_real_stripe_enabled() else "demo"


def item_for(edition: str) -> dict[str, Any] | None:
    return CATALOG.get(edition.strip().upper())


def price_for(edition: str) -> int | None:
    item = item_for(edition)
    return int(item["amount_cents"]) if item else None


def card_is_valid(card_number: str) -> bool:
    normalized = "".join(ch for ch in card_number if ch.isdigit())
    return normalized == TEST_CARD


def sanitize_redirect_url(candidate: str | None, fallback_template: str, order_id: str) -> str:
    """Allow safe relative paths or configured http(s) URLs; expand order/session placeholders."""
    target = fallback_template
    if candidate:
        parsed = urlparse(candidate.strip())
        if (not parsed.scheme and not parsed.netloc and candidate.strip().startswith(("./", "/"))) or (
            parsed.scheme in ("http", "https") and parsed.netloc
        ):
            target = candidate.strip()
    return target.replace("{ORDER_ID}", order_id)


def demo_checkout_url(
    order_id: str,
    edition: str,
    amount_cents: int,
    session_id: str,
    flow: str = "checkout_session",
) -> str:
    query = urlencode({
        "order_id": order_id,
        "session_id": session_id,
        "edition": edition,
        "amount": amount_cents,
        "mode": "demo",
        "flow": flow,
    })
    return f"./checkout.html?{query}"


def _load_stripe():
    import stripe  # lazy import so demo mode works even without stripe installed locally

    stripe.api_key = settings.STRIPE_SECRET_KEY.strip()
    return stripe


def create_checkout_session(
    *,
    order_id: str,
    email: str,
    item: dict[str, Any],
    flow: str = "checkout_session",
    success_url: str | None = None,
    cancel_url: str | None = None,
) -> dict[str, Any]:
    """Create either a real Stripe Checkout Session or a deterministic demo session."""
    if is_real_stripe_enabled() and flow != "payment_intent":
        stripe = _load_stripe()
        resolved_success = sanitize_redirect_url(success_url, settings.STRIPE_SUCCESS_URL, order_id)
        resolved_cancel = sanitize_redirect_url(cancel_url, settings.STRIPE_CANCEL_URL, order_id)
        session = stripe.checkout.Session.create(
            mode="payment",
            customer_email=email,
            line_items=[
                {
                    "price_data": {
                        "currency": item["currency"],
                        "product_data": {
                            "name": f"G13 — {item['title']}",
                            "description": item["description"],
                        },
                        "unit_amount": item["amount_cents"],
                    },
                    "quantity": 1,
                }
            ],
            metadata={"order_id": order_id, "edition": item["code"], "category": item["category"]},
            payment_intent_data={"metadata": {"order_id": order_id, "edition": item["code"]}},
            success_url=resolved_success,
            cancel_url=resolved_cancel,
        )
        return {
            "provider": "stripe",
            "session_id": session.id,
            "payment_intent_id": getattr(session, "payment_intent", None),
            "client_secret": None,
            "checkout_url": session.url,
        }

    session_id = f"cs_test_demo_{uuid.uuid4().hex[:18]}"
    pi_id = f"pi_test_demo_{uuid.uuid4().hex[:18]}"
    client_secret = f"{pi_id}_secret_{uuid.uuid4().hex[:12]}"
    return {
        "provider": "demo",
        "session_id": session_id,
        "payment_intent_id": pi_id,
        "client_secret": client_secret,
        "checkout_url": demo_checkout_url(
            order_id=order_id,
            edition=item["code"],
            amount_cents=item["amount_cents"],
            session_id=session_id,
            flow=flow,
        ),
    }


def create_payment_intent(*, order_id: str, email: str, item: dict[str, Any]) -> dict[str, Any]:
    """Create a real Stripe PaymentIntent or a local test PaymentIntent."""
    if is_real_stripe_enabled():
        stripe = _load_stripe()
        intent = stripe.PaymentIntent.create(
            amount=item["amount_cents"],
            currency=item["currency"],
            receipt_email=email,
            automatic_payment_methods={"enabled": True},
            metadata={"order_id": order_id, "edition": item["code"], "category": item["category"]},
        )
        return {
            "provider": "stripe",
            "payment_intent_id": intent.id,
            "client_secret": intent.client_secret,
            "publishable_key": settings.STRIPE_PUBLISHABLE_KEY,
        }

    pi_id = f"pi_test_demo_{uuid.uuid4().hex[:18]}"
    return {
        "provider": "demo",
        "payment_intent_id": pi_id,
        "client_secret": f"{pi_id}_secret_{uuid.uuid4().hex[:12]}",
        "publishable_key": settings.STRIPE_PUBLISHABLE_KEY,
    }


def retrieve_checkout_session_status(session_id: str) -> str | None:
    """Query Stripe Checkout Session payment status when verifying a live return."""
    if not is_real_stripe_enabled() or not session_id or session_id.startswith("cs_test_demo_"):
        return None
    stripe = _load_stripe()
    session = stripe.checkout.Session.retrieve(session_id)
    if getattr(session, "payment_status", None) == "paid":
        return "paid"
    if getattr(session, "status", None) == "expired":
        return "cancelled"
    return None


def retrieve_payment_intent_paid(payment_intent_id: str) -> bool:
    if not is_real_stripe_enabled() or not payment_intent_id or payment_intent_id.startswith("pi_test_demo_"):
        return False
    stripe = _load_stripe()
    intent = stripe.PaymentIntent.retrieve(payment_intent_id)
    return getattr(intent, "status", None) == "succeeded"


def construct_webhook_event(payload: bytes, signature: str | None) -> dict[str, Any]:
    """Verify and parse an incoming Stripe webhook payload."""
    stripe = _load_stripe()
    secret = (settings.STRIPE_WEBHOOK_SECRET or "").strip()
    if not secret:
        raise ValueError("STRIPE_WEBHOOK_SECRET_NOT_CONFIGURED")
    return stripe.Webhook.construct_event(payload=payload, sig_header=signature or "", secret=secret)


def public_config() -> dict[str, Any]:
    pk = (settings.STRIPE_PUBLISHABLE_KEY or "").strip()
    has_pk = pk.startswith(("pk_test_", "pk_live_")) and "..." not in pk
    return {
        "mode": active_mode(),
        "publishable_key_present": has_pk,
        "publishable_key": pk if has_pk else "",
        "webhook_secret_configured": bool((settings.STRIPE_WEBHOOK_SECRET or "").strip()),
        "catalog": [CATALOG[code] for code in FEATURED_ORDER],
    }
