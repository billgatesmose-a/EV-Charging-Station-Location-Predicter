"use client";

import { useState, useCallback } from "react";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Gauge,
  Thermometer,
  Wind,
  Mountain,
  Weight,
  Zap,
} from "lucide-react";

export interface TelemetryValues {
  soc_percent: number;
  speed_kmh: number;
  road_gradient_percent: number;
  ambient_temp_c: number;
  hvac_power_kw: number;
  payload_kg: number;
}

interface TelemetryControlsProps {
  values: TelemetryValues;
  onChange: (values: TelemetryValues) => void;
}

interface SliderRowProps {
  icon: React.ReactNode;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (val: number) => void;
  color?: string;
}

function SliderRow({
  icon,
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  color = "text-blue-400",
}: SliderRowProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className={color}>{icon}</span>
          <span className="text-xs font-medium text-muted-foreground">
            {label}
          </span>
        </div>
        <Badge variant="secondary" className="font-mono text-[10px] tabular-nums h-5 px-1.5">
          {value.toFixed(step < 1 ? 1 : 0)} {unit}
        </Badge>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(val) => {
          if (Array.isArray(val)) {
            onChange(val[0]);
          } else if (typeof val === "number") {
            onChange(val);
          }
        }}
        className="cursor-pointer"
      />
    </div>
  );
}

export default function TelemetryControls({
  values,
  onChange,
}: TelemetryControlsProps) {
  const update = useCallback(
    (key: keyof TelemetryValues, val: number) => {
      onChange({ ...values, [key]: val });
    },
    [values, onChange]
  );

  return (
    <Card className="border-border/50 bg-card/80 backdrop-blur-sm shadow-sm">
      <CardHeader className="pb-2 pt-3 px-3.5 border-b border-border/30">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Zap className="h-3.5 w-3.5 text-yellow-400 fill-yellow-400" />
            Vehicle Telemetry
          </CardTitle>
          <Badge
            variant="outline"
            className="text-[10px] bg-emerald-500/10 text-emerald-400 border-emerald-500/30 px-2 py-0.5 font-medium"
          >
            Scroll for 6 Inputs ↓
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {/* Scrollable container with visible custom scrollbar */}
        <div className="h-[210px] overflow-y-auto custom-scrollbar p-3.5 space-y-3.5 pr-2.5">
          {/* 1. Battery SOC */}
          <SliderRow
            icon={<Gauge className="h-3.5 w-3.5" />}
            label="Battery SOC"
            value={values.soc_percent}
            min={0}
            max={100}
            step={1}
            unit="%"
            onChange={(v) => update("soc_percent", v)}
            color="text-green-400"
          />

          {/* 2. Speed */}
          <SliderRow
            icon={<Wind className="h-3.5 w-3.5" />}
            label="Speed"
            value={values.speed_kmh}
            min={0}
            max={180}
            step={1}
            unit="km/h"
            onChange={(v) => update("speed_kmh", v)}
            color="text-blue-400"
          />

          {/* 3. Road Gradient */}
          <SliderRow
            icon={<Mountain className="h-3.5 w-3.5" />}
            label="Road Gradient"
            value={values.road_gradient_percent}
            min={-10}
            max={10}
            step={0.5}
            unit="%"
            onChange={(v) => update("road_gradient_percent", v)}
            color="text-orange-400"
          />

          {/* 4. Ambient Temp */}
          <SliderRow
            icon={<Thermometer className="h-3.5 w-3.5" />}
            label="Ambient Temp"
            value={values.ambient_temp_c}
            min={-10}
            max={50}
            step={1}
            unit="°C"
            onChange={(v) => update("ambient_temp_c", v)}
            color="text-red-400"
          />

          {/* 5. HVAC Power */}
          <SliderRow
            icon={<Zap className="h-3.5 w-3.5" />}
            label="HVAC Power"
            value={values.hvac_power_kw}
            min={0}
            max={5}
            step={0.1}
            unit="kW"
            onChange={(v) => update("hvac_power_kw", v)}
            color="text-cyan-400"
          />

          {/* 6. Payload */}
          <SliderRow
            icon={<Weight className="h-3.5 w-3.5" />}
            label="Payload"
            value={values.payload_kg}
            min={0}
            max={500}
            step={10}
            unit="kg"
            onChange={(v) => update("payload_kg", v)}
            color="text-purple-400"
          />
        </div>
      </CardContent>
    </Card>
  );
}
