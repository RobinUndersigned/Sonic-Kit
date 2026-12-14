import { describe, expect, it } from "vitest";
import { getKnobPosition, getKnobValue, turnKnob, type KnobRange } from "./knob-scale";

const GAIN_RANGE: KnobRange = { min: -24, max: 24, step: 0.1, scale: "linear" };
const FREQUENCY_RANGE: KnobRange = { min: 20, max: 20_000, step: 1, scale: "logarithmic" };
const Q_RANGE: KnobRange = { min: 0.1, max: 20, step: 0.01, scale: "logarithmic" };
const RANGES: Readonly<Record<string, KnobRange>> = { gain: GAIN_RANGE, frequency: FREQUENCY_RANGE, q: Q_RANGE };

describe("knob-scale", () => {
  describe("getKnobPosition", () => {
    it.each([
      ["gain", -24, 0],
      ["gain", 0, 0.5],
      ["gain", 12, 0.75],
      ["frequency", 20, 0],
      ["frequency", 632.455532, 0.5],
      ["frequency", 20_000, 1],
    ])("places the %s %d at %d", (rangeName, value, position) => {
      expect(getKnobPosition(value, RANGES[rangeName])).toBeCloseTo(position, 6);
    });

    it("places values outside the range at the closest end", () => {
      expect(getKnobPosition(-30, GAIN_RANGE)).toBe(0);
      expect(getKnobPosition(30, GAIN_RANGE)).toBe(1);
      expect(getKnobPosition(10, FREQUENCY_RANGE)).toBe(0);
      expect(getKnobPosition(22_050, FREQUENCY_RANGE)).toBe(1);
    });
  });

  describe("getKnobValue", () => {
    it.each([
      ["gain", 0, -24],
      ["gain", 0.5, 0],
      ["gain", 0.6, 4.8],
      ["gain", 1, 24],
      ["frequency", 0, 20],
      ["frequency", 0.5, 632],
      ["frequency", 1, 20_000],
      ["q", 0.5, 1.41],
    ])("returns the %s at %d rounded to the step: %d", (rangeName, position, value) => {
      expect(getKnobValue(position, RANGES[rangeName])).toBe(value);
    });

    it("limits positions outside the knob travel", () => {
      expect(getKnobValue(-0.2, GAIN_RANGE)).toBe(-24);
      expect(getKnobValue(1.2, GAIN_RANGE)).toBe(24);
    });

    it("returns the value at the position of the value", () => {
      expect(getKnobValue(getKnobPosition(1_200, FREQUENCY_RANGE), FREQUENCY_RANGE)).toBe(1_200);
    });
  });

  describe("turnKnob", () => {
    it.each([
      ["gain", 0, 0.01, 0.5],
      ["gain", 0, -0.1, -4.8],
      ["frequency", 1_000, 0.01, 1_072],
      ["frequency", 1_000, -0.01, 933],
    ])("turns the %s from %d by %d to %d", (rangeName, value, amount, turnedValue) => {
      expect(turnKnob(value, amount, RANGES[rangeName])).toBe(turnedValue);
    });

    it("changes the value by at least one step where the rounding swallows the turn", () => {
      expect(turnKnob(0.1, 0.001, Q_RANGE)).toBe(0.11);
      expect(turnKnob(0.11, -0.001, Q_RANGE)).toBe(0.1);
    });

    it("keeps the value at the ends of the range", () => {
      expect(turnKnob(24, 0.01, GAIN_RANGE)).toBe(24);
      expect(turnKnob(0.1, -0.01, Q_RANGE)).toBe(0.1);
    });
  });
});
