"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { StationRecommendation } from "@/lib/api";
import {
  Zap,
  MapPin,
  Clock,
  DollarSign,
  Star,
  Navigation,
  ChevronRight,
  BatteryCharging,
} from "lucide-react";

interface StationRankListProps {
  stations: StationRecommendation[];
  onStationSelect: (station: StationRecommendation) => void;
  selectedStationId?: number | null;
}

function getScoreColor(score: number): string {
  if (score >= 0.4) return "text-emerald-400";
  if (score >= 0.2) return "text-yellow-400";
  return "text-orange-400";
}

function getScoreBadge(score: number): {
  variant: "default" | "secondary" | "destructive" | "outline";
  className: string;
} {
  if (score >= 0.4)
    return {
      variant: "default",
      className: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    };
  if (score >= 0.2)
    return {
      variant: "default",
      className: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    };
  return {
    variant: "default",
    className: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  };
}

function getPowerColor(power: number): string {
  if (power >= 100) return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
  if (power >= 50) return "bg-blue-500/20 text-blue-400 border-blue-500/30";
  return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
}

function StationCard({
  station,
  rank,
  onSelect,
  isSelected,
}: {
  station: StationRecommendation;
  rank: number;
  onSelect: () => void;
  isSelected: boolean;
}) {
  const scoreBadge = getScoreBadge(station.score);

  return (
    <div
      className={`group cursor-pointer rounded-lg border p-3 transition-all duration-200 hover:bg-muted/50 ${
        isSelected
          ? "border-emerald-500/50 bg-emerald-500/5"
          : "border-border/30 bg-card/50"
      }`}
      onClick={onSelect}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold tabular-nums">
            {rank}
          </span>
          <h4 className="truncate text-sm font-semibold">{station.name}</h4>
        </div>
        <Badge variant="outline" className={`shrink-0 text-[10px] ${scoreBadge.className}`}>
          {station.score.toFixed(2)}
        </Badge>
      </div>

      {/* Info Grid */}
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="tabular-nums">{station.distance_km.toFixed(1)} km</span>
        </div>
        <div className="flex items-center gap-1">
          <Clock className="h-3 w-3 shrink-0" />
          <span className="tabular-nums">{station.queue_wait_mins} min wait</span>
        </div>
        <div className="flex items-center gap-1">
          <DollarSign className="h-3 w-3 shrink-0" />
          <span className="tabular-nums">₹{station.cost_per_kwh}/kWh</span>
        </div>
        <div className="flex items-center gap-1">
          <Star className="h-3 w-3 shrink-0 text-yellow-400" />
          <span className="tabular-nums">{station.rating}</span>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-2 flex items-center justify-between">
        <Badge variant="outline" className={`text-[10px] ${getPowerColor(station.charger_power_kw)}`}>
          <Zap className="mr-1 h-3 w-3" />
          {station.charger_power_kw} kW
        </Badge>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground tabular-nums">
            <BatteryCharging className="mr-0.5 inline h-3 w-3" />
            ~{station.charge_time_mins} min to 80%
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </div>
      </div>
    </div>
  );
}

export default function StationRankList({
  stations,
  onStationSelect,
  selectedStationId,
}: StationRankListProps) {
  return (
    <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
      <CardHeader className="pb-1 pt-3 px-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Navigation className="h-3.5 w-3.5 text-blue-400" />
            Nearby Stations
          </CardTitle>
          <Badge variant="secondary" className="text-[10px] tabular-nums h-5 px-1.5">
            {stations.length} reachable
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="max-h-[420px] px-3 pb-3">
          {stations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <MapPin className="mb-2 h-8 w-8 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">
                No stations within safe range
              </p>
              <p className="text-xs text-muted-foreground/60">
                Try increasing SOC or reducing speed
              </p>
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              {stations.map((station, index) => (
                <StationCard
                  key={station.id}
                  station={station}
                  rank={index + 1}
                  onSelect={() => onStationSelect(station)}
                  isSelected={selectedStationId === station.id}
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
