import { clampNumber, interpolateLogarithmic, normalizeLogarithmic, roundToStep } from "@sonic-kit/audio-ui";

/** Values that a knob can set. */
export type KnobRange = {
  min: number;
  max: number;
  /** Resolution of the value. Every value the knob sets is a multiple of it. */
  step: number;
  /** A logarithmic scale gives every octave the same knob travel. It requires positive bounds. */
  scale: "linear" | "logarithmic";
};

/**
 * Returns the knob position of a value.
 *
 * @returns Position from 0 at `min` to 1 at `max`. Values outside the range return the closest end.
 */
export function getKnobPosition(value: number, range: KnobRange): number {
  const limitedValue = clampNumber(value, range.min, range.max);

  if (range.scale === "logarithmic") {
    return normalizeLogarithmic(limitedValue, range.min, range.max);
  }

  return (limitedValue - range.min) / (range.max - range.min);
}

/**
 * Returns the value at a knob position.
 *
 * @param position Position from 0 at `min` to 1 at `max`. Positions outside are limited to the range.
 * @returns Value rounded to the step of the range.
 */
export function getKnobValue(position: number, range: KnobRange): number {
  const limitedPosition = clampNumber(position, 0, 1);
  const value =
    range.scale === "logarithmic"
      ? interpolateLogarithmic(range.min, range.max, limitedPosition)
      : range.min + limitedPosition * (range.max - range.min);

  return clampNumber(roundToStep(value, range.step), range.min, range.max);
}

/**
 * Turns a knob by a part of its travel, for example with the arrow keys. The value changes by at least one step,
 * because the rounding would otherwise swallow small moves where a logarithmic scale is dense.
 *
 * @param amount Part of the knob travel, negative to turn it down.
 * @returns Value rounded to the step of the range.
 */
export function turnKnob(value: number, amount: number, range: KnobRange): number {
  const turnedValue = getKnobValue(getKnobPosition(value, range) + amount, range);

  if (turnedValue !== value) {
    return turnedValue;
  }

  return clampNumber(roundToStep(value + Math.sign(amount) * range.step, range.step), range.min, range.max);
}
