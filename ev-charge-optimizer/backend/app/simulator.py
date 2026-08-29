"""
Virtual vehicle telemetry simulation engine.

Generates realistic, time-evolving vehicle state for demonstration
and testing purposes. The simulator maintains internal state and
produces sequential telemetry snapshots.
"""

import math
import random
from .config import DEFAULT_LATITUDE, DEFAULT_LONGITUDE


class VehicleSimulator:
    """
    Simulated EV producing realistic telemetry streams.

    The vehicle:
    - Drives along a simulated route with speed variations
    - SOC depletes based on speed and conditions
    - Temperature drifts slowly with ambient noise
    - HVAC responds to temperature
    - GPS position drifts along a rough circular route
    """

    def __init__(self):
        self.reset()

    def reset(self):
        """Reset simulator to initial state."""
        self.soc_percent = 78.0
        self.speed_kmh = 45.0
        self.road_gradient_percent = 0.0
        self.ambient_temp_c = 32.0
        self.hvac_power_kw = 1.5
        self.payload_kg = 120.0
        self.latitude = DEFAULT_LATITUDE
        self.longitude = DEFAULT_LONGITUDE
        self.timestamp_s = 0.0
        self.trip_distance_km = 0.0
        self._step_count = 0
        self._route_angle = 0.0  # radians for circular route

    def get_state(self) -> dict:
        """Return current telemetry state as a dictionary."""
        return {
            "soc_percent": round(self.soc_percent, 2),
            "speed_kmh": round(self.speed_kmh, 1),
            "road_gradient_percent": round(self.road_gradient_percent, 1),
            "ambient_temp_c": round(self.ambient_temp_c, 1),
            "hvac_power_kw": round(self.hvac_power_kw, 2),
            "payload_kg": round(self.payload_kg, 1),
            "latitude": round(self.latitude, 6),
            "longitude": round(self.longitude, 6),
            "timestamp_s": round(self.timestamp_s, 1),
            "trip_distance_km": round(self.trip_distance_km, 2),
        }

    def step(self, dt_seconds: float = 10.0) -> dict:
        """
        Advance simulation by dt_seconds and return the new state.

        Physics-lite model:
        - Speed oscillates with smooth sinusoidal variation + noise
        - Gradient follows a slow sinusoidal pattern (hilly terrain)
        - Temperature drifts with small random walk
        - SOC depletes proportionally to power demand
        - GPS tracks a rough elliptical path around city center
        """
        self._step_count += 1
        self.timestamp_s += dt_seconds

        # ── Speed variation (sinusoidal + noise for city driving) ──
        base_speed = 40 + 25 * math.sin(self._step_count * 0.05)
        speed_noise = random.gauss(0, 3)
        self.speed_kmh = max(5, min(120, base_speed + speed_noise))

        # ── Road gradient (gentle hills) ──
        self.road_gradient_percent = 4 * math.sin(self._step_count * 0.03) + random.gauss(0, 0.5)
        self.road_gradient_percent = max(-10, min(10, self.road_gradient_percent))

        # ── Ambient temperature (slow drift) ──
        self.ambient_temp_c += random.gauss(0, 0.1)
        self.ambient_temp_c = max(15, min(45, self.ambient_temp_c))

        # ── HVAC responds to temperature ──
        if self.ambient_temp_c > 35:
            self.hvac_power_kw = min(5.0, 1.0 + (self.ambient_temp_c - 35) * 0.3)
        elif self.ambient_temp_c < 20:
            self.hvac_power_kw = min(4.0, 1.0 + (20 - self.ambient_temp_c) * 0.2)
        else:
            self.hvac_power_kw = max(0.5, self.hvac_power_kw - 0.05)

        # ── SOC depletion ──
        # Approximate consumption: base ~0.15 kWh/km + speed factor + gradient factor
        speed_factor = 0.001 * (self.speed_kmh / 60) ** 2
        gradient_factor = 0.005 * max(0, self.road_gradient_percent)
        hvac_factor = 0.002 * self.hvac_power_kw
        consumption_per_s = (0.004 + speed_factor + gradient_factor + hvac_factor)

        self.soc_percent -= consumption_per_s * dt_seconds
        self.soc_percent = max(2.0, self.soc_percent)

        # ── Distance traveled ──
        distance_increment = (self.speed_kmh / 3600) * dt_seconds
        self.trip_distance_km += distance_increment

        # ── GPS position (elliptical route around Coimbatore) ──
        self._route_angle += 0.008  # ~0.46° per step
        route_radius_lat = 0.025   # ~2.8 km north-south
        route_radius_lon = 0.035   # ~3.5 km east-west
        self.latitude = DEFAULT_LATITUDE + route_radius_lat * math.sin(self._route_angle)
        self.longitude = DEFAULT_LONGITUDE + route_radius_lon * math.cos(self._route_angle)

        # Add small GPS jitter
        self.latitude += random.gauss(0, 0.0002)
        self.longitude += random.gauss(0, 0.0002)

        return self.get_state()


# ──────────────────── Singleton Simulator Instance ────────────────────────
_simulator = VehicleSimulator()


def get_next_state() -> dict:
    """Get the next simulated vehicle state (advances by 10 seconds)."""
    return _simulator.step(dt_seconds=10.0)


def reset_simulator() -> dict:
    """Reset the simulator and return initial state."""
    _simulator.reset()
    return _simulator.get_state()
