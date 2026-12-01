import logging
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import models
from ..db import get_db
from ..schemas import PilgrimageIn, PilgrimageOut
from ..services.pilgrimage_service import get_simulator_options, run_prediction

router = APIRouter(prefix="/api/pilgrimage", tags=["ml-pilgrimage"])
log = logging.getLogger("g13.pilgrimage")


@router.get("/options")
def pilgrimage_options() -> dict[str, Any]:
    return get_simulator_options()


@router.post("/predict", response_model=PilgrimageOut)
def predict_expedition(payload: PilgrimageIn, db: Session = Depends(get_db)) -> PilgrimageOut:
    prediction = run_prediction(payload.model_dump())
    try:
        record = models.PilgrimageSimulation(
            members_csv=",".join(m["id"] for m in prediction["squad"]["members"]),
            tactic=payload.tactic,
            route=payload.route,
            threat=payload.threat,
            survival_probability=prediction["survival_probability"],
            verdict_code=prediction["verdict_code"],
        )
        db.add(record)
        db.commit()
    except Exception as exc:  # noqa: BLE001 - prediction must not fail if DB logging is unavailable
        db.rollback()
        log.warning("Could not persist simulation log: %s", exc)
    return PilgrimageOut(**prediction)
