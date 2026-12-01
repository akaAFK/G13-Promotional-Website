"""Backwards-compatible shim re-exporting Stripe demo helpers from stripe_service."""

from .stripe_service import (
    CATALOG,
    TEST_CARD,
    card_is_valid,
    demo_checkout_url,
    price_for,
)

EDITIONS = {code: meta["amount_cents"] for code, meta in CATALOG.items()}


def checkout_url(order_id: str, edition: str, amount_cents: int) -> str:
    return demo_checkout_url(
        order_id=order_id,
        edition=edition,
        amount_cents=amount_cents,
        session_id=f"cs_test_demo_{order_id[:12]}",
    )


__all__ = ["EDITIONS", "TEST_CARD", "card_is_valid", "checkout_url", "price_for"]
