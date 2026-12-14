import { filterTypeUsesGain } from "@sonic-kit/audio-core";
import {
  createResponseAreaPath,
  createResponseChartFrame,
  createResponseLinePath,
  dbToY,
  getChartFrequency,
  ResponseChartGrid,
  RESPONSE_CHART_MIN_FREQUENCY,
  RESPONSE_CHART_PLOT_RADIUS,
  type ResponseChartFrame,
} from "@sonic-kit/audio-ui";
import { useId } from "react";
import type { FilterEffect, ThreeBandEqEffect } from "../project/project-types";
import { getEffectLabel } from "./effect-catalog";
import { getEffectResponseDb } from "./effect-response";
import { getEffectStages } from "./effect-stages";

type EffectResponseChartProps = {
  effect: FilterEffect | ThreeBandEqEffect;
  sampleRate: number;
};

const CHART_WIDTH = 240;
const CHART_HEIGHT = 150;
const CURVE_SAMPLES = 160;
const CURVE_COLOR = "#67e8f9";

/** Frequency response of a filter or a three-band EQ. A bypassed effect shows its settings, its card dims them. */
export function EffectResponseChart({ effect, sampleRate }: EffectResponseChartProps) {
  const clipPathId = `effect-response-${useId().replace(/[^\w-]/g, "")}`;
  const frame = createResponseChartFrame(CHART_WIDTH, CHART_HEIGHT, sampleRate);
  const frequencies = getCurveFrequencies(frame, effect);
  const responseDb = getEffectResponseDb(
    getEffectStages({ ...effect, enabled: true }, frame.sampleRate),
    frequencies,
    frame.sampleRate,
  );
  // Cuts and notches attenuate towards -inf dB, so a fill would cover their whole stop band.
  const showsArea = effect.type === "three-band-eq" || filterTypeUsesGain(effect.filterType);

  return (
    <svg
      viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
      role="img"
      aria-label={`${getEffectLabel(effect.type)} frequency response`}
      className="h-[150px] w-[240px] shrink-0"
    >
      <defs>
        <clipPath id={clipPathId}>
          <rect
            x={frame.padding}
            y={frame.padding}
            width={frame.innerWidth}
            height={frame.innerHeight}
            rx={RESPONSE_CHART_PLOT_RADIUS}
          />
        </clipPath>
      </defs>
      <ResponseChartGrid frame={frame} />
      <g clipPath={`url(#${clipPathId})`}>
        {showsArea && (
          <path
            d={createResponseAreaPath(frame, frequencies, responseDb, dbToY(frame, 0))}
            fill={CURVE_COLOR}
            fillOpacity={0.12}
          />
        )}
        <path d={createResponseLinePath(frame, frequencies, responseDb)} fill="none" stroke={CURVE_COLOR} strokeWidth={2} />
      </g>
    </svg>
  );
}

/** Logarithmically spaced frequencies plus the frequencies of the effect, so peaks and notches reach their full depth. */
function getCurveFrequencies(frame: ResponseChartFrame, effect: FilterEffect | ThreeBandEqEffect): number[] {
  const effectFrequencies =
    effect.type === "filter" ? [effect.frequency] : [effect.lowFrequency, effect.midFrequency, effect.highFrequency];

  return [
    ...Array.from({ length: CURVE_SAMPLES }, (_, index) => getChartFrequency(frame, index / (CURVE_SAMPLES - 1))),
    ...effectFrequencies.filter(
      frequency => frequency > RESPONSE_CHART_MIN_FREQUENCY && frequency < frame.maxFrequency,
    ),
  ].sort((first, second) => first - second);
}
