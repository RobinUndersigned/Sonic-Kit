import {
  clampFrequency,
  createBiquadCoefficients,
  filterTypeUsesGain,
  getBiquadMagnitudeDb,
} from "@sonic-kit/audio-core";
import { ResponseChartGrid } from "./ResponseChartGrid.tsx";
import {
  createResponseChartFrame,
  dbToY,
  frequencyToX,
  getChartFrequency,
  RESPONSE_CHART_MIN_FREQUENCY,
} from "./response-chart";
import { clampNumber } from "../utils/scale-math";

type FilterUiType = "lowpass" | "highpass" | "peaking" | "lowshelf" | "highshelf";

type FilterResponseChartProps = {
  enabled: boolean;
  type: FilterUiType;
  frequency: number;
  q: number;
  gainDb: number;
  sampleRate: number;
};

const CHART_WIDTH = 720;
const CHART_HEIGHT = 220;
const CHART_SAMPLES = 160;

export function FilterResponseChart({
  enabled,
  type,
  frequency,
  q,
  gainDb,
  sampleRate,
}: FilterResponseChartProps) {
  const frame = createResponseChartFrame(CHART_WIDTH, CHART_HEIGHT, sampleRate);
  const safeFrequency = clampFrequency(
    clampNumber(
      frequency,
      RESPONSE_CHART_MIN_FREQUENCY,
      Math.max(RESPONSE_CHART_MIN_FREQUENCY, frame.nyquist - 1),
    ),
    frame.sampleRate,
  );
  const safeQ = clampNumber(q, 0.01, 50);
  const safeGainDb = clampNumber(gainDb, -36, 36);

  const coefficients = createBiquadCoefficients({
    type,
    frequency: safeFrequency,
    sampleRate: frame.sampleRate,
    q: safeQ,
    gainDb: safeGainDb,
  });

  const points: string[] = [];

  for (let i = 0; i < CHART_SAMPLES; i++) {
    const normalized = i / (CHART_SAMPLES - 1);
    const x = frame.padding + normalized * frame.innerWidth;
    const hz = getChartFrequency(frame, normalized);
    const db = enabled ? getBiquadMagnitudeDb(coefficients, hz, frame.sampleRate) : 0;
    const y = dbToY(frame, db);

    points.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }

  const markerX = frequencyToX(frame, safeFrequency);

  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
      <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
        <span>Filter response</span>
        <span>
          {type} - {Math.round(safeFrequency)} Hz - Q {safeQ.toFixed(2)}
          {filterTypeUsesGain(type) ? ` - ${safeGainDb.toFixed(1)} dB` : ""}
        </span>
      </div>

      <svg viewBox={`0 0 ${frame.width} ${frame.height}`} className="h-44 w-full">
        <ResponseChartGrid frame={frame} />

        <polyline
          points={points.join(" ")}
          fill="none"
          className={enabled ? "stroke-cyan-300" : "stroke-slate-500"}
          strokeWidth={2}
        />

        <line
          x1={markerX}
          y1={frame.padding}
          x2={markerX}
          y2={frame.padding + frame.innerHeight}
          className={enabled ? "stroke-cyan-400/70" : "stroke-slate-500/60"}
          strokeWidth={1}
        />
      </svg>
    </div>
  );
}
