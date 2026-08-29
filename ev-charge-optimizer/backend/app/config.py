"""
Application configuration and constants for the EV Range Prediction system.
"""

# ──────────────────────────── Vehicle Defaults ────────────────────────────
BATTERY_CAPACITY_KWH = 40.0      # Total battery capacity in kWh
STATE_OF_HEALTH = 0.95           # Battery SOH factor (0-1)
SAFETY_BUFFER = 0.85             # 15% safety margin → multiply usable range by 0.85

# ──────────────────────────── Default Location ────────────────────────────
# Coimbatore, Tamil Nadu, India
DEFAULT_LATITUDE = 11.0168
DEFAULT_LONGITUDE = 76.9558

# ──────────────────────────── MCDA Weights ────────────────────────────────
# Multi-Criteria Decision Analysis weights for station scoring
WEIGHT_DISTANCE = 0.35           # Proximity preference (inverted — closer is better)
WEIGHT_POWER = 0.30              # Charger power preference (higher is better)
WEIGHT_WAIT_TIME = 0.20          # Wait time penalty (inverted — shorter is better)
WEIGHT_COST = 0.15               # Cost penalty (inverted — cheaper is better)

# ──────────────────────────── ML Model ────────────────────────────────────
MODEL_PATH = "ml/ev_range_model.pkl"
FEATURE_COLUMNS = [
    "soc_percent",
    "speed_kmh",
    "road_gradient_percent",
    "ambient_temp_c",
    "hvac_power_kw",
    "payload_kg",
]

# ──────────────────────────── Database ────────────────────────────────────
DATABASE_PATH = "ev_charging.db"

# ──────────────────────────── Server ──────────────────────────────────────
CORS_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
]
