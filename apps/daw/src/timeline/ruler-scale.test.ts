import { describe, expect, it } from "vitest";
import { getRulerScale, getRulerTicks } from "./ruler-scale";

describe("ruler-scale", () => {
  describe("getRulerScale", () => {
    it.each([
      [100, { labelStep: 1, ticksPerLabel: 4, fractionDigits: 0, tickStep: 0.25 }],
      [80, { labelStep: 1, ticksPerLabel: 4, fractionDigits: 0, tickStep: 0.25 }],
      [1000, { labelStep: 0.1, ticksPerLabel: 5, fractionDigits: 1, tickStep: 0.02 }],
      [2, { labelStep: 60, ticksPerLabel: 4, fractionDigits: 0, tickStep: 15 }],
      [0.01, { labelStep: 600, ticksPerLabel: 5, fractionDigits: 0, tickStep: 120 }],
    ])("selects the scale for %s pixels per second", (pixelsPerSecond, scale) => {
      expect(getRulerScale(pixelsPerSecond)).toEqual(scale);
    });
  });

  describe("getRulerTicks", () => {
    it("returns the ticks in the time range and labels every label step", () => {
      expect(getRulerTicks(getRulerScale(100), 0.6, 1.6)).toEqual([
        { time: 0.75, isLabeled: false },
        { time: 1, isLabeled: true },
        { time: 1.25, isLabeled: false },
        { time: 1.5, isLabeled: false },
      ]);
    });

    it("omits ticks before the beginning", () => {
      expect(getRulerTicks(getRulerScale(100), -0.6, 0.3)).toEqual([
        { time: 0, isLabeled: true },
        { time: 0.25, isLabeled: false },
      ]);
    });

    it("keeps ticks whose time is not exactly representable", () => {
      const ticks = getRulerTicks(getRulerScale(400), 0.3, 0.45);

      expect(ticks.map(tick => tick.isLabeled)).toEqual([false, false, true]);
      expect(ticks.map(tick => tick.time)).toEqual([expect.closeTo(0.3), expect.closeTo(0.35), expect.closeTo(0.4)]);
    });
  });
});
