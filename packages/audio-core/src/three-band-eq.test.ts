import { describe, expect, it } from "vitest";
import { createBiquadCoefficients } from "./dsp-math";
import { createThreeBandEqCoefficients } from "./three-band-eq";

const DEFAULT_SAMPLE_RATE = 44_100;

describe("three-band EQ", () => {
  describe("createThreeBandEqCoefficients", () => {
    it("creates a low shelf, a mid peak and a high shelf at the default frequencies", () => {
      const coefficients = createThreeBandEqCoefficients(
        { lowGainDb: 3, midGainDb: -2, highGainDb: 4 },
        DEFAULT_SAMPLE_RATE,
      );

      expect(coefficients).toEqual([
        createBiquadCoefficients({ type: "lowshelf", frequency: 200, sampleRate: DEFAULT_SAMPLE_RATE, gainDb: 3 }),
        createBiquadCoefficients({
          type: "peaking",
          frequency: 1_000,
          sampleRate: DEFAULT_SAMPLE_RATE,
          q: 1,
          gainDb: -2,
        }),
        createBiquadCoefficients({ type: "highshelf", frequency: 6_000, sampleRate: DEFAULT_SAMPLE_RATE, gainDb: 4 }),
      ]);
    });

    it("uses the given band frequencies and mid Q", () => {
      const coefficients = createThreeBandEqCoefficients(
        {
          lowGainDb: -6,
          midGainDb: 5,
          highGainDb: -1,
          lowFrequency: 150,
          midFrequency: 2_000,
          highFrequency: 9_000,
          midQ: 2.5,
        },
        DEFAULT_SAMPLE_RATE,
      );

      expect(coefficients).toEqual([
        createBiquadCoefficients({ type: "lowshelf", frequency: 150, sampleRate: DEFAULT_SAMPLE_RATE, gainDb: -6 }),
        createBiquadCoefficients({
          type: "peaking",
          frequency: 2_000,
          sampleRate: DEFAULT_SAMPLE_RATE,
          q: 2.5,
          gainDb: 5,
        }),
        createBiquadCoefficients({ type: "highshelf", frequency: 9_000, sampleRate: DEFAULT_SAMPLE_RATE, gainDb: -1 }),
      ]);
    });
  });
});
