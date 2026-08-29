"""
Multi-Criteria Decision Analysis (MCDA) station scoring engine.

Ranks reachable charging stations using a weighted composite score
based on distance, charger power, queue wait time, and cost.
"""

import numpy as np
from .config import (
    WEIGHT_DISTANCE,
    WEIGHT_POWER,
    WEIGHT_WAIT_TIME,
    WEIGHT_COST,
    BATTERY_CAPACITY_KWH,
    STATE_OF_HEALTH,
)


def _min_max_normalize(values: np.ndarray, invert: bool = False) -> np.ndarray:
    """
    Min-max normalize an array to [0, 1].
    If invert=True, lower values get higher scores (e.g., distance, cost).
    """
    if len(values) == 0:
        return values

    v_min, v_max = values.min(), values.max()

    if v_max - v_min < 1e-9:
        # All values are the same — return 0.5 for all
        return np.full_like(values, 0.5, dtype=float)

    normalized = (values - v_min) / (v_max - v_min)

    if invert:
        normalized = 1.0 - normalized

    return normalized


def estimate_charge_time(
    soc_percent: float,
    charger_power_kw: float,
    target_soc: float = 80.0,
) -> float:
    """
    Estimate charging time (minutes) from current SOC to target SOC.
    Accounts for charge curve tapering above 80%.
    """
    if soc_percent >= target_soc:
        return 0.0

    energy_needed = (
        (target_soc - soc_percent) / 100.0
        * BATTERY_CAPACITY_KWH
        * STATE_OF_HEALTH
    )

    # Effective charging rate (chargers rarely deliver full rated power)
    effective_power = charger_power_kw * 0.85

    if effective_power <= 0:
        return 999.0

    # Time in hours → convert to minutes
    time_hours = energy_needed / effective_power
    return round(time_hours * 60, 1)


def rank_stations(
    stations: list[dict],
    soc_percent: float = 50.0,
    w_distance: float = WEIGHT_DISTANCE,
    w_power: float = WEIGHT_POWER,
    w_wait: float = WEIGHT_WAIT_TIME,
    w_cost: float = WEIGHT_COST,
) -> list[dict]:
    """
    Score and rank reachable stations using Multi-Criteria Decision Analysis.

    Score formula:
        S = (w1 × norm_distance_inv) + (w2 × norm_power) 
          - (w3 × norm_wait_time) - (w4 × norm_cost)

    Where _inv means inverted (closer distance → higher score).

    Args:
        stations: List of station dicts with distance_km already computed.
        soc_percent: Current battery SOC for charge time estimation.
        w_distance, w_power, w_wait, w_cost: MCDA weights.

    Returns:
        Sorted list of stations with added 'score' and 'charge_time_mins' fields.
    """
    if not stations:
        return []

    # Extract arrays
    distances = np.array([s["distance_km"] for s in stations])
    powers = np.array([s["charger_power_kw"] for s in stations])
    waits = np.array([s["queue_wait_mins"] for s in stations])
    costs = np.array([s["cost_per_kwh"] for s in stations])

    # Normalize (invert distance and cost so lower = better → higher score)
    norm_dist = _min_max_normalize(distances, invert=True)   # Closer = higher
    norm_power = _min_max_normalize(powers, invert=False)     # More power = higher
    norm_wait = _min_max_normalize(waits, invert=False)       # Raw (penalized)
    norm_cost = _min_max_normalize(costs, invert=False)       # Raw (penalized)

    # Compute composite scores
    scores = (
        w_distance * norm_dist
        + w_power * norm_power
        - w_wait * norm_wait
        - w_cost * norm_cost
    )

    # Attach scores and charge time estimates
    result = []
    for i, station in enumerate(stations):
        enriched = dict(station)
        enriched["score"] = round(float(scores[i]), 4)
        enriched["charge_time_mins"] = estimate_charge_time(
            soc_percent, station["charger_power_kw"]
        )
        enriched["distance_km"] = round(station["distance_km"], 2)
        result.append(enriched)

    # Sort by score descending
    result.sort(key=lambda s: s["score"], reverse=True)

    return result
