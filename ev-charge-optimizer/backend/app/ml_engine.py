"""
ML model loader and real-time range inference engine.

Loads the trained XGBoost pipeline and provides functions to predict
energy consumption (kWh/km) and remaining usable/safe range.
"""

import os
import numpy as np
import joblib
from .config import (
    BATTERY_CAPACITY_KWH,
    STATE_OF_HEALTH,
    SAFETY_BUFFER,
    MODEL_PATH,
    FEATURE_COLUMNS,
)

# ──────────────────────── Global Model Instance ───────────────────────────
_model = None


def load_model():
    """Load the trained ML pipeline from disk."""
    global _model
    model_full_path = os.path.join(
        os.path.dirname(os.path.dirname(__file__)), MODEL_PATH
    )
    if not os.path.exists(model_full_path):
        raise FileNotFoundError(
            f"Model not found at {model_full_path}. "
            "Run `python -m ml.train_model` first."
        )
    _model = joblib.load(model_full_path)
    print(f"[ML Engine] Model loaded from {model_full_path}")


def get_model():
    """Get the loaded model, initializing if necessary."""
    global _model
    if _model is None:
        load_model()
    return _model


def predict_consumption(
    soc_percent: float,
    speed_kmh: float,
    road_gradient_percent: float,
    ambient_temp_c: float,
    hvac_power_kw: float,
    payload_kg: float,
) -> float:
    """
    Predict energy consumption rate (kWh/km) for given telemetry features.

    Returns:
        float: Predicted consumption in kWh/km.
    """
    model = get_model()
    features = np.array([[
        soc_percent,
        speed_kmh,
        road_gradient_percent,
        ambient_temp_c,
        hvac_power_kw,
        payload_kg,
    ]])
    prediction = model.predict(features)[0]
    # Clamp to valid range
    return float(max(0.05, min(prediction, 0.60)))


def predict_range(
    soc_percent: float,
    speed_kmh: float,
    road_gradient_percent: float,
    ambient_temp_c: float,
    hvac_power_kw: float,
    payload_kg: float,
) -> dict:
    """
    Predict remaining range and battery status.

    Formula:
        R_usable = (SOC/100 × Battery_Capacity × SOH) / consumption_rate
        R_safe   = R_usable × 0.85  (15% safety buffer)

    Returns:
        dict with consumption, ranges, energy, status info.
    """
    consumption = predict_consumption(
        soc_percent, speed_kmh, road_gradient_percent,
        ambient_temp_c, hvac_power_kw, payload_kg
    )

    # Available battery energy (kWh)
    battery_energy = (soc_percent / 100.0) * BATTERY_CAPACITY_KWH * STATE_OF_HEALTH

    # Usable range (km)
    if consumption > 0:
        usable_range = battery_energy / consumption
    else:
        usable_range = 0.0

    # Safe range with 15% buffer
    safe_range = usable_range * SAFETY_BUFFER

    # Determine battery status
    if soc_percent < 10:
        status = "critical"
        status_message = "CRITICAL: Battery extremely low! Find a charger immediately."
    elif soc_percent < 20:
        status = "critical"
        status_message = "Critical battery level. Charging urgently recommended."
    elif soc_percent < 35:
        status = "warning"
        status_message = "Battery getting low. Consider charging soon."
    elif soc_percent < 60:
        status = "normal"
        status_message = "Battery level adequate for most trips."
    else:
        status = "good"
        status_message = "Battery level excellent."

    return {
        "consumption_kwh_per_km": round(consumption, 5),
        "usable_range_km": round(usable_range, 2),
        "safe_range_km": round(safe_range, 2),
        "battery_energy_kwh": round(battery_energy, 2),
        "status": status,
        "status_message": status_message,
    }
