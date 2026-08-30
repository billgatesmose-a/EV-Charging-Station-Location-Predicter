"use client";

import { useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { StationRecommendation } from "@/lib/api";
import {
  Zap,
  MapPin,
  Clock,
  DollarSign,
  Star,
  Navigation,
  ChevronLeft,
  ChevronRight,
  BatteryCharging,
  Layers,
  Sparkles,
} from "lucide-react";

interface StationBottomBarProps {
  stations: StationRecommendation[];
  onStationSelect: (station: StationRecommendation) => void;
  selectedStationId?: number | null;
}

function getScoreBadge(score: number): {
  className: string;
} {
  if (score >= 0.4)
    return {
      className: "bg-emerald-500/20 text-emerald-400 border-emerald-500/40",
    };
  if (score >= 0.2)
    return {
      className: "bg-yellow-500/20 text-yellow-400 border-yellow-500/40",
    };
  return {
    className: "bg-orange-500/20 text-orange-400 border-orange-500/40",
  };
}

function getPowerBadge(power: number): {
  className: string;
} {
  if (power >= 120)
    return {
      className: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    };
  if (power >= 50)
    return {
      className: "bg-blue-500/20 text-blue-300 border-blue-500/40",
    };
  return {
    className: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  };
}

export default function StationBottomBar({
  stations,
  onStationSelect,
  selectedStationId,
}: StationBottomBarProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const handleScroll = (direction: "left" | "right") => {
    if (!scrollContainerRef.current) return;
    const scrollAmount = direction === "left" ? -340 : 340;
    scrollContainerRef.current.scrollBy({
      left: scrollAmount,
      behavior: "smooth",
    });
  };

  return (
    <footer className="w-full shrink-0 border-t border-border/60 bg-card/90 backdrop-blur-md transition-all">
      {/* Top summary bar inside footer */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border/40">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-500/20 text-blue-400">
            <Navigation className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-foreground">
            Available Stations
          </span>
          <Badge
            variant="outline"
            className="ml-1 bg-emerald-500/10 text-emerald-400 border-emerald-500/30 text-[10px] tabular-nums"
          >
            <Sparkles className="mr-1 h-3 w-3 inline" />
            {stations.length} Optimal Candidates
          </Badge>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            className="h-7 w-7 p-0 rounded-md bg-muted/30 hover:bg-muted/60"
            onClick={() => handleScroll("left")}
            aria-label="Scroll left"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 w-7 p-0 rounded-md bg-muted/30 hover:bg-muted/60"
            onClick={() => handleScroll("right")}
            aria-label="Scroll right"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Horizontal station cards row */}
      <div
        ref={scrollContainerRef}
        className="flex gap-3 overflow-x-auto px-4 py-2.5 scrollbar-thin scrollbar-thumb-muted/40 scroll-smooth items-stretch"
        style={{ scrollbarWidth: "thin" }}
      >
        {stations.length === 0 ? (
          <div className="flex h-24 w-full items-center justify-center rounded-lg border border-dashed border-border/60 bg-muted/20 text-xs text-muted-foreground gap-2">
            <MapPin className="h-4 w-4 text-muted-foreground/50" />
            No charging stations reachable within the current safe range. Try increasing SOC or reducing speed.
          </div>
        ) : (
          stations.map((station, index) => {
            const isSelected = selectedStationId === station.id;
            const scoreBadge = getScoreBadge(station.score);
            const powerBadge = getPowerBadge(station.charger_power_kw);

            return (
              <div
                key={station.id}
                onClick={() => onStationSelect(station)}
                className={`group relative shrink-0 w-[300px] cursor-pointer rounded-xl border p-3 transition-all duration-200 hover:shadow-lg ${
                  isSelected
                    ? "border-emerald-500/80 bg-emerald-500/10 shadow-emerald-500/10 shadow-md ring-1 ring-emerald-500/40"
                    : "border-border/50 bg-card/60 hover:bg-muted/40 hover:border-border"
                }`}
              >
                {/* Header with rank, name, score */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tabular-nums ${
                        index === 0
                          ? "bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/50"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <h4 className="truncate text-xs font-semibold text-foreground group-hover:text-emerald-400 transition-colors">
                      {station.name}
                    </h4>
                  </div>
                  <Badge
                    variant="outline"
                    className={`shrink-0 text-[10px] font-mono h-4.5 px-1.5 ${scoreBadge.className}`}
                  >
                    ★ {station.score.toFixed(2)}
                  </Badge>
                </div>

                {/* Metrics 2x2 Grid */}
                <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0 text-blue-400" />
                    <span className="tabular-nums font-medium text-foreground">
                      {station.distance_km.toFixed(1)} km
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3 shrink-0 text-yellow-400" />
                    <span className="tabular-nums">
                      {station.queue_wait_mins}m wait
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <DollarSign className="h-3 w-3 shrink-0 text-green-400" />
                    <span className="tabular-nums">
                      ₹{station.cost_per_kwh}/kWh
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Star className="h-3 w-3 shrink-0 text-amber-400 fill-amber-400" />
                    <span className="tabular-nums font-medium text-foreground">
                      {station.rating}
                    </span>
                    <span className="text-[9px] text-muted-foreground/80">
                      ({station.available_ports} ports)
                    </span>
                  </div>
                </div>

                {/* Footer with power & charge time */}
                <div className="mt-2.5 flex items-center justify-between border-t border-border/40 pt-1.5">
                  <Badge
                    variant="outline"
                    className={`text-[9px] font-semibold px-1.5 h-4.5 gap-1 ${powerBadge.className}`}
                  >
                    <Zap className="h-2.5 w-2.5 fill-current" />
                    {station.charger_power_kw} kW
                  </Badge>
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <BatteryCharging className="h-3 w-3 text-emerald-400" />
                    <span className="tabular-nums font-medium text-foreground">
                      ~{station.charge_time_mins} min
                    </span>
                    <span className="text-[9px] text-muted-foreground">to 80%</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </footer>
  );
}
