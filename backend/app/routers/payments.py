import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import models
from ..db import get_db
from ..schemas import (
    CancelOrderIn,
    CheckoutIn,
    CheckoutOut,
    ConfirmIn,
    OrderOut,
    PaymentIntentIn,
    PaymentIntentOut,
)
from ..services import stripe_service
from ..services.mailer import send_receipt

router = APIRouter(prefix="/api", tags=["payments"])
log = logging.getLogger("g13.payments")


def _to_out(order: models.Order) -> OrderOut:
    return OrderOut(
        id=order.id,
        email=order.email,
        edition=order.edition,
        category=order.category,
        amount_cents=order.amount_cents,
        currency=order.currency,
        status=order.status,
        payment_provider=order.payment_provider,
        stripe_session_id=order.stripe_session_id,
        stripe_payment_intent_id=order.stripe_payment_intent_id,
        paid_at=order.paid_at.isoformat() if order.paid_at else None,
    )


def _mark_paid(db: Session, order: models.Order) -> bool:
    """Idempotently mark an order as paid; returns True when transitioned from non-paid."""
    if order.status == "paid":
        return False
    order.status = "paid"
    order.paid_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(order)
    return True


def _settle(
    db: Session,
    order_id: str,
    card_number: str,
    payment_intent_id: str | None = None,
) -> tuple[dict, bool]:
    order = db.get(models.Order, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="ORDER_NOT_FOUND")

    newly_paid = False
    if order.status != "paid":
        pi_id = payment_intent_id or order.stripe_payment_intent_id
        if order.payment_provider == "stripe" and pi_id and not pi_id.startswith("pi_test_demo_"):
            if not stripe_service.retrieve_payment_intent_paid(pi_id):
                raise HTTPException(
                    status_code=402,
                    detail="PAYMENT_NOT_CONFIRMED_BY_STRIPE",
                )
        elif not stripe_service.card_is_valid(card_number):
            order.status = "failed"
            db.commit()
            raise HTTPException(
                status_code=402,
                detail="CARD_DECLINED — USE TEST CARD 4242 4242 4242 4242",
            )
        newly_paid = _mark_paid(db, order)

    return {**_to_out(order).model_dump(), "delivery": None}, newly_paid


@router.get("/payments/config")
def payments_config() -> dict:
    return stripe_service.public_config()


def _create_order_and_session(payload: CheckoutIn, db: Session) -> CheckoutOut:
    edition = payload.edition.strip().upper()
    item = stripe_service.item_for(edition)
    if item is None:
        raise HTTPException(status_code=400, detail="UNKNOWN_EDITION")

    order = models.Order(
        email=str(payload.email).strip().lower(),
        edition=item["code"],
        category=item["category"],
        amount_cents=item["amount_cents"],
        currency=item["currency"],
        status="pending",
    )
    db.add(order)
    db.flush()

    try:
        session_data = stripe_service.create_checkout_session(
            order_id=order.id,
            email=order.email,
            item=item,
            flow=payload.flow,
            success_url=payload.success_url,
            cancel_url=payload.cancel_url,
        )
    except Exception as exc:  # noqa: BLE001
        db.rollback()
        log.error("Stripe checkout session creation failed: %s", exc)
        raise HTTPException(status_code=502, detail=f"STRIPE_CHECKOUT_ERROR: {exc}") from exc

    order.payment_provider = session_data["provider"]
    order.stripe_session_id = session_data["session_id"]
    order.stripe_payment_intent_id = session_data.get("payment_intent_id")
    db.commit()
    db.refresh(order)

    return CheckoutOut(
        order_id=order.id,
        session_id=order.stripe_session_id,
        payment_intent_id=order.stripe_payment_intent_id,
        client_secret=session_data.get("client_secret"),
        status=order.status,
        edition=order.edition,
        category=order.category,
        amount_cents=order.amount_cents,
        currency=order.currency,
        provider=order.payment_provider,
        checkout_url=session_data["checkout_url"],
    )


@router.post("/payments/checkout-session", response_model=CheckoutOut)
def create_checkout_session(payload: CheckoutIn, db: Session = Depends(get_db)) -> CheckoutOut:
    return _create_order_and_session(payload, db)


@router.post("/checkout", response_model=CheckoutOut)
def checkout(payload: CheckoutIn, db: Session = Depends(get_db)) -> CheckoutOut:
    return _create_order_and_session(payload, db)


@router.post("/payments/payment-intent", response_model=PaymentIntentOut)
def create_payment_intent(payload: PaymentIntentIn, db: Session = Depends(get_db)) -> PaymentIntentOut:
    edition = payload.edition.strip().upper()
    item = stripe_service.item_for(edition)
    if item is None:
        raise HTTPException(status_code=400, detail="UNKNOWN_EDITION")

    order = models.Order(
        email=str(payload.email).strip().lower(),
        edition=item["code"],
        category=item["category"],
        amount_cents=item["amount_cents"],
        currency=item["currency"],
        status="pending",
    )
    db.add(order)
    db.flush()

    try:
        intent = stripe_service.create_payment_intent(order_id=order.id, email=order.email, item=item)
    except Exception as exc:  # noqa: BLE001
        db.rollback()
        log.error("Stripe PaymentIntent creation failed: %s", exc)
        raise HTTPException(status_code=502, detail=f"STRIPE_INTENT_ERROR: {exc}") from exc

    order.payment_provider = intent["provider"]
    order.stripe_payment_intent_id = intent["payment_intent_id"]
    db.commit()
    db.refresh(order)

    return PaymentIntentOut(
        order_id=order.id,
        payment_intent_id=intent["payment_intent_id"],
        client_secret=intent["client_secret"],
        amount_cents=order.amount_cents,
        currency=order.currency,
        edition=order.edition,
        provider=order.payment_provider,
        publishable_key=intent.get("publishable_key", ""),
    )


@router.post("/payments/confirm")
async def confirm(payload: ConfirmIn, db: Session = Depends(get_db)) -> dict:
    result, newly_paid = _settle(db, payload.order_id, payload.card_number, payload.payment_intent_id)
    if result["status"] == "paid" and newly_paid:
        result["delivery"] = await send_receipt(result["email"], result)
    return result


@router.post("/payments/cancel", response_model=OrderOut)
def cancel_order(payload: CancelOrderIn, db: Session = Depends(get_db)) -> OrderOut:
    order = db.get(models.Order, payload.order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="ORDER_NOT_FOUND")
    if order.status in ("pending", "failed"):
        order.status = "cancelled"
        db.commit()
        db.refresh(order)
    return _to_out(order)


@router.post("/payments/webhook")
async def stripe_webhook(
    request: Request,
    stripe_signature: str | None = Header(default=None, alias="Stripe-Signature"),
    db: Session = Depends(get_db),
) -> dict:
    raw_payload = await request.body()
    try:
        event = stripe_service.construct_webhook_event(raw_payload, stripe_signature)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"INVALID_STRIPE_SIGNATURE: {exc}") from exc

    event_type = event.get("type", "")
    obj = (event.get("data") or {}).get("object") or {}
    metadata = obj.get("metadata") or {}
    order_id = metadata.get("order_id")

    order = db.get(models.Order, order_id) if order_id else None
    if order is None and obj.get("id"):
        if str(obj["id"]).startswith("cs_"):
            order = db.scalar(select(models.Order).where(models.Order.stripe_session_id == obj["id"]))
        elif str(obj["id"]).startswith("pi_"):
            order = db.scalar(select(models.Order).where(models.Order.stripe_payment_intent_id == obj["id"]))

    if order is None:
        return {"received": True, "ignored": True}

    if event_type in ("checkout.session.completed", "payment_intent.succeeded"):
        if obj.get("payment_intent"):
            order.stripe_payment_intent_id = obj["payment_intent"]
        if _mark_paid(db, order):
            await send_receipt(order.email, _to_out(order).model_dump())
    elif event_type == "payment_intent.payment_failed" and order.status != "paid":
        order.status = "failed"
        db.commit()
    elif event_type == "checkout.session.expired" and order.status == "pending":
        order.status = "cancelled"
        db.commit()

    return {"received": True, "order_id": order.id, "status": order.status}


@router.post("/payments/webhook/mock")
async def mock_webhook(payload: ConfirmIn, db: Session = Depends(get_db)) -> dict:
    """Demo settlement webhook for local Stripe test flow."""
    return await confirm(payload, db)


@router.get("/payments/session/{session_id}", response_model=OrderOut)
async def get_order_by_session(session_id: str, db: Session = Depends(get_db)) -> OrderOut:
    order = db.scalar(select(models.Order).where(models.Order.stripe_session_id == session_id))
    if order is None:
        raise HTTPException(status_code=404, detail="SESSION_NOT_FOUND")
    if order.status == "pending" and order.payment_provider == "stripe":
        remote_status = stripe_service.retrieve_checkout_session_status(session_id)
        if remote_status == "paid" and _mark_paid(db, order):
            await send_receipt(order.email, _to_out(order).model_dump())
        elif remote_status == "cancelled":
            order.status = "cancelled"
            db.commit()
            db.refresh(order)
    return _to_out(order)


@router.get("/orders/{order_id}", response_model=OrderOut)
def get_order(order_id: str, db: Session = Depends(get_db)) -> OrderOut:
    order = db.get(models.Order, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="ORDER_NOT_FOUND")
    return _to_out(order)
