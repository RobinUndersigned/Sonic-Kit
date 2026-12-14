import {
  clampNumber,
  interpolateLogarithmic,
  normalizeLogarithmic,
} from "./scale-math";

export const RESPONSE_CHART_MIN_FREQUENCY = 20;
export const RESPONSE_CHART_MIN_DB = -24;
export const RESPONSE_CHART_MAX_DB = 24;
export const RESPONSE_CHART_DB_GRID = [-24, -12, 0, 12, 24];
export const RESPONSE_CHART_HZ_GRID = [50, 100, 200, 500, 1000, 2000, 5000, 10000];
export const RESPONSE_CHART_PLOT_RADIUS = 8;

const RESPONSE_CHART_MAX_FREQUENCY = 20_000;
const RESPONSE_CHART_PADDING = 14;
const MIN_CHART_SAMPLE_RATE = 8_000;
const FALLBACK_SAMPLE_RATE = 44_100;

/**
 * Geometry of a frequency response chart with a logarithmic frequency axis and a linear dB axis.
 */
export type ResponseChartFrame = {
  width: number;
  height: number;
  padding: number;
  innerWidth: number;
  innerHeight: number;
  sampleRate: number;
  nyquist: number;
  maxFrequency: number;
};

/**
 * Creates the chart geometry for an SVG view box of the given size.
 * The frequency axis ends at 20 kHz or just below the Nyquist frequency of the sample rate.
 */
export function createResponseChartFrame(
  width: number,
  height: number,
  sampleRate: number,
): ResponseChartFrame {
  const chartSampleRate = Math.max(MIN_CHART_SAMPLE_RATE, sampleRate || FALLBACK_SAMPLE_RATE);
  const nyquist = chartSampleRate / 2;

  return {
    width,
    height,
    padding: RESPONSE_CHART_PADDING,
    innerWidth: width - RESPONSE_CHART_PADDING * 2,
    innerHeight: height - RESPONSE_CHART_PADDING * 2,
    sampleRate: chartSampleRate,
    nyquist,
    maxFrequency: Math.min(RESPONSE_CHART_MAX_FREQUENCY, nyquist - 1),
  };
}

/**
 * Returns the frequency at a normalized horizontal position (0 to 1) of the chart.
 */
export function getChartFrequency(frame: ResponseChartFrame, position: number): number {
  return interpolateLogarithmic(RESPONSE_CHART_MIN_FREQUENCY, frame.maxFrequency, position);
}

export function frequencyToX(frame: ResponseChartFrame, frequency: number): number {
  return (
    frame.padding +
    normalizeLogarithmic(frequency, RESPONSE_CHART_MIN_FREQUENCY, frame.maxFrequency) * frame.innerWidth
  );
}

export function xToFrequency(frame: ResponseChartFrame, x: number): number {
  return getChartFrequency(frame, clampNumber((x - frame.padding) / frame.innerWidth, 0, 1));
}

export function dbToY(frame: ResponseChartFrame, db: number): number {
  return dbToUnclampedY(frame, clampNumber(db, RESPONSE_CHART_MIN_DB, RESPONSE_CHART_MAX_DB));
}

/**
 * Maps a dB value to y without limiting it to the visible dB range.
 * Use it for curves that are clipped to the plot area, so steep cuts leave the chart instead of running along its border.
 */
export function dbToUnclampedY(frame: ResponseChartFrame, db: number): number {
  const normalized = (db - RESPONSE_CHART_MIN_DB) / (RESPONSE_CHART_MAX_DB - RESPONSE_CHART_MIN_DB);

  return frame.padding + (frame.innerHeight - normalized * frame.innerHeight);
}

export function yToDb(frame: ResponseChartFrame, y: number): number {
  const normalized = clampNumber((frame.padding + frame.innerHeight - y) / frame.innerHeight, 0, 1);

  return RESPONSE_CHART_MIN_DB + normalized * (RESPONSE_CHART_MAX_DB - RESPONSE_CHART_MIN_DB);
}

/**
 * Creates the SVG path of a response curve. The dB values are not limited, so clip the path to the plot area.
 */
export function createResponseLinePath(
  frame: ResponseChartFrame,
  frequencies: readonly number[],
  responseDb: readonly number[],
): string {
  return frequencies
    .map((frequency, index) => {
      const x = frequencyToX(frame, frequency).toFixed(2);
      const y = dbToUnclampedY(frame, responseDb[index]).toFixed(2);

      return `${index === 0 ? "M" : "L"}${x},${y}`;
    })
    .join(" ");
}

/**
 * Creates the SVG path of the area between a response curve and a horizontal baseline.
 */
export function createResponseAreaPath(
  frame: ResponseChartFrame,
  frequencies: readonly number[],
  responseDb: readonly number[],
  baselineY: number,
): string {
  const firstX = frequencyToX(frame, frequencies[0]).toFixed(2);
  const lastX = frequencyToX(frame, frequencies[frequencies.length - 1]).toFixed(2);
  const y = baselineY.toFixed(2);

  return `${createResponseLinePath(frame, frequencies, responseDb)} L${lastX},${y} L${firstX},${y} Z`;
}
