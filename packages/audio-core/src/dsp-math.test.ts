import { describe, expect, it } from "vitest";
import {
  createBiquadCoefficients,
  filterTypeUsesGain,
  filterTypeUsesQ,
  getBiquadMagnitudeDb,
  type BiquadCoefficients,
} from "./dsp-math";
import { FilterOptions, FilterType } from "./types";

const DEFAULT_SAMPLE_RATE = 44_100;
const BUTTERWORTH_CUTOFF_DB = 20 * Math.log10(Math.SQRT1_2);
// A second-order Butterworth filter has |H|² = 1 / (1 + 2⁴) one octave into the stopband.
const BUTTERWORTH_ONE_OCTAVE_DB = 10 * Math.log10(1 / 17);
const ALL_FILTER_TYPES: FilterType[] = [
  "lowpass",
  "highpass",
  "lowshelf",
  "highshelf",
  "peaking",
  "notch",
];
const GAIN_FILTER_TYPES: FilterType[] = ["peaking", "lowshelf", "highshelf"];
const RESPONSE_FREQUENCIES = [20, 100, 1_000, 5_000, 20_000];
const STABILITY_GRID = {
  sampleRates: [22_050, 44_100, 96_000],
  frequencies: [20, 1_000, 10_000, 20_000],
  qValues: [0.1, Math.SQRT1_2, 20],
  gainsDb: [-24, 0, 24],
};

function createStabilityGridFilters(): FilterOptions[] {
  const { sampleRates, frequencies, qValues, gainsDb } = STABILITY_GRID;

  return ALL_FILTER_TYPES.flatMap(type =>
    sampleRates.flatMap(sampleRate =>
      frequencies.flatMap(frequency =>
        qValues.flatMap(q => gainsDb.map(gainDb => ({ type, frequency, sampleRate, q, gainDb }))),
      ),
    ),
  );
}

/** Finite coefficients with both poles inside the unit circle (stability triangle). */
function isStable(coefficients: BiquadCoefficients): boolean {
  const { a1, a2 } = coefficients;
  return Object.values(coefficients).every(Number.isFinite) && Math.abs(a2) < 1 && Math.abs(a1) < 1 + a2;
}

describe("dsp math", () => {
  describe("createBiquadCoefficients", () => {
    it.each([
      { type: "lowpass", cutoff: 1_000, frequency: 2_000 },
      { type: "lowpass", cutoff: 8_000, frequency: 16_000 },
      { type: "highpass", cutoff: 2_000, frequency: 1_000 },
      { type: "highpass", cutoff: 16_000, frequency: 8_000 },
    ] as const)(
      "keeps the Butterworth slope one octave beyond the cutoff of the $type at $cutoff Hz",
      ({ type, cutoff, frequency }) => {
        const coefficients = createBiquadCoefficients({
          type,
          frequency: cutoff,
          sampleRate: DEFAULT_SAMPLE_RATE,
        });

        expect(getBiquadMagnitudeDb(coefficients, frequency, DEFAULT_SAMPLE_RATE)).toBeCloseTo(
          BUTTERWORTH_ONE_OCTAVE_DB,
          0,
        );
      },
    );

    it.each([
      { type: "lowshelf", shelfFrequency: 20, passFrequency: 20_000 },
      { type: "highshelf", shelfFrequency: 20_000, passFrequency: 20 },
    ] as const)(
      "applies the full gain on the shelf, half of it at the center and none beyond for the $type",
      ({ type, shelfFrequency, passFrequency }) => {
        const coefficients = createBiquadCoefficients({
          type,
          frequency: 1_000,
          sampleRate: DEFAULT_SAMPLE_RATE,
          gainDb: 12,
        });

        expect(getBiquadMagnitudeDb(coefficients, shelfFrequency, DEFAULT_SAMPLE_RATE)).toBeCloseTo(12, 2);
        expect(getBiquadMagnitudeDb(coefficients, 1_000, DEFAULT_SAMPLE_RATE)).toBeCloseTo(6, 5);
        expect(getBiquadMagnitudeDb(coefficients, passFrequency, DEFAULT_SAMPLE_RATE)).toBeCloseTo(0, 2);
      },
    );

    it.each(GAIN_FILTER_TYPES)("mirrors the %s boost for the same negative gain", type => {
      const options = { type, frequency: 1_000, sampleRate: DEFAULT_SAMPLE_RATE, q: 1 };
      const boost = createBiquadCoefficients({ ...options, gainDb: 9 });
      const cut = createBiquadCoefficients({ ...options, gainDb: -9 });

      expect(
        RESPONSE_FREQUENCIES.map(frequency => getBiquadMagnitudeDb(cut, frequency, DEFAULT_SAMPLE_RATE)),
      ).toEqual(
        RESPONSE_FREQUENCIES.map(frequency =>
          expect.closeTo(-getBiquadMagnitudeDb(boost, frequency, DEFAULT_SAMPLE_RATE), 5),
        ),
      );
    });

    it.each(GAIN_FILTER_TYPES)("passes the signal through unchanged as a %s filter at 0 dB", type => {
      const { b0, b1, b2, a1, a2 } = createBiquadCoefficients({
        type,
        frequency: 1_000,
        sampleRate: DEFAULT_SAMPLE_RATE,
        q: 2,
        gainDb: 0,
      });

      expect([b0, b1, b2]).toEqual([expect.closeTo(1, 10), expect.closeTo(a1, 10), expect.closeTo(a2, 10)]);
    });

    it("creates stable filters for all types across sample rates, frequencies, Q and gains", () => {
      const unstableFilters = createStabilityGridFilters().filter(
        options => !isStable(createBiquadCoefficients(options)),
      );

      expect(unstableFilters).toEqual([]);
    });
  });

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
