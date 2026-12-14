/**
 * Limits a value to the inclusive range from `min` to `max`.
 */
export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Maps a normalized position (0 to 1) to a value on a logarithmic scale.
 * Both bounds must be positive.
 */
export function interpolateLogarithmic(min: number, max: number, position: number): number {
  return min * Math.pow(max / min, position);
}

/**
 * Maps a value on a logarithmic scale to its normalized position (0 to 1).
 * The value and both bounds must be positive.
 */
export function normalizeLogarithmic(value: number, min: number, max: number): number {
  return Math.log(value / min) / Math.log(max / min);
}

/**
 * Rounds a value to the closest multiple of `step` without floating point artifacts like 0.30000000000000004.
 */
export function roundToStep(value: number, step: number): number {
  const rounded = Math.round(value / step) * step;
  const stepDecimals = step.toString().split(".")[1]?.length ?? 0;

  return Number(rounded.toFixed(stepDecimals));
}
