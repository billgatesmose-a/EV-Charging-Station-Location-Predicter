"""
Synthetic dataset generator & XGBoost/RandomForest training script.

Generates ~5000 physically-realistic vehicle telemetry samples and trains
an XGBoost Regressor to predict energy consumption (kWh/km).

Physics model:
  Total consumption = rolling_resistance + aero_drag + gradient_force + hvac_overhead
  Each component is derived from standard vehicle dynamics equations.
"""

import numpy as np
import joblib
import os
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBRegressor


# ─────────────────────── Vehicle Physics Constants ────────────────────────
VEHICLE_MASS_KG = 1800          # Curb weight of a typical EV
DRAG_COEFFICIENT = 0.28         # Aerodynamic drag coefficient
FRONTAL_AREA_M2 = 2.3           # Frontal area (m²)
AIR_DENSITY = 1.225             # kg/m³ at sea level
ROLLING_RESISTANCE_COEFF = 0.012
GRAVITY = 9.81                  # m/s²
DRIVETRAIN_EFFICIENCY = 0.85    # Motor + inverter efficiency
REGEN_EFFICIENCY = 0.60         # Regenerative braking recovery


def compute_energy_consumption(
    speed_kmh: np.ndarray,
    gradient_pct: np.ndarray,
    ambient_temp_c: np.ndarray,
    hvac_power_kw: np.ndarray,
    payload_kg: np.ndarray,
) -> np.ndarray:
    """
    Compute energy consumption (kWh/km) from physics-based model.
    Returns positive values; negative gradient provides partial regen.
    """
    speed_ms = speed_kmh / 3.6
    total_mass = VEHICLE_MASS_KG + payload_kg
    gradient_rad = np.arctan(gradient_pct / 100.0)

    # Rolling resistance force (N)
    f_rolling = ROLLING_RESISTANCE_COEFF * total_mass * GRAVITY * np.cos(gradient_rad)

    # Aerodynamic drag force (N)
    f_aero = 0.5 * AIR_DENSITY * DRAG_COEFFICIENT * FRONTAL_AREA_M2 * speed_ms**2

    # Gradient force (N) — positive uphill, negative downhill
    f_gradient = total_mass * GRAVITY * np.sin(gradient_rad)

    # Total traction force
    f_total = f_rolling + f_aero + f_gradient

    # Power at wheels (W) — can be negative for strong downhill
    power_wheels = f_total * speed_ms

    # Apply drivetrain efficiency (positive) or regen (negative)
    power_motor = np.where(
        power_wheels >= 0,
        power_wheels / DRIVETRAIN_EFFICIENCY,
        power_wheels * REGEN_EFFICIENCY  # regen recovery
    )

    # Add HVAC power (W)
    power_total = power_motor + hvac_power_kw * 1000.0

    # Temperature effects on battery efficiency (degradation at extremes)
    temp_factor = 1.0 + 0.005 * np.abs(ambient_temp_c - 22.0)

    # Energy per meter (J/m) → convert to kWh/km
    # Avoid division by zero for very low speeds
    energy_per_m = np.where(
        speed_ms > 0.5,
        (power_total * temp_factor) / speed_ms,
        power_total * temp_factor * 2.0  # fallback for near-zero speed
    )

    # Convert J/m to kWh/km:  J/m * 1000 m/km / 3.6e6 J/kWh
    consumption_kwh_per_km = energy_per_m * 1000.0 / 3.6e6

    # Clamp to realistic range [0.05, 0.6] kWh/km
    consumption_kwh_per_km = np.clip(consumption_kwh_per_km, 0.05, 0.60)

    return consumption_kwh_per_km


def generate_synthetic_dataset(n_samples: int = 5000, seed: int = 42):
    """Generate synthetic training data with realistic distributions."""
    rng = np.random.RandomState(seed)

    # Feature distributions
    soc_percent = rng.uniform(5, 100, n_samples)
    speed_kmh = rng.uniform(5, 160, n_samples)
    road_gradient_percent = rng.normal(0, 3, n_samples).clip(-12, 12)
    ambient_temp_c = rng.normal(28, 8, n_samples).clip(-10, 50)
    hvac_power_kw = rng.uniform(0, 5, n_samples)
    payload_kg = rng.uniform(0, 500, n_samples)

    # Compute target
    consumption = compute_energy_consumption(
        speed_kmh, road_gradient_percent, ambient_temp_c, hvac_power_kw, payload_kg
    )

    # Add small noise to make it more realistic for ML
    noise = rng.normal(0, 0.01, n_samples)
    consumption = np.clip(consumption + noise, 0.05, 0.60)

    features = np.column_stack([
        soc_percent,
        speed_kmh,
        road_gradient_percent,
        ambient_temp_c,
        hvac_power_kw,
        payload_kg,
    ])

    return features, consumption


def train_and_save_model():
    """Train XGBoost model and save as a sklearn pipeline."""
    print("=" * 60)
    print("  EV Range Model Training Pipeline")
    print("=" * 60)

    # Generate data
    print("\n[1/4] Generating synthetic dataset (5000 samples)...")
    X, y = generate_synthetic_dataset(n_samples=5000)
    print(f"      Features shape: {X.shape}")
    print(f"      Target range: [{y.min():.4f}, {y.max():.4f}] kWh/km")

    # Split
    from sklearn.model_selection import train_test_split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    # Build pipeline
    print("\n[2/4] Training XGBoost Regressor pipeline...")
    pipeline = Pipeline([
        ("scaler", StandardScaler()),
        ("model", XGBRegressor(
            n_estimators=200,
            max_depth=6,
            learning_rate=0.1,
            subsample=0.8,
            colsample_bytree=0.8,
            random_state=42,
            verbosity=0,
        )),
    ])

    pipeline.fit(X_train, y_train)

    # Evaluate
    print("\n[3/4] Evaluating model...")
    from sklearn.metrics import mean_absolute_error, r2_score
    y_pred = pipeline.predict(X_test)
    mae = mean_absolute_error(y_test, y_pred)
    r2 = r2_score(y_test, y_pred)
    print(f"      MAE:  {mae:.5f} kWh/km")
    print(f"      R²:   {r2:.5f}")

    # Save
    model_dir = os.path.join(os.path.dirname(__file__))
    model_path = os.path.join(model_dir, "ev_range_model.pkl")
    print(f"\n[4/4] Saving model to {model_path}...")
    joblib.dump(pipeline, model_path)
    file_size = os.path.getsize(model_path) / 1024
    print(f"      Model saved ({file_size:.1f} KB)")

    print("\n" + "=" * 60)
    print("  Training complete!")
    print("=" * 60)

    return pipeline


if __name__ == "__main__":
    train_and_save_model()
