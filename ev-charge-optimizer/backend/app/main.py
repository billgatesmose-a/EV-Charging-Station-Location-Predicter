"""
FastAPI application entrypoint.

Provides REST API for:
  - ML-based range prediction
  - Spatial station filtering + MCDA ranking
  - Vehicle telemetry simulation
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import CORS_ORIGINS
from .schemas import (
    TelemetryInput,
    RangePredictionResponse,
    RecommendStationsResponse,
    SimulationState,
)
from .ml_engine import predict_range, load_model
from .database import init_db, get_reachable_stations, get_all_stations
from .recommender import rank_stations
from .simulator import get_next_state, reset_simulator


# ══════════════════════════════ LIFESPAN ═══════════════════════════════════

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup: load ML model and init database."""
    print("\n[EV Charge Optimizer] Starting up...")
    load_model()
    init_db()
    print("[OK] Ready!\n")
    yield
    print("\n[EV Charge Optimizer] Shutting down...")


# ══════════════════════════════ APP ════════════════════════════════════════

app = FastAPI(
    title="EV Range Prediction & Charging Station Recommender",
    description="AI-powered EV range forecasting with optimal charging station recommendations",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ══════════════════════════════ ENDPOINTS ══════════════════════════════════

@app.post("/api/predict-range", response_model=RangePredictionResponse)
async def api_predict_range(telemetry: TelemetryInput):
    """
    Predict energy consumption and remaining range from vehicle telemetry.

    Returns consumption rate (kWh/km), usable range, safe range (with 15%
    safety buffer), and battery status alerts.
    """
    result = predict_range(
        soc_percent=telemetry.soc_percent,
        speed_kmh=telemetry.speed_kmh,
        road_gradient_percent=telemetry.road_gradient_percent,
        ambient_temp_c=telemetry.ambient_temp_c,
        hvac_power_kw=telemetry.hvac_power_kw,
        payload_kg=telemetry.payload_kg,
    )
    return RangePredictionResponse(**result)


@app.post("/api/recommend-stations", response_model=RecommendStationsResponse)
async def api_recommend_stations(telemetry: TelemetryInput):
    """
    Full recommendation pipeline:
    1. ML inference → predicted consumption + range
    2. Haversine spatial filter → reachable stations
    3. MCDA scoring → ranked recommendations
    """
    # Step 1: Predict range
    prediction = predict_range(
        soc_percent=telemetry.soc_percent,
        speed_kmh=telemetry.speed_kmh,
        road_gradient_percent=telemetry.road_gradient_percent,
        ambient_temp_c=telemetry.ambient_temp_c,
        hvac_power_kw=telemetry.hvac_power_kw,
        payload_kg=telemetry.payload_kg,
    )

    # Step 2: Spatial query — find stations within safe range
    reachable = get_reachable_stations(
        lat=telemetry.latitude,
        lon=telemetry.longitude,
        max_range_km=prediction["safe_range_km"],
    )

    # Step 3: MCDA ranking
    ranked = rank_stations(reachable, soc_percent=telemetry.soc_percent)

    return RecommendStationsResponse(
        prediction=RangePredictionResponse(**prediction),
        stations=ranked,
        total_reachable=len(ranked),
    )


@app.get("/api/simulate-step", response_model=SimulationState)
async def api_simulate_step():
    """
    Advance the vehicle simulation by one time step (10 seconds)
    and return the updated telemetry state.
    """
    state = get_next_state()
    return SimulationState(**state)


@app.post("/api/simulate-reset", response_model=SimulationState)
async def api_simulate_reset():
    """Reset the vehicle simulator to initial conditions."""
    state = reset_simulator()
    return SimulationState(**state)


@app.get("/api/stations")
async def api_get_all_stations():
    """Return all charging stations for initial map rendering."""
    stations = get_all_stations()
    return {"stations": stations, "total": len(stations)}


@app.get("/api/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy", "service": "ev-charge-optimizer"}
