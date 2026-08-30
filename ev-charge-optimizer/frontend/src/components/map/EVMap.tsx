"use client";

import { useEffect, useRef, useCallback, useMemo, useState } from "react";
import {
  Map,
  useMap,
  MapMarker,
  MarkerContent,
  MarkerPopup,
  MarkerLabel,
  MapControls,
} from "@/components/ui/map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { StationRecommendation } from "@/lib/api";
import { Zap, Clock, DollarSign, Star, Navigation, MapPin } from "lucide-react";

// ═══════════════════════════════ GeoJSON Circle Helper ════════════════════

function createGeoJSONCircle(
  center: [number, number],
  radiusKm: number,
  points: number = 64
): GeoJSON.Feature<GeoJSON.Polygon> {
  const coords: [number, number][] = [];
  const distanceX =
    radiusKm / (111.32 * Math.cos((center[1] * Math.PI) / 180));
  const distanceY = radiusKm / 110.574;

  for (let i = 0; i < points; i++) {
    const theta = (i / points) * (2 * Math.PI);
    const x = distanceX * Math.cos(theta);
    const y = distanceY * Math.sin(theta);
    coords.push([center[0] + x, center[1] + y]);
  }
  coords.push(coords[0]); // Close the polygon

  return {
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [coords],
    },
  };
}

// ═══════════════════════════════ Range Circle Layer ═══════════════════════

function RangeCircleLayer({
  center,
  radiusKm,
}: {
  center: [number, number];
  radiusKm: number;
}) {
  const { map, isLoaded } = useMap();
  const sourceId = "range-circle-source";
  const fillLayerId = "range-circle-fill";
  const lineLayerId = "range-circle-line";

  useEffect(() => {
    if (!isLoaded || !map) return;

    const geojson = createGeoJSONCircle(center, radiusKm);

    // Check if source already exists
    if (map.getSource(sourceId)) {
      (map.getSource(sourceId) as any).setData(geojson);
    } else {
      map.addSource(sourceId, {
        type: "geojson",
        data: geojson,
      });

      map.addLayer({
        id: fillLayerId,
        type: "fill",
        source: sourceId,
        paint: {
          "fill-color": "#10b981",
          "fill-opacity": 0.08,
        },
      });

      map.addLayer({
        id: lineLayerId,
        type: "line",
        source: sourceId,
        paint: {
          "line-color": "#10b981",
          "line-width": 2,
          "line-opacity": 0.5,
          "line-dasharray": [4, 4],
        },
      });
    }

    return () => {
      // Cleanup on unmount
      if (map.getLayer(fillLayerId)) map.removeLayer(fillLayerId);
      if (map.getLayer(lineLayerId)) map.removeLayer(lineLayerId);
      if (map.getSource(sourceId)) map.removeSource(sourceId);
    };
  }, [isLoaded, map, center, radiusKm]);

  // Update data when center/radius changes without re-adding layers
  useEffect(() => {
    if (!isLoaded || !map) return;
    const source = map.getSource(sourceId) as any;
    if (source) {
      source.setData(createGeoJSONCircle(center, radiusKm));
    }
  }, [isLoaded, map, center, radiusKm]);

  return null;
}

// ═══════════════════════════════ Pulsating Vehicle Marker ═════════════════

function VehicleMarkerContent() {
  return (
    <div className="relative">
      {/* Pulse ring */}
      <div className="absolute -inset-3 animate-ping rounded-full bg-blue-500/30" />
      <div className="absolute -inset-2 animate-pulse rounded-full bg-blue-500/20" />
      {/* Core dot */}
      <div className="relative h-4 w-4 rounded-full border-2 border-white bg-blue-500 shadow-lg shadow-blue-500/40" />
    </div>
  );
}

// ═══════════════════════════════ Station Marker Content ═══════════════════

function MapRecenter({
  selectedStation,
}: {
  selectedStation?: StationRecommendation | null;
}) {
  const { map, isLoaded } = useMap();
  useEffect(() => {
    if (!isLoaded || !map || !selectedStation) return;
    map.flyTo({
      center: [selectedStation.longitude, selectedStation.latitude],
      zoom: 13.5,
      essential: true,
      duration: 1000,
    });
  }, [selectedStation, isLoaded, map]);
  return null;
}

function StationMarkerContent({
  power,
  isSelected,
}: {
  power: number;
  isSelected?: boolean;
}) {
  const color =
    power >= 100
      ? "bg-emerald-500 shadow-emerald-500/40 border-emerald-300"
      : power >= 50
      ? "bg-blue-500 shadow-blue-500/40 border-blue-300"
      : "bg-yellow-500 shadow-yellow-500/40 border-yellow-300";

  return (
    <div className="relative flex flex-col items-center">
      {isSelected && (
        <div className="absolute -inset-2.5 rounded-full border-2 border-emerald-400 animate-ping opacity-75 pointer-events-none" />
      )}
      <div
        className={`flex h-7 w-7 items-center justify-center rounded-full border-2 shadow-lg ${color} ${
          isSelected ? "scale-125 ring-2 ring-white ring-offset-1" : ""
        } transition-transform duration-200`}
      >
        <Zap className="h-3.5 w-3.5 text-white" />
      </div>
      {/* Pin tail */}
      <div
        className={`-mt-1 h-2 w-2 rotate-45 ${color.split(" ")[0]} border-b border-r ${color.split(" ")[2]}`}
      />
    </div>
  );
}

// ═══════════════════════════════ Station Popup ════════════════════════════

function StationPopupContent({
  station,
  vehiclePosition,
}: {
  station: StationRecommendation;
  vehiclePosition: [number, number];
}) {
  return (
    <div className="w-56 space-y-2">
      <div>
        <h3 className="font-semibold text-sm leading-tight text-foreground">{station.name}</h3>
        <div className="mt-1 flex items-center gap-1.5">
          <Badge
            variant="outline"
            className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-[10px]"
          >
            <Zap className="mr-0.5 h-3 w-3" />
            {station.charger_power_kw} kW
          </Badge>
          <Badge variant="outline" className="text-[10px]">
            {station.available_ports} ports
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <MapPin className="h-3 w-3" />
          {station.distance_km.toFixed(1)} km
        </div>
        <div className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {station.queue_wait_mins} min wait
        </div>
        <div className="flex items-center gap-1">
          <DollarSign className="h-3 w-3" />
          ₹{station.cost_per_kwh}/kWh
        </div>
        <div className="flex items-center gap-1">
          <Star className="h-3 w-3 text-yellow-400 fill-yellow-400" />
          {station.rating}
        </div>
      </div>

      <Button
        size="sm"
        className="w-full bg-blue-600 hover:bg-blue-700 text-xs text-white"
        onClick={() => {
          const origin = `${vehiclePosition[1]},${vehiclePosition[0]}`; // lat,lng
          const destination = `${station.latitude},${station.longitude}`;
          const url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`;
          window.open(url, "_blank");
        }}
      >
        <Navigation className="mr-1 h-3 w-3" />
        Route Here
      </Button>
    </div>
  );
}

// ═══════════════════════════════ Main EVMap Component ═════════════════════

interface EVMapProps {
  vehiclePosition: [number, number]; // [lng, lat]
  safeRangeKm: number;
  stations: StationRecommendation[];
  selectedStationId?: number | null;
  onStationSelect: (station: StationRecommendation) => void;
  mapTheme?: "dark" | "light";
}

export default function EVMap({
  vehiclePosition,
  safeRangeKm,
  stations,
  selectedStationId,
  onStationSelect,
  mapTheme = "dark",
}: EVMapProps) {
  const selectedStation = useMemo(
    () => stations.find((s) => s.id === selectedStationId) || null,
    [stations, selectedStationId]
  );

  return (
    <Map
      center={vehiclePosition}
      zoom={12}
      theme={mapTheme}
      className="h-full w-full rounded-none"
    >
      <MapControls position="top-right" showZoom showLocate={false} />
      <MapRecenter selectedStation={selectedStation} />

      {/* Range geofence circle */}
      {safeRangeKm > 0 && (
        <RangeCircleLayer center={vehiclePosition} radiusKm={safeRangeKm} />
      )}

      {/* Vehicle marker */}
      <MapMarker
        longitude={vehiclePosition[0]}
        latitude={vehiclePosition[1]}
        anchor="center"
      >
        <MarkerContent>
          <VehicleMarkerContent />
        </MarkerContent>
        <MarkerLabel>
          <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[10px] font-semibold text-blue-300 backdrop-blur-sm shadow-sm border border-blue-400/20">
            Your Vehicle
          </span>
        </MarkerLabel>
      </MapMarker>

      {/* Station markers */}
      {stations.map((station) => {
        const isSelected = selectedStationId === station.id;
        return (
          <MapMarker
            key={station.id}
            longitude={station.longitude}
            latitude={station.latitude}
            anchor="bottom"
            onClick={() => onStationSelect(station)}
          >
            <MarkerContent>
              <StationMarkerContent
                power={station.charger_power_kw}
                isSelected={isSelected}
              />
            </MarkerContent>
            <MarkerPopup closeButton>
              <StationPopupContent
                station={station}
                vehiclePosition={vehiclePosition}
              />
            </MarkerPopup>
          </MapMarker>
        );
      })}
    </Map>
  );
}
