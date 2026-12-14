// Minimum distance between two labels in pixels, wide enough for labels like 12:34.5.
const MIN_LABEL_SPACING = 80;
// Tick indices are computed by division, which can miss ticks like 0.3 = 3 * 0.1 by a rounding error.
const TICK_INDEX_TOLERANCE = 1e-9;

// Label intervals from fine to coarse, each with the number of ticks per label and the fraction digits of its labels.
const RULER_INTERVALS: readonly RulerInterval[] = [
  { labelStep: 0.01, ticksPerLabel: 5, fractionDigits: 2 },
  { labelStep: 0.02, ticksPerLabel: 4, fractionDigits: 2 },
  { labelStep: 0.05, ticksPerLabel: 5, fractionDigits: 2 },
  { labelStep: 0.1, ticksPerLabel: 5, fractionDigits: 1 },
  { labelStep: 0.2, ticksPerLabel: 4, fractionDigits: 1 },
  { labelStep: 0.5, ticksPerLabel: 5, fractionDigits: 1 },
  { labelStep: 1, ticksPerLabel: 4, fractionDigits: 0 },
  { labelStep: 2, ticksPerLabel: 4, fractionDigits: 0 },
  { labelStep: 5, ticksPerLabel: 5, fractionDigits: 0 },
  { labelStep: 10, ticksPerLabel: 5, fractionDigits: 0 },
  { labelStep: 15, ticksPerLabel: 3, fractionDigits: 0 },
  { labelStep: 30, ticksPerLabel: 3, fractionDigits: 0 },
  { labelStep: 60, ticksPerLabel: 4, fractionDigits: 0 },
  { labelStep: 120, ticksPerLabel: 4, fractionDigits: 0 },
  { labelStep: 300, ticksPerLabel: 5, fractionDigits: 0 },
  { labelStep: 600, ticksPerLabel: 5, fractionDigits: 0 },
];

type RulerInterval = {
  /** Seconds between two labels. */
  labelStep: number;
  ticksPerLabel: number;
  fractionDigits: number;
};

export type RulerScale = RulerInterval & {
  /** Seconds between two ticks. */
  tickStep: number;
};

export type RulerTick = {
  /** Time in seconds. */
  time: number;
  isLabeled: boolean;
};

/** Selects the finest label interval whose labels are at least 80 pixels apart at the zoom level. */
export function getRulerScale(pixelsPerSecond: number): RulerScale {
  const interval =
    RULER_INTERVALS.find(({ labelStep }) => labelStep * pixelsPerSecond >= MIN_LABEL_SPACING) ??
    RULER_INTERVALS[RULER_INTERVALS.length - 1];

  return { ...interval, tickStep: interval.labelStep / interval.ticksPerLabel };
}

/** Ticks from the start time up to, but excluding, the end time. Ticks before 0 are omitted. */
export function getRulerTicks(scale: RulerScale, startTime: number, endTime: number): RulerTick[] {
  const firstIndex = Math.max(0, Math.ceil(startTime / scale.tickStep - TICK_INDEX_TOLERANCE));
  const endIndex = Math.ceil(endTime / scale.tickStep - TICK_INDEX_TOLERANCE);
  const ticks: RulerTick[] = [];

  for (let index = firstIndex; index < endIndex; index++) {
    ticks.push({ time: index * scale.tickStep, isLabeled: index % scale.ticksPerLabel === 0 });
  }

  return ticks;
}
