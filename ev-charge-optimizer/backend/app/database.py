"""
SQLite database with Haversine spatial queries and charging station data.

Registers a custom Haversine distance function inside SQLite to enable
radius-based station filtering without PostGIS.
"""

import sqlite3
import math
import os
from .config import DATABASE_PATH


# ══════════════════════════════ HAVERSINE ══════════════════════════════════

def haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Calculate the great-circle distance between two points on Earth (km).
    Registered as a custom SQLite function.
    """
    R = 6371.0  # Earth radius in km
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlon / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c


# ══════════════════════════════ CONNECTION ═════════════════════════════════

def get_db_path() -> str:
    """Resolve the database file path relative to the backend directory."""
    return os.path.join(os.path.dirname(os.path.dirname(__file__)), DATABASE_PATH)


def get_connection() -> sqlite3.Connection:
    """Create a new SQLite connection with Haversine function registered."""
    conn = sqlite3.connect(get_db_path())
    conn.row_factory = sqlite3.Row
    conn.create_function("haversine", 4, haversine)
    return conn


# ══════════════════════════════ SCHEMA ═════════════════════════════════════

def init_db():
    """Initialize the database schema and seed station data."""
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS charging_stations (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            name            TEXT NOT NULL,
            latitude        REAL NOT NULL,
            longitude       REAL NOT NULL,
            charger_power_kw REAL NOT NULL,
            available_ports INTEGER NOT NULL DEFAULT 2,
            queue_wait_mins REAL NOT NULL DEFAULT 0,
            cost_per_kwh    REAL NOT NULL DEFAULT 8.0,
            rating          REAL NOT NULL DEFAULT 4.0
        )
    """)

    # Check if already seeded
    count = cursor.execute("SELECT COUNT(*) FROM charging_stations").fetchone()[0]
    if count == 0:
        _seed_stations(cursor)
        conn.commit()
        print(f"[Database] Seeded {cursor.execute('SELECT COUNT(*) FROM charging_stations').fetchone()[0]} charging stations.")
    else:
        print(f"[Database] Found {count} existing stations.")

    conn.close()


def _seed_stations(cursor):
    """
    Seed 20 realistic charging stations around Coimbatore, India.
    Mix of fast chargers, standard chargers, and slow chargers
    distributed across the city and surrounding areas.
    """
    stations = [
        # ─── City Center & Major Roads ───
        ("TATA Power - Brookefields Mall", 11.0225, 76.9680, 50.0, 4, 5, 7.50, 4.5),
        ("Ather Grid - Race Course", 11.0012, 76.9620, 22.0, 2, 0, 6.00, 4.7),
        ("ChargeZone - RS Puram", 11.0070, 76.9450, 60.0, 3, 10, 8.00, 4.2),
        ("EESL - Gandhipuram Bus Stand", 11.0180, 76.9660, 30.0, 2, 15, 6.50, 3.9),
        ("Fortum - Fun Republic Mall", 11.0255, 76.9555, 120.0, 6, 8, 9.50, 4.6),

        # ─── Suburban & Highway ───
        ("Statiq - Saravanampatti", 11.0860, 76.9950, 50.0, 3, 3, 7.00, 4.4),
        ("TATA Power - Singanallur", 10.9920, 76.9700, 30.0, 2, 12, 7.50, 4.1),
        ("Ather Grid - Peelamedu", 11.0300, 76.9900, 22.0, 2, 0, 6.00, 4.8),
        ("ChargeZone - Avinashi Road", 11.0350, 76.9750, 100.0, 4, 5, 8.50, 4.3),
        ("HPCL EV Station - Trichy Road", 10.9750, 76.9500, 60.0, 3, 7, 7.00, 4.0),

        # ─── Outer Ring & Industrial ───
        ("Shell Recharge - Coimbatore Bypass", 11.0500, 76.9200, 150.0, 8, 2, 10.00, 4.7),
        ("Jio-bp Pulse - Sulur", 11.0380, 77.1250, 50.0, 3, 0, 7.50, 4.5),
        ("IOCL - Mettupalayam Road", 11.0700, 76.9350, 30.0, 2, 20, 6.00, 3.7),
        ("Kazam EV - Ukkadam", 10.9850, 76.9580, 22.0, 2, 5, 5.50, 4.2),
        ("Volttic - TIDEL Park", 11.0280, 76.9980, 60.0, 4, 8, 8.00, 4.4),

        # ─── Extended Range Stations ───
        ("TATA Power - Pollachi Road", 10.9100, 76.8800, 50.0, 3, 10, 7.00, 4.0),
        ("ChargeZone - Annur", 11.2300, 77.1050, 30.0, 2, 0, 6.50, 4.3),
        ("Ather Grid - Kovaipudur", 10.9450, 76.8950, 22.0, 2, 3, 6.00, 4.6),
        ("Statiq - Thudiyalur", 11.0650, 76.9100, 100.0, 5, 5, 8.50, 4.5),
        ("Fortum Supercharger - Salem Hwy", 11.1500, 77.1800, 150.0, 6, 0, 10.50, 4.8),
    ]

    cursor.executemany(
        """
        INSERT INTO charging_stations
            (name, latitude, longitude, charger_power_kw, available_ports,
             queue_wait_mins, cost_per_kwh, rating)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        stations,
    )


# ══════════════════════════════ QUERIES ════════════════════════════════════

def get_reachable_stations(lat: float, lon: float, max_range_km: float) -> list[dict]:
    """
    Retrieve all charging stations within the safe driving range.

    Uses the custom Haversine SQL function to filter stations by distance.
    Returns stations sorted by distance (ascending).
    """
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute(
        """
        SELECT
            id, name, latitude, longitude, charger_power_kw,
            available_ports, queue_wait_mins, cost_per_kwh, rating,
            haversine(?, ?, latitude, longitude) AS distance_km
        FROM charging_stations
        WHERE haversine(?, ?, latitude, longitude) <= ?
        ORDER BY distance_km ASC
        """,
        (lat, lon, lat, lon, max_range_km),
    )

    rows = cursor.fetchall()
    conn.close()

    return [dict(row) for row in rows]


def get_all_stations() -> list[dict]:
    """Retrieve all charging stations (for initial map render)."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT id, name, latitude, longitude, charger_power_kw,
               available_ports, queue_wait_mins, cost_per_kwh, rating
        FROM charging_stations
        ORDER BY rating DESC
        """
    )
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]
