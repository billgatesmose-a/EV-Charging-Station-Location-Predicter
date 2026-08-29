"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import type { RangePrediction } from "@/lib/api";
import {
  Battery,
  BatteryWarning,
  BatteryFull,
  AlertTriangle,
  TrendingDown,
  Fuel,
  Shield,
} from "lucide-react";

interface RangeStatsCardProps {
  prediction: RangePrediction | null;
  soc: number;
}

function BatteryGauge({ soc, status }: { soc: number; status: string }) {
  // SVG arc battery gauge
  const radius = 60;
  const strokeWidth = 10;
  const circumference = 2 * Math.PI * radius;
  const fillPercent = Math.max(0, Math.min(100, soc));
  const dashOffset = circumference * (1 - fillPercent / 100);

  const statusColors: Record<string, string> = {
    critical: "#ef4444",
    warning: "#f59e0b",
    normal: "#22c55e",
    good: "#10b981",
  };

  const glowColor = statusColors[status] || "#22c55e";

  return (
    <div className="relative mx-auto flex items-center justify-center">
      <svg width="150" height="150" viewBox="0 0 150 150">
        {/* Background circle */}
        <circle
          cx="75"
          cy="75"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-muted/30"
          strokeLinecap="round"
          transform="rotate(-90 75 75)"
        />
        {/* Animated fill circle */}
        <circle
          cx="75"
          cy="75"
          r={radius}
          fill="none"
          stroke={glowColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 75 75)"
          style={{
            transition: "stroke-dashoffset 0.8s ease-in-out, stroke 0.5s ease",
            filter: `drop-shadow(0 0 6px ${glowColor}40)`,
          }}
        />
      </svg>
      {/* Center text */}
      <div className="absolute flex flex-col items-center">
        <span
          className="text-3xl font-bold tabular-nums"
          style={{ color: glowColor }}
        >
          {soc.toFixed(0)}%
        </span>
        <span className="text-xs text-muted-foreground">SOC</span>
      </div>
    </div>
  );
}

export default function RangeStatsCard({ prediction, soc }: RangeStatsCardProps) {
  const status = prediction?.status || "normal";

  const alertStyles: Record<string, { bg: string; border: string; icon: React.ReactNode }> = {
    critical: {
      bg: "bg-red-500/10",
      border: "border-red-500/30",
      icon: <AlertTriangle className="h-4 w-4 text-red-400" />,
    },
    warning: {
      bg: "bg-yellow-500/10",
      border: "border-yellow-500/30",
      icon: <BatteryWarning className="h-4 w-4 text-yellow-400" />,
    },
    normal: {
      bg: "bg-green-500/10",
      border: "border-green-500/30",
      icon: <Battery className="h-4 w-4 text-green-400" />,
    },
    good: {
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/30",
      icon: <BatteryFull className="h-4 w-4 text-emerald-400" />,
    },
  };

  const alertStyle = alertStyles[status] || alertStyles.normal;

  return (
    <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Fuel className="h-4 w-4 text-emerald-400" />
          Range Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Battery Gauge */}
        <BatteryGauge soc={soc} status={status} />

        {/* Stats Grid */}
        {prediction && (
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-muted/30 p-3 text-center">
              <div className="flex items-center justify-center gap-1 text-muted-foreground">
                <TrendingDown className="h-3 w-3" />
                <span className="text-[10px] uppercase tracking-wider">
                  Consumption
                </span>
              </div>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {(prediction.consumption_kwh_per_km * 1000).toFixed(0)}
              </p>
              <p className="text-[10px] text-muted-foreground">Wh/km</p>
            </div>
            <div className="rounded-lg bg-muted/30 p-3 text-center">
              <div className="flex items-center justify-center gap-1 text-muted-foreground">
                <Battery className="h-3 w-3" />
                <span className="text-[10px] uppercase tracking-wider">
                  Energy
                </span>
              </div>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {prediction.battery_energy_kwh.toFixed(1)}
              </p>
              <p className="text-[10px] text-muted-foreground">kWh</p>
            </div>
            <div className="rounded-lg bg-muted/30 p-3 text-center">
              <div className="flex items-center justify-center gap-1 text-muted-foreground">
                <Fuel className="h-3 w-3" />
                <span className="text-[10px] uppercase tracking-wider">
                  Usable Range
                </span>
              </div>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
                {prediction.usable_range_km.toFixed(1)}
              </p>
              <p className="text-[10px] text-muted-foreground">km</p>
            </div>
            <div className="rounded-lg bg-muted/30 p-3 text-center">
              <div className="flex items-center justify-center gap-1 text-muted-foreground">
                <Shield className="h-3 w-3" />
                <span className="text-[10px] uppercase tracking-wider">
                  Safe Range
                </span>
              </div>
              <p className="mt-1 text-lg font-bold tabular-nums text-emerald-400">
                {prediction.safe_range_km.toFixed(1)}
              </p>
              <p className="text-[10px] text-muted-foreground">km</p>
            </div>
          </div>
        )}

        {/* Status Alert */}
        {prediction && (
          <Alert className={`${alertStyle.bg} ${alertStyle.border}`}>
            {alertStyle.icon}
            <AlertDescription className="text-xs">
              {prediction.status_message}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
