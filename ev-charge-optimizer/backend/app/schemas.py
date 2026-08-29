"""
Pydantic request/response models for the EV Range Prediction API.
"""

from pydantic import BaseModel, Field
from typing import Optional


# ══════════════════════════════ REQUEST MODELS ══════════════════════════════

class TelemetryInput(BaseModel):
    """Vehicle telemetry payload for range prediction."""
    soc_percent: float = Field(..., ge=0, le=100, description="State of Charge (%)")
    speed_kmh: float = Field(..., ge=0, le=250, description="Vehicle speed (km/h)")
    road_gradient_percent: float = Field(0.0, ge=-15, le=15, description="Road gradient (%)")
    ambient_temp_c: float = Field(25.0, ge=-20, le=55, description="Ambient temperature (°C)")
    hvac_power_kw: float = Field(0.0, ge=0, le=7, description="HVAC power draw (kW)")
    payload_kg: float = Field(0.0, ge=0, le=800, description="Additional payload (kg)")
    latitude: float = Field(11.0168, ge=-90, le=90, description="Vehicle latitude")
    longitude: float = Field(76.9558, ge=-180, le=180, description="Vehicle longitude")


# ══════════════════════════════ RESPONSE MODELS ════════════════════════════

class RangePredictionResponse(BaseModel):
    """ML-predicted range and consumption response."""
    consumption_kwh_per_km: float = Field(..., description="Predicted energy consumption rate")
    usable_range_km: float = Field(..., description="Usable remaining range (km)")
    safe_range_km: float = Field(..., description="Safe range with 15% buffer (km)")
    battery_energy_kwh: float = Field(..., description="Available battery energy (kWh)")
    status: str = Field(..., description="Battery status: critical | warning | normal | good")
    status_message: str = Field(..., description="Human-readable status description")


class StationRecommendation(BaseModel):
    """A scored, reachable charging station."""
    id: int
    name: str
    latitude: float
    longitude: float
    charger_power_kw: float
    available_ports: int
    queue_wait_mins: float
    cost_per_kwh: float
    rating: float
    distance_km: float
    score: float = Field(..., description="MCDA composite score (higher = better)")
    charge_time_mins: float = Field(..., description="Estimated charge time to 80% (mins)")


class RecommendStationsResponse(BaseModel):
    """Combined range prediction + ranked station list."""
    prediction: RangePredictionResponse
    stations: list[StationRecommendation]
    total_reachable: int


class SimulationState(BaseModel):
    """Simulated vehicle telemetry state snapshot."""
    soc_percent: float
    speed_kmh: float
    road_gradient_percent: float
    ambient_temp_c: float
    hvac_power_kw: float
    payload_kg: float
    latitude: float
    longitude: float
    timestamp_s: float
    trip_distance_km: float
