"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import TelemetryControls, {
  type TelemetryValues,
} from "@/components/TelemetryControls";
import RangeStatsCard from "@/components/RangeStatsCard";
import StationRankList from "@/components/StationRankList";
import { useTheme } from "@/components/ThemeProvider";
import {
  recommendStations,
  simulateStep,
  simulateReset,
  type RangePrediction,
  type StationRecommendation,
  type TelemetryInput,
} from "@/lib/api";
import {
  Zap,
  Activity,
  Play,
  Pause,
  RotateCcw,
  Car,
  Cpu,
  MapPin,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

// Dynamic import for the map (client-only, no SSR)
const EVMap = dynamic(() => import("@/components/map/EVMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center rounded-lg bg-muted/20">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Activity className="h-5 w-5 animate-pulse" />
        <span>Loading map...</span>
      </div>
    </div>
  ),
});

// ═══════════════════════════════ Constants ════════════════════════════════

const DEFAULT_TELEMETRY: TelemetryValues = {
  soc_percent: 72,
  speed_kmh: 50,
  road_gradient_percent: 0,
  ambient_temp_c: 30,
  hvac_power_kw: 1.5,
  payload_kg: 120,
};

const DEFAULT_POSITION: [number, number] = [76.9558, 11.0168]; // [lng, lat]

// ═══════════════════════════════ Main Page ════════════════════════════════

export default function DashboardPage() {
  // ── State ──
  const [telemetry, setTelemetry] = useState<TelemetryValues>(DEFAULT_TELEMETRY);
  const [position, setPosition] = useState<[number, number]>(DEFAULT_POSITION);
  const [prediction, setPrediction] = useState<RangePrediction | null>(null);
  const [stations, setStations] = useState<StationRecommendation[]>([]);
  const [selectedStation, setSelectedStation] = useState<number | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const simulationRef = useRef<NodeJS.Timeout | null>(null);
  const { theme, toggleTheme } = useTheme();

  // ── Fetch recommendations from backend ──
  const fetchRecommendations = useCallback(
    async (values: TelemetryValues, pos: [number, number]) => {
      setIsLoading(true);
      setError(null);
      try {
        const input: TelemetryInput = {
          ...values,
          longitude: pos[0],
          latitude: pos[1],
        };
        const result = await recommendStations(input);
        setPrediction(result.prediction);
        setStations(result.stations);
      } catch (err) {
        console.error("API Error:", err);
        setError(
          err instanceof Error ? err.message : "Failed to connect to backend"
        );
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // ── Debounced telemetry updates ──
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const handleTelemetryChange = useCallback(
    (values: TelemetryValues) => {
      setTelemetry(values);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        fetchRecommendations(values, position);
      }, 300);
    },
    [position, fetchRecommendations]
  );

  // ── Initial fetch ──
  useEffect(() => {
    fetchRecommendations(telemetry, position);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Simulation controls ──
  const startSimulation = useCallback(async () => {
    setIsSimulating(true);
  }, []);

  const stopSimulation = useCallback(() => {
    setIsSimulating(false);
    if (simulationRef.current) {
      clearInterval(simulationRef.current);
      simulationRef.current = null;
    }
  }, []);

  const resetSimulation = useCallback(async () => {
    stopSimulation();
    try {
      await simulateReset();
      setTelemetry(DEFAULT_TELEMETRY);
      setPosition(DEFAULT_POSITION);
      fetchRecommendations(DEFAULT_TELEMETRY, DEFAULT_POSITION);
    } catch (err) {
      console.error("Reset error:", err);
    }
  }, [stopSimulation, fetchRecommendations]);

  // ── Simulation loop ──
  useEffect(() => {
    if (!isSimulating) return;

    const tick = async () => {
      try {
        const state = await simulateStep();
        const newTelemetry: TelemetryValues = {
          soc_percent: state.soc_percent,
          speed_kmh: state.speed_kmh,
          road_gradient_percent: state.road_gradient_percent,
          ambient_temp_c: state.ambient_temp_c,
          hvac_power_kw: state.hvac_power_kw,
          payload_kg: state.payload_kg,
        };
        const newPosition: [number, number] = [state.longitude, state.latitude];

        setTelemetry(newTelemetry);
        setPosition(newPosition);
        fetchRecommendations(newTelemetry, newPosition);
      } catch (err) {
        console.error("Simulation error:", err);
        stopSimulation();
      }
    };

    simulationRef.current = setInterval(tick, 2000);
    return () => {
      if (simulationRef.current) clearInterval(simulationRef.current);
    };
  }, [isSimulating, fetchRecommendations, stopSimulation]);

  // ── Station select handler ──
  const handleStationSelect = useCallback(
    (station: StationRecommendation) => {
      setSelectedStation(
        station.id === selectedStation ? null : station.id
      );
    },
    [selectedStation]
  );

  // ── Mobile tab state ──
  const [mobileTab, setMobileTab] = useState<"map" | "controls">("map");

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      {/* ═══ Header ═══ */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border/50 bg-card/50 px-3 sm:px-4 backdrop-blur-sm">
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Sidebar toggle — desktop only */}
          <Button
            size="sm"
            variant="ghost"
            className="hidden lg:flex h-8 w-8 p-0"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </Button>

          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20">
            <Zap className="h-4 w-4 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight">
              EV Charge Optimizer
            </h1>
            <p className="hidden sm:block text-[10px] text-muted-foreground">
              AI-Powered Range Prediction & Station Finder
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Simulation Controls */}
          <div className="flex items-center gap-1 rounded-lg border border-border/50 bg-muted/30 p-1">
            <Button
              size="sm"
              variant={isSimulating ? "default" : "ghost"}
              className="h-7 gap-1 text-xs"
              onClick={isSimulating ? stopSimulation : startSimulation}
            >
              {isSimulating ? (
                <>
                  <Pause className="h-3 w-3" /> <span className="hidden sm:inline">Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" /> <span className="hidden sm:inline">Simulate</span>
                </>
              )}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 gap-1 text-xs"
              onClick={resetSimulation}
            >
              <RotateCcw className="h-3 w-3" /> <span className="hidden sm:inline">Reset</span>
            </Button>
          </div>

          <Separator orientation="vertical" className="h-6 hidden sm:block" />

          {/* Status Badges — large screens only */}
          <div className="hidden xl:flex items-center gap-2">
            <Badge
              variant="outline"
              className="gap-1 text-[10px] border-emerald-500/30 text-emerald-400"
            >
              <Cpu className="h-3 w-3" /> ML Engine
            </Badge>
            <Badge
              variant="outline"
              className={`gap-1 text-[10px] ${
                isLoading
                  ? "border-yellow-500/30 text-yellow-400"
                  : "border-blue-500/30 text-blue-400"
              }`}
            >
              <Activity className="h-3 w-3" />
              {isLoading ? "Computing..." : "Ready"}
            </Badge>
          </div>

          <Separator orientation="vertical" className="h-6 hidden sm:block" />

          {/* Theme Toggle */}
          <Button
            size="sm"
            variant="ghost"
            className="h-8 w-8 p-0"
            onClick={toggleTheme}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-yellow-400" />
            ) : (
              <Moon className="h-4 w-4 text-blue-500" />
            )}
          </Button>
        </div>
      </header>

      {/* ═══ Mobile Tab Bar ═══ */}
      <div className="flex lg:hidden shrink-0 border-b border-border/50 bg-card/30">
        <button
          className={`flex-1 py-2 text-xs font-medium transition-colors ${
            mobileTab === "map"
              ? "border-b-2 border-emerald-500 text-emerald-400"
              : "text-muted-foreground hover:text-foreground"
          }`}
          onClick={() => setMobileTab("map")}
        >
          <MapPin className="inline h-3.5 w-3.5 mr-1" />
          Map
        </button>
        <button
          className={`flex-1 py-2 text-xs font-medium transition-colors ${
            mobileTab === "controls"
              ? "border-b-2 border-emerald-500 text-emerald-400"
              : "text-muted-foreground hover:text-foreground"
          }`}
          onClick={() => setMobileTab("controls")}
        >
          <Activity className="inline h-3.5 w-3.5 mr-1" />
          Controls & Stations
        </button>
      </div>

      {/* ═══ Main Content ═══ */}
      <div className="flex flex-1 overflow-hidden">
        {/* ── Left Sidebar (desktop) / Tab content (mobile) ── */}
        <aside
          className={`
            ${sidebarOpen ? "lg:w-[380px]" : "lg:w-0 lg:overflow-hidden lg:p-0 lg:border-0"}
            ${mobileTab === "controls" ? "flex" : "hidden lg:flex"}
            w-full shrink-0 flex-col gap-3 overflow-y-auto
            border-r border-border/50 bg-card/30 p-3
            transition-all duration-300
          `}
        >
          {/* Error banner */}
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
              <p className="font-semibold">Connection Error</p>
              <p className="mt-1 text-red-400/70">{error}</p>
              <p className="mt-1 text-red-400/50">
                Ensure the backend is running: <code>python run.py</code>
              </p>
            </div>
          )}

          <TelemetryControls
            values={telemetry}
            onChange={handleTelemetryChange}
          />

          <RangeStatsCard
            prediction={prediction}
            soc={telemetry.soc_percent}
          />

          <StationRankList
            stations={stations}
            onStationSelect={handleStationSelect}
            selectedStationId={selectedStation}
          />
        </aside>

        {/* ── Map Panel ── */}
        <main
          className={`
            ${mobileTab === "map" ? "flex" : "hidden lg:flex"}
            relative flex-1 min-w-0
          `}
        >
          <EVMap
            vehiclePosition={position}
            safeRangeKm={prediction?.safe_range_km ?? 0}
            stations={stations}
            selectedStationId={selectedStation}
            onStationSelect={handleStationSelect}
            mapTheme={theme}
          />

          {/* Map Overlay Stats */}
          <div className="absolute bottom-4 left-4 flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="bg-background/80 backdrop-blur-sm text-xs gap-1"
            >
              <Car className="h-3 w-3" />
              {telemetry.speed_kmh.toFixed(0)} km/h
            </Badge>
            <Badge
              variant="outline"
              className="bg-background/80 backdrop-blur-sm text-xs gap-1"
            >
              <MapPin className="h-3 w-3" />
              {position[1].toFixed(4)}°N, {position[0].toFixed(4)}°E
            </Badge>
            {prediction && (
              <Badge
                variant="outline"
                className="bg-emerald-500/10 border-emerald-500/30 text-emerald-400 backdrop-blur-sm text-xs gap-1"
              >
                <Zap className="h-3 w-3" />
                {prediction.safe_range_km.toFixed(1)} km range
              </Badge>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
