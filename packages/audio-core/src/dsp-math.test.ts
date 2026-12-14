import { describe, expect, it } from "vitest";
import {
  createBiquadCoefficients,
  filterTypeUsesGain,
  filterTypeUsesQ,
  getBiquadMagnitudeDb,
} from "./dsp-math";
import { FilterType } from "./types";

const DEFAULT_SAMPLE_RATE = 44_100;
const BUTTERWORTH_CUTOFF_DB = 20 * Math.log10(Math.SQRT1_2);
const ALL_FILTER_TYPES: FilterType[] = [
  "lowpass",
  "highpass",
  "lowshelf",
  "highshelf",
  "peaking",
  "notch",
];

describe("dsp math", () => {
  describe("getBiquadMagnitudeDb", () => {
    it("returns the configured gain at the center of a peaking filter", () => {
      const coefficients = createBiquadCoefficients({
        type: "peaking",
        frequency: 1_000,
        sampleRate: DEFAULT_SAMPLE_RATE,
        q: 1,
        gainDb: 6,
      });

      expect(getBiquadMagnitudeDb(coefficients, 1_000, DEFAULT_SAMPLE_RATE)).toBeCloseTo(6, 5);
    });

    it("returns -3 dB at the cutoff of a Butterworth lowpass and 0 dB far below", () => {
      const coefficients = createBiquadCoefficients({
        type: "lowpass",
        frequency: 1_000,
        sampleRate: DEFAULT_SAMPLE_RATE,
        q: Math.SQRT1_2,
      });

      expect(getBiquadMagnitudeDb(coefficients, 1_000, DEFAULT_SAMPLE_RATE)).toBeCloseTo(
        BUTTERWORTH_CUTOFF_DB,
        5,
      );
      expect(getBiquadMagnitudeDb(coefficients, 20, DEFAULT_SAMPLE_RATE)).toBeCloseTo(0, 3);
    });
  });

  describe("notch filter", () => {
    it("rejects the center frequency and passes distant frequencies", () => {
      const coefficients = createBiquadCoefficients({
        type: "notch",
        frequency: 1_000,
        sampleRate: DEFAULT_SAMPLE_RATE,
        q: 10,
      });

      expect(getBiquadMagnitudeDb(coefficients, 1_000, DEFAULT_SAMPLE_RATE)).toBeLessThan(-100);
      expect(getBiquadMagnitudeDb(coefficients, 100, DEFAULT_SAMPLE_RATE)).toBeCloseTo(0, 2);
      expect(getBiquadMagnitudeDb(coefficients, 10_000, DEFAULT_SAMPLE_RATE)).toBeCloseTo(0, 2);
    });
  });

  describe("filter type parameters", () => {
    it("reports which filter types use the gain", () => {
      expect(ALL_FILTER_TYPES.filter(filterTypeUsesGain)).toEqual([
        "lowshelf",
        "highshelf",
        "peaking",
      ]);
    });

    it("reports which filter types use Q", () => {
      expect(ALL_FILTER_TYPES.filter(filterTypeUsesQ)).toEqual([
        "lowpass",
        "highpass",
        "peaking",
        "notch",
      ]);
    });
  });
});
