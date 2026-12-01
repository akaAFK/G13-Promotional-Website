"""Canonical G13 domain profiles and deterministic dataset generator for The Pilgrimage simulator."""

from __future__ import annotations

import csv
import random
from pathlib import Path
from typing import Any

DATA_DIR = Path(__file__).resolve().parent / "data"
DATASET_PATH = DATA_DIR / "pilgrimage_dataset.csv"

SQUAD_PROFILES: dict[str, dict[str, Any]] = {
    "captain": {
        "id": "captain",
        "name": "The Captain",
        "role": "Brawler / Lead",
        "specialty": "Dirty hand-to-hand, dodges, improvised weapons, spark of raw magic",
        "melee": 9,
        "engineering": 3,
        "stealth": 5,
        "magic": 3,
        "logistics": 6,
        "noise": 6,
    },
    "tim": {
        "id": "tim",
        "name": "Tim",
        "role": "Engineer / Tactician",
        "specialty": "Field carpentry, steam mechanisms, scrap artifacts, molotovs & grenades",
        "melee": 4,
        "engineering": 10,
        "stealth": 6,
        "magic": 5,
        "logistics": 6,
        "noise": 5,
    },
    "pistachio": {
        "id": "pistachio",
        "name": "Pistachio",
        "role": "Fallen Noble / Mage",
        "specialty": "Ranged spells, crystal processor calibration, corpse & tech dissection",
        "melee": 3,
        "engineering": 7,
        "stealth": 5,
        "magic": 10,
        "logistics": 4,
        "noise": 4,
    },
    "kevin": {
        "id": "kevin",
        "name": "Kevin",
        "role": "Scout / Saboteur",
        "specialty": "Silent knife & bow strikes, sabotage, demolition charges, recon",
        "melee": 6,
        "engineering": 5,
        "stealth": 10,
        "magic": 2,
        "logistics": 5,
        "noise": 1,
    },
    "pete": {
        "id": "pete",
        "name": "Pete",
        "role": "Heavy / Quartermaster",
        "specialty": "Two-handed greatsword, trade & supplies, loud morale & tactical anchor",
        "melee": 9,
        "engineering": 3,
        "stealth": 2,
        "magic": 1,
        "logistics": 10,
        "noise": 8,
    },
    "dusya": {
        "id": "dusya",
        "name": "Grandma Dusya",
        "role": "Pyromancer / Steam Vet",
        "specialty": "Fearless arson, volatile fire magic, old-school steam boiler instincts",
        "melee": 4,
        "engineering": 6,
        "stealth": 2,
        "magic": 10,
        "logistics": 5,
        "noise": 9,
    },
}

CHARACTER_ORDER = list(SQUAD_PROFILES.keys())

TACTIC_CATALOG: dict[str, dict[str, str]] = {
    "assault": {
        "id": "assault",
        "label": "Open Assault",
        "summary": "Aggressive frontal breach using steel, fire, and improvised room weapons.",
    },
    "stealth": {
        "id": "stealth",
        "label": "Stealth & Sabotage",
        "summary": "Bypass outer patrols, disarm tripwires, and strike vital targets unseen.",
    },
    "extortion": {
        "id": "extortion",
        "label": "Extortion & Deals",
        "summary": "Leverage hostages, scrap trade, and fear to buy safe passage.",
    },
    "vigilante": {
        "id": "vigilante",
        "label": "Brutal Justice",
        "summary": "Cold-blooded executions and interrogation to break morale before reinforcement.",
    },
}

ROUTE_CATALOG: dict[str, dict[str, Any]] = {
    "cavern_exit": {
        "id": "cavern_exit",
        "label": "Sanctuary Breach",
        "subtitle": "Subterranean tunnels & rusted steam gates",
        "base_survival": 68.0,
        "base_injury": 28.0,
    },
    "ash_settlements": {
        "id": "ash_settlements",
        "label": "Ash Settlements",
        "subtitle": "Lawless surface outposts & blood markets",
        "base_survival": 60.0,
        "base_injury": 35.0,
    },
    "steam_viaduct": {
        "id": "steam_viaduct",
        "label": "Steam Viaduct",
        "subtitle": "Pressurized catwalks, mines & crossfire",
        "base_survival": 52.0,
        "base_injury": 44.0,
    },
    "slaver_convoy": {
        "id": "slaver_convoy",
        "label": "Slaver & Corp Convoy",
        "subtitle": "Armored hunters & adaptive enforcers",
        "base_survival": 45.0,
        "base_injury": 51.0,
    },
}

THREAT_CATALOG: dict[str, dict[str, str]] = {
    "patrols": {
        "id": "patrols",
        "label": "Armed Patrols",
        "summary": "Disciplined squads sweeping chokepoints with lanterns and blades.",
    },
    "traps": {
        "id": "traps",
        "label": "Steam Traps & Mines",
        "summary": "Boiler tripwires, toxic vents, and rigged cavern barricades.",
    },
    "slavers": {
        "id": "slavers",
        "label": "Slaver Raiders",
        "summary": "Opportunists hunting surface orphans alive for the flesh trade.",
    },
    "adaptive_armor": {
        "id": "adaptive_armor",
        "label": "Adaptive Enforcers",
        "summary": "Armored veterans wearing helmets and shields tuned to past raids.",
    },
}

FOCUS_OPTIONS: dict[str, str] = {
    "balanced": "Balanced Preparation",
    "melee": "Close-Quarters Aggression",
    "engineering": "Explosives & Field Engineering",
    "stealth": "Recon & Silent Entry",
    "magic": "Crystal & Fire Arcana",
    "logistics": "Supplies & Barter Reserves",
}

OUTCOME_LABELS: dict[str, dict[str, str]] = {
    "BREAKTHROUGH": {
        "title": "CLEAN BREAKTHROUGH",
        "summary": "The squad punches through the surface perimeter intact, claiming salvage and keeping initiative.",
    },
    "BLOODY_SURVIVAL": {
        "title": "BLOODY SURVIVAL",
        "summary": "You reach the next sector battered and short on mercy, leaving scorched earth behind.",
    },
    "CRIPPLED_RETREAT": {
        "title": "CRIPPLED RETREAT",
        "summary": "Heavy resistance forces a desperate pullback; injuries mount and supplies bleed dry.",
    },
    "WIPEOUT": {
        "title": "SWALLOWED BY THE SURFACE",
        "summary": "The raid collapses under crossfire and attrition — few if any crawl back to the dark.",
    },
}

FEATURE_COLUMNS = [
    "team_size",
    "melee",
    "engineering",
    "stealth",
    "magic",
    "logistics",
    "noise",
    "supply_reserve",
    "ruthlessness",
    "has_captain",
    "has_tim",
    "has_pistachio",
    "has_kevin",
    "has_pete",
    "has_dusya",
    "tactic",
    "route",
    "threat",
]


def _clamp(value: float, low: float = 0.0, high: float = 100.0) -> float:
    return max(low, min(high, value))


def normalize_members(members: list[str] | None) -> list[str]:
    valid = []
    seen = set()
    for m in members or []:
        key = str(m).strip().lower()
        if key in SQUAD_PROFILES and key not in seen:
            valid.append(key)
            seen.add(key)
    if not valid:
        return ["captain", "tim", "kevin"]
    return valid


def aggregate_squad_profile(
    members: list[str] | None,
    focus: str = "balanced",
    supply_reserve: float = 60.0,
    ruthlessness: float = 55.0,
) -> dict[str, Any]:
    """Convert selected G13 characters and loadout focus into normalized 0-100 ML features."""
    picked = normalize_members(members)
    profiles = [SQUAD_PROFILES[m] for m in picked]
    count = len(profiles)
    focus_key = focus if focus in FOCUS_OPTIONS else "balanced"
    supply = _clamp(float(supply_reserve))
    ruthless = _clamp(float(ruthlessness))

    stats: dict[str, float] = {}
    for axis in ("melee", "engineering", "stealth", "magic", "logistics"):
        vals = [p[axis] for p in profiles]
        specialist = max(vals) * 6.0
        average = (sum(vals) / count) * 3.4
        depth_bonus = min(count, 4) * 2.2
        raw = specialist + average + depth_bonus
        if focus_key == axis:
            raw += 12.0
        elif focus_key != "balanced":
            raw -= 2.5
        if axis == "logistics":
            raw = raw * 0.78 + supply * 0.25
        stats[axis] = round(_clamp(raw, 8.0, 99.0), 1)

    noises = [p["noise"] for p in profiles]
    noise_score = max(noises) * 5.8 + (sum(noises) / count) * 3.8 + max(0, count - 3) * 3.5
    if focus_key == "stealth":
        noise_score -= 10.0
    if "kevin" in picked:
        noise_score -= 6.5

    return {
        "members": picked,
        "team_size": count,
        "focus": focus_key,
        "supply_reserve": round(supply, 1),
        "ruthlessness": round(ruthless, 1),
        "melee": stats["melee"],
        "engineering": stats["engineering"],
        "stealth": stats["stealth"],
        "magic": stats["magic"],
        "logistics": stats["logistics"],
        "noise": round(_clamp(noise_score, 5.0, 98.0), 1),
        "has_captain": int("captain" in picked),
        "has_tim": int("tim" in picked),
        "has_pistachio": int("pistachio" in picked),
        "has_kevin": int("kevin" in picked),
        "has_pete": int("pete" in picked),
        "has_dusya": int("dusya" in picked),
    }


def score_scenario(
    features: dict[str, Any],
    tactic: str,
    route: str,
    threat: str,
) -> dict[str, float | str]:
    """Compute domain-faithful survival, injury, and casualty risk scores."""
    route_meta = ROUTE_CATALOG[route]
    surv = float(route_meta["base_survival"])
    injury = float(route_meta["base_injury"])

    melee = float(features["melee"])
    eng = float(features["engineering"])
    stealth = float(features["stealth"])
    magic = float(features["magic"])
    logistics = float(features["logistics"])
    noise = float(features["noise"])
    supply = float(features["supply_reserve"])
    ruthless = float(features["ruthlessness"])
    size = int(features["team_size"])

    # Squad size & supply baseline
    if size == 1:
        surv -= 18.0
        injury += 14.0
    elif size == 2:
        surv -= 5.0
        injury += 4.0
    elif size in (3, 4):
        surv += 5.5
    else:
        surv += 7.5
        if supply < 45:
            surv -= (45 - supply) * 0.25
            injury += 6.0

    # Tactic effectiveness & synergies
    if tactic == "assault":
        surv += (melee - 55) * 0.34 + (magic - 50) * 0.24
        injury += 10.0 - (melee - 50) * 0.14
        if features["has_captain"] and features["has_pete"]:
            surv += 5.5
        if features["has_dusya"]:
            surv += 4.5
            injury += 3.5
    elif tactic == "stealth":
        surv += (stealth - 50) * 0.44 + (eng - 50) * 0.16 - (noise - 42) * 0.34
        injury -= (stealth - 50) * 0.22
        if features["has_kevin"]:
            surv += 8.0
            injury -= 6.0
        if features["has_dusya"] and route != "slaver_convoy":
            surv -= 9.5
            injury += 7.0
        if features["has_pete"]:
            surv -= 4.5
    elif tactic == "extortion":
        surv += (logistics - 50) * 0.36 + (melee - 50) * 0.14
        if route == "ash_settlements":
            surv += 9.5
        elif route == "steam_viaduct":
            surv -= 7.0
        if features["has_pete"] and features["has_captain"]:
            surv += 7.0
        if supply < 30:
            surv -= 11.0
            injury += 8.0
        injury -= 4.5
    elif tactic == "vigilante":
        surv += (melee - 50) * 0.22 + (magic - 50) * 0.22 + (ruthless - 50) * 0.22
        injury += 8.5
        if features["has_captain"] and features["has_pistachio"]:
            surv += 5.0
        if ruthless < 35:
            surv -= 8.5

    # Threat counters & adaptive AI penalties
    if threat == "patrols":
        surv += (stealth - 50) * 0.18 + (melee - 50) * 0.16
        if tactic == "stealth" and features["has_kevin"]:
            surv += 5.0
    elif threat == "traps":
        surv += (eng - 50) * 0.42 + (stealth - 50) * 0.14
        if features["has_tim"]:
            surv += 8.5
            injury -= 7.5
        if eng < 42:
            surv -= 11.0
            injury += 12.0
    elif threat == "slavers":
        surv += (melee - 50) * 0.2 + (logistics - 50) * 0.14
        if tactic == "extortion":
            surv += 4.5
        if features["has_pete"]:
            surv += 4.5
        if ruthless > 65:
            surv += 4.0
    elif threat == "adaptive_armor":
        # Adaptive enemies punish pure brute force unless countered by magic/engineering
        armor_break = max(magic, eng)
        surv += (armor_break - 55) * 0.42
        if features["has_pistachio"]:
            surv += 7.5
        if features["has_tim"]:
            surv += 5.5
        if tactic == "assault" and armor_break < 58:
            surv -= 14.0
            injury += 13.0

    # Supply cushion
    surv += (supply - 50) * 0.18
    injury -= (supply - 50) * 0.16

    # Synergy bonuses
    if features["has_tim"] and features["has_dusya"]:
        surv += 4.5  # Steam + fire ignition combo
    if features["has_pistachio"] and features["has_tim"]:
        surv += 4.0  # Crystal processor + scrap engineering

    surv = _clamp(surv, 4.0, 96.0)
    injury = _clamp(injury + (65.0 - surv) * 0.42, 6.0, 95.0)
    loss_risk = _clamp((100.0 - surv) * 0.72 + injury * 0.18 - size * 1.5, 3.0, 94.0)

    if surv >= 74.0:
        outcome = "BREAKTHROUGH"
    elif surv >= 52.0:
        outcome = "BLOODY_SURVIVAL"
    elif surv >= 30.0:
        outcome = "CRIPPLED_RETREAT"
    else:
        outcome = "WIPEOUT"

    return {
        "survival_prob": round(surv, 2),
        "injury_risk": round(injury, 2),
        "loss_risk": round(loss_risk, 2),
        "outcome_class": outcome,
    }


def generate_pilgrimage_dataset(
    n_samples: int = 3600,
    seed: int = 13,
    output_path: Path = DATASET_PATH,
) -> Path:
    """Generate a reproducible labeled dataset of Pilgrimage expedition outcomes."""
    rng = random.Random(seed)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    tactics = list(TACTIC_CATALOG.keys())
    routes = list(ROUTE_CATALOG.keys())
    threats = list(THREAT_CATALOG.keys())
    focuses = list(FOCUS_OPTIONS.keys())

    fieldnames = FEATURE_COLUMNS + ["survival_prob", "injury_risk", "loss_risk", "outcome_class"]
    with output_path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()

        for _ in range(n_samples):
            team_k = rng.choices([1, 2, 3, 4, 5, 6], weights=[6, 18, 28, 26, 14, 8])[0]
            members = rng.sample(CHARACTER_ORDER, k=team_k)
            focus = rng.choice(focuses)
            supply = rng.uniform(15, 95)
            ruthless = rng.uniform(10, 95)
            tactic = rng.choice(tactics)
            route = rng.choice(routes)
            threat = rng.choice(threats)

            feats = aggregate_squad_profile(members, focus, supply, ruthless)
            scored = score_scenario(feats, tactic, route, threat)

            # Add controlled stochastic variance for realistic ML generalization
            noisy_surv = _clamp(float(scored["survival_prob"]) + rng.gauss(0.0, 3.2), 3.0, 97.0)
            noisy_inj = _clamp(float(scored["injury_risk"]) + rng.gauss(0.0, 3.5), 5.0, 96.0)
            noisy_loss = _clamp(float(scored["loss_risk"]) + rng.gauss(0.0, 3.0), 2.0, 95.0)
            if noisy_surv >= 74.0:
                outcome = "BREAKTHROUGH"
            elif noisy_surv >= 52.0:
                outcome = "BLOODY_SURVIVAL"
            elif noisy_surv >= 30.0:
                outcome = "CRIPPLED_RETREAT"
            else:
                outcome = "WIPEOUT"

            row = {col: feats[col] for col in FEATURE_COLUMNS if col not in ("tactic", "route", "threat")}
            row["tactic"] = tactic
            row["route"] = route
            row["threat"] = threat
            row["survival_prob"] = round(noisy_surv, 2)
            row["injury_risk"] = round(noisy_inj, 2)
            row["loss_risk"] = round(noisy_loss, 2)
            row["outcome_class"] = outcome
            writer.writerow(row)

    return output_path
