"""Inference service for The Pilgrimage survival predictor (scikit-learn + explainability)."""

from __future__ import annotations

from functools import lru_cache
from typing import Any

import joblib
import numpy as np

from .pilgrimage_data import (
    FEATURE_COLUMNS,
    FOCUS_OPTIONS,
    OUTCOME_LABELS,
    ROUTE_CATALOG,
    SQUAD_PROFILES,
    TACTIC_CATALOG,
    THREAT_CATALOG,
    aggregate_squad_profile,
)
from .train_pilgrimage import BUNDLE_PATH, train_and_save


@lru_cache(maxsize=1)
def get_model_bundle() -> dict[str, Any]:
    if not BUNDLE_PATH.exists():
        train_and_save(regenerate=False)
    return joblib.load(BUNDLE_PATH)


def _explain_factors(
    feats: dict[str, Any],
    tactic: str,
    route: str,
    threat: str,
) -> list[dict[str, Any]]:
    """Build deterministic tactical factor drivers explaining the ML forecast."""
    factors: list[dict[str, Any]] = []
    members = set(feats["members"])
    eng = float(feats["engineering"])
    magic = float(feats["magic"])
    stealth = float(feats["stealth"])
    noise = float(feats["noise"])
    supply = float(feats["supply_reserve"])
    ruthless = float(feats["ruthlessness"])

    if tactic == "stealth":
        if "kevin" in members and noise <= 56:
            factors.append({"label": "Kevin scouts traps & silent lanes", "delta": "+12%", "tone": "positive"})
        if "dusya" in members and route != "slaver_convoy":
            factors.append({"label": "Grandma Dusya's fire chaos draws patrols", "delta": "-10%", "tone": "risk"})
        if noise >= 68:
            factors.append({"label": "Heavy boots & noisy gear compromise cover", "delta": "-9%", "tone": "risk"})

    if threat == "traps":
        if "tim" in members or eng >= 68:
            factors.append({"label": "Tim's field engineering disarms steam traps", "delta": "+11%", "tone": "positive"})
        else:
            factors.append({"label": "Low engineering leaves boiler mines lethal", "delta": "-12%", "tone": "risk"})

    if threat == "adaptive_armor":
        if "pistachio" in members or magic >= 68:
            factors.append({"label": "Pistachio's crystal arcana cracks adaptive plates", "delta": "+10%", "tone": "positive"})
        elif tactic == "assault":
            factors.append({"label": "Adaptive patrols counter pure melee assault", "delta": "-14%", "tone": "risk"})

    if tactic == "extortion":
        if "pete" in members and route == "ash_settlements":
            factors.append({"label": "Pete leverages trade & intimidation in settlements", "delta": "+11%", "tone": "positive"})
        if supply < 35:
            factors.append({"label": "Thin supplies weaken bargaining leverage", "delta": "-11%", "tone": "risk"})

    if "tim" in members and "dusya" in members:
        factors.append({"label": "Tim + Dusya steam-ignition combo", "delta": "+6%", "tone": "positive"})

    if "captain" in members and tactic in ("assault", "vigilante"):
        factors.append({"label": "Captain improvises room weapons & finishing strikes", "delta": "+7%", "tone": "positive"})

    if tactic == "vigilante" and ruthless >= 65:
        factors.append({"label": "Brutal self-made justice breaks outpost morale", "delta": "+8%", "tone": "positive"})
    elif tactic == "vigilante" and ruthless < 40:
        factors.append({"label": "Hesitation undermines vigilante intimidation", "delta": "-8%", "tone": "risk"})

    if len(members) == 1:
        factors.append({"label": "Lone operative lacks flank support", "delta": "-18%", "tone": "risk"})
    elif len(members) >= 5 and supply < 45:
        factors.append({"label": "Large squad drains scarce cavern rations", "delta": "-7%", "tone": "risk"})

    if supply >= 70:
        factors.append({"label": "Deep scrap, bandages & crystal reserves", "delta": "+7%", "tone": "positive"})

    if not factors:
        factors.append({"label": "Balanced crew footing across surface perils", "delta": "+4%", "tone": "positive"})

    return factors[:5]


def _build_stage_log(
    feats: dict[str, Any],
    tactic: str,
    route: str,
    threat: str,
    survival_prob: float,
    outcome_code: str,
) -> list[dict[str, str]]:
    members = set(feats["members"])
    route_label = ROUTE_CATALOG[route]["label"]
    tactic_label = TACTIC_CATALOG[tactic]["label"]
    threat_label = THREAT_CATALOG[threat]["label"]

    if "kevin" in members and tactic == "stealth":
        s1_detail = "Kevin slips ahead of the lantern line, marking rusted grates and silencing the outer sentry."
    elif "tim" in members:
        s1_detail = "Tim rigs a scrap pressure bypass on the shaft gate, opening a side crawl into the dark."
    elif "captain" in members:
        s1_detail = "The Captain kicks through the rusted bulkhead and forces the pace before the air clears."
    else:
        s1_detail = "The crew climbs out of the old sanctuary shaft with weapons drawn and oil lamps shuttered."

    if threat == "adaptive_armor" and ("pistachio" in members or "tim" in members):
        s2_detail = (
            f"{threat_label} close in along {route_label}. "
            f"{'Pistachio' if 'pistachio' in members else 'Tim'} shatters their helmeted formation with crystal and blast charges."
        )
    elif threat == "traps" and "tim" in members:
        s2_detail = f"Facing {threat_label} in {route_label}, Tim salvages tripwire valves into improvised molotovs."
    elif tactic == "extortion" and "pete" in members:
        s2_detail = f"Pete slams his greatsword onto the barter table in {route_label}, forcing smugglers to yield safe passage."
    elif "dusya" in members:
        s2_detail = f"Under {tactic_label}, Grandma Dusya turns {route_label} into an inferno, scattering {threat_label.lower()}."
    else:
        s2_detail = f"Clashing with {threat_label.lower()} along {route_label} under {tactic_label.lower()}, every broken bottle and blade counts."

    if outcome_code == "BREAKTHROUGH":
        s3_status = "SUCCESS"
        s3_detail = f"Breach secured ({survival_prob:.0f}% survival). Salvage recovered and crew cohesion intact for the deeper surface."
    elif outcome_code == "BLOODY_SURVIVAL":
        s3_status = "COSTLY"
        s3_detail = f"Scraped through ({survival_prob:.0f}% survival). Wounds need stitching and mercy stayed buried behind you."
    elif outcome_code == "CRIPPLED_RETREAT":
        s3_status = "CRITICAL"
        s3_detail = f"Pinned under crossfire ({survival_prob:.0f}% survival). The crew drags casualties back toward the lower tunnels."
    else:
        s3_status = "FAILED"
        s3_detail = f"Overwhelmed ({survival_prob:.0f}% survival). Surface patrols and traps seal the exit above the sanctuary."

    return [
        {"stage": "01 / ASCENT", "title": "LEAVING THE SANCTUARY", "status": "CLEARED", "detail": s1_detail},
        {"stage": "02 / CONTACT", "title": route_label.upper(), "status": "ENGAGED", "detail": s2_detail},
        {"stage": "03 / VERDICT", "title": OUTCOME_LABELS[outcome_code]["title"], "status": s3_status, "detail": s3_detail},
    ]


def predict_pilgrimage(payload: dict[str, Any]) -> dict[str, Any]:
    """Run ML survival prediction for a configured Pilgrimage expedition."""
    tactic = str(payload.get("tactic", "assault")).lower()
    if tactic not in TACTIC_CATALOG:
        tactic = "assault"

    route = str(payload.get("route", "ash_settlements")).lower()
    if route not in ROUTE_CATALOG:
        route = "ash_settlements"

    threat = str(payload.get("threat", "patrols")).lower()
    if threat not in THREAT_CATALOG:
        threat = "patrols"

    focus = str(payload.get("focus", "balanced")).lower()
    if focus not in FOCUS_OPTIONS:
        focus = "balanced"

    supply = float(payload.get("supply_reserve", 60))
    ruthless = float(payload.get("ruthlessness", 55))
    members = payload.get("members") or ["captain", "tim", "kevin"]

    feats = aggregate_squad_profile(members, focus, supply, ruthless)
    row_dict = {col: feats[col] for col in FEATURE_COLUMNS if col not in ("tactic", "route", "threat")}
    row_dict["tactic"] = tactic
    row_dict["route"] = route
    row_dict["threat"] = threat

    bundle = get_model_bundle()
    vec = bundle["vectorizer"]
    x_mat = vec.transform([row_dict])

    survival_prob = float(np.clip(bundle["survival_reg"].predict(x_mat)[0], 2.0, 97.0))
    injury_risk = float(np.clip(bundle["injury_reg"].predict(x_mat)[0], 4.0, 96.0))
    loss_risk = float(np.clip(bundle["loss_reg"].predict(x_mat)[0], 2.0, 95.0))

    class_probs_arr = bundle["outcome_clf"].predict_proba(x_mat)[0]
    classes = bundle["classes"]
    class_probs = {cls: round(float(prob) * 100.0, 1) for cls, prob in zip(classes, class_probs_arr)}

    if survival_prob >= 74.0:
        outcome_code = "BREAKTHROUGH"
    elif survival_prob >= 52.0:
        outcome_code = "BLOODY_SURVIVAL"
    elif survival_prob >= 30.0:
        outcome_code = "CRIPPLED_RETREAT"
    else:
        outcome_code = "WIPEOUT"

    outcome_meta = OUTCOME_LABELS[outcome_code]
    factors = _explain_factors(feats, tactic, route, threat)
    stages = _build_stage_log(feats, tactic, route, threat, survival_prob, outcome_code)

    return {
        "survival_probability": round(survival_prob, 1),
        "injury_risk": round(injury_risk, 1),
        "loss_risk": round(loss_risk, 1),
        "verdict_code": outcome_code,
        "verdict_title": outcome_meta["title"],
        "verdict_summary": outcome_meta["summary"],
        "class_probabilities": class_probs,
        "squad": {
            "members": [SQUAD_PROFILES[m] for m in feats["members"]],
            "stats": {
                "melee": feats["melee"],
                "engineering": feats["engineering"],
                "stealth": feats["stealth"],
                "magic": feats["magic"],
                "logistics": feats["logistics"],
                "noise": feats["noise"],
            },
        },
        "factors": factors,
        "stages": stages,
        "model_info": {
            "source": "scikit-learn-api",
            "metrics": bundle["metrics"],
        },
    }
