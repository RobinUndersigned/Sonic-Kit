import { describe, expect, it } from "vitest";
import {
  createMeterGradient,
  dbToGain,
  formatLevelDb,
  formatPan,
  formatPeakDb,
  gainToDb,
  getLevelGain,
  getLevelPosition,
  getLevelScaleMarks,
} from "./mixer-scales";

describe("mixer-scales", () => {
  describe("gainToDb", () => {
    it.each([
      [1, 0],
      [0.5, -6.0206],
      [2, 6.0206],
      [0.001, -60],
    ])("converts the gain %d to %d dB", (gain, levelDb) => {
      expect(gainToDb(gain)).toBeCloseTo(levelDb, 4);
    });

    it("converts silence to -Infinity dB", () => {
      expect(gainToDb(0)).toBe(Number.NEGATIVE_INFINITY);
    });
  });

  describe("dbToGain", () => {
    it.each([
      [0, 1],
      [-6, 0.501187],
      [6, 1.995262],
      [-60, 0.001],
      [Number.NEGATIVE_INFINITY, 0],
    ])("converts %d dB to the gain %d", (levelDb, gain) => {
      expect(dbToGain(levelDb)).toBeCloseTo(gain, 6);
    });
  });

  describe("getLevelPosition", () => {
    it.each([
      [0, 0],
      [dbToGain(-48), 0.125793],
      [0.25, 0.5],
      [1, 0.793701],
      [2, 1],
    ])("places the gain %d at the height %d", (gain, position) => {
      expect(getLevelPosition(gain)).toBeCloseTo(position, 6);
    });

    it("places gains above the maximum volume at the top", () => {
      expect(getLevelPosition(3.5)).toBe(1);
    });
  });

  describe("getLevelGain", () => {
    it.each([
      [0, 0],
      [0.5, 0.25],
      [1, 2],
      [-0.2, 0],
      [1.3, 2],
    ])("returns the gain at the height %d: %d", (position, gain) => {
      expect(getLevelGain(position)).toBeCloseTo(gain, 10);
    });

    it.each([0.0004, 0.7, 1, 1.8])("returns the gain %d at the height of the gain", gain => {
      expect(getLevelGain(getLevelPosition(gain))).toBeCloseTo(gain, 10);
    });
  });

  describe("getLevelScaleMarks", () => {
    it("labels the scale from +6 dB at the top down to silence at the bottom", () => {
      const marks = getLevelScaleMarks();

      expect(marks.map(mark => mark.label)).toEqual(["+6", "0", "-6", "-12", "-24", "-48", "-∞"]);
      expect(marks.map(mark => Number(mark.position.toFixed(4)))).toEqual([
        0.9992, 0.7937, 0.6305, 0.5008, 0.316, 0.1258, 0,
      ]);
    });
  });

  describe("createMeterGradient", () => {
    it("turns from green over yellow and orange to red above 0 dB", () => {
      expect(createMeterGradient()).toBe(
        "linear-gradient(to top, #10b981 0%, #10b981 39.78%, #facc15 63.05%, #f97316 79.37%, #f43f5e 79.37%, " +
          "#f43f5e 100%)",
      );
    });
  });

  describe("formatLevelDb", () => {
    it.each([
      [-6, "-6.0 dB"],
      [2.54, "+2.5 dB"],
      [-0.04, "0.0 dB"],
      [-70, "-70.0 dB"],
      [Number.NEGATIVE_INFINITY, "-∞ dB"],
    ])("formats %d dB as %s", (levelDb, text) => {
      expect(formatLevelDb(levelDb)).toBe(text);
    });
  });

  describe("formatPeakDb", () => {
    it.each([
      [1, "0.0"],
      [0.5, "-6.0"],
      [1.05, "+0.4"],
      [0.001, "-60.0"],
      [0, "-∞"],
    ])("formats the peak %d as %s", (peak, text) => {
      expect(formatPeakDb(peak)).toBe(text);
    });
  });

  describe("formatPan", () => {
    it.each([
      [0, "C"],
      [0.4, "C"],
      [-50, "L 50"],
      [-0.6, "L 1"],
      [100, "R 100"],
    ])("formats the position %d percent as %s", (panPercent, text) => {
      expect(formatPan(panPercent)).toBe(text);
    });
  });
});
