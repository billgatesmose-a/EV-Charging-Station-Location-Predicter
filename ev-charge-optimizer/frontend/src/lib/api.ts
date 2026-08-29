/**
 * API client for the EV Range Prediction FastAPI backend.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// ═══════════════════════════════ Types ════════════════════════════════════

export interface TelemetryInput {
  soc_percent: number;
  speed_kmh: number;
  road_gradient_percent: number;
  ambient_temp_c: number;
  hvac_power_kw: number;
  payload_kg: number;
  latitude: number;
  longitude: number;
}

export interface RangePrediction {
  consumption_kwh_per_km: number;
  usable_range_km: number;
  safe_range_km: number;
  battery_energy_kwh: number;
  status: "critical" | "warning" | "normal" | "good";
  status_message: string;
}

export interface StationRecommendation {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  charger_power_kw: number;
  available_ports: number;
  queue_wait_mins: number;
  cost_per_kwh: number;
  rating: number;
  distance_km: number;
  score: number;
  charge_time_mins: number;
}

export interface RecommendStationsResponse {
  prediction: RangePrediction;
  stations: StationRecommendation[];
  total_reachable: number;
}

export interface SimulationState {
  soc_percent: number;
  speed_kmh: number;
  road_gradient_percent: number;
  ambient_temp_c: number;
  hvac_power_kw: number;
  payload_kg: number;
  latitude: number;
  longitude: number;
  timestamp_s: number;
  trip_distance_km: number;
}

// ═══════════════════════════════ Fetch Helpers ════════════════════════════

async function post<T>(endpoint: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`API Error ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

async function get<T>(endpoint: string): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`);
  if (!res.ok) {
    throw new Error(`API Error ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

// ═══════════════════════════════ API Functions ════════════════════════════

export async function predictRange(
  telemetry: TelemetryInput
): Promise<RangePrediction> {
  return post<RangePrediction>("/api/predict-range", telemetry);
}

export async function recommendStations(
  telemetry: TelemetryInput
): Promise<RecommendStationsResponse> {
  return post<RecommendStationsResponse>("/api/recommend-stations", telemetry);
}

export async function simulateStep(): Promise<SimulationState> {
  return get<SimulationState>("/api/simulate-step");
}

export async function simulateReset(): Promise<SimulationState> {
  return post<SimulationState>("/api/simulate-reset", {});
}

export async function getAllStations(): Promise<{
  stations: StationRecommendation[];
  total: number;
}> {
  return get("/api/stations");
}
