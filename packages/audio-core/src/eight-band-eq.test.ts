import { describe, expect, it } from "vitest";
import { createBiquadCoefficients } from "./dsp-math";
import {
  createEightBandEqCoefficients,
  EIGHT_BAND_EQ_BAND_COUNT,
  getEightBandEqResponseDb,
} from "./eight-band-eq";
import { DEFAULT_EIGHT_BAND_EQ_BANDS, EIGHT_BAND_EQ_PRESETS } from "./eight-band-eq-presets";
import { EightBandEqBand, EightBandEqOptions } from "./types";

const DEFAULT_SAMPLE_RATE = 44_100;
const TEST_FREQUENCIES = [20, 50, 100, 300, 1_000, 3_000, 10_000, 20_000];
const VALID_BAND: EightBandEqBand = { type: "peaking", frequency: 1_000, gainDb: 3, q: 1 };

describe("eight-band EQ", () => {
  describe("getEightBandEqResponseDb", () => {
    it("returns the band gain at the center of a bell", () => {
      const options: EightBandEqOptions = {
        bands: [{ type: "peaking", frequency: 1_000, gainDb: 6, q: 1 }],
      };

      expect(getEightBandEqResponseDb(options, 1_000, DEFAULT_SAMPLE_RATE)).toBeCloseTo(6, 5);
    });

    it("adds the band responses and the output gain", () => {
      const options: EightBandEqOptions = {
        bands: [
          { type: "peaking", frequency: 1_000, gainDb: 3, q: 1 },
          { type: "peaking", frequency: 1_000, gainDb: 3, q: 1 },
        ],
        outputGainDb: -2,
      };

      expect(getEightBandEqResponseDb(options, 1_000, DEFAULT_SAMPLE_RATE)).toBeCloseTo(4, 5);
    });

    it("ignores disabled bands", () => {
      const options: EightBandEqOptions = {
        bands: [
          { type: "peaking", frequency: 1_000, gainDb: 12, q: 1, enabled: false },
          { type: "highpass", frequency: 5_000, enabled: false },
        ],
      };

      for (const frequency of TEST_FREQUENCIES) {
        expect(getEightBandEqResponseDb(options, frequency, DEFAULT_SAMPLE_RATE)).toBe(0);
      }
    });

    it("returns only the output gain without bands", () => {
      const options: EightBandEqOptions = { bands: [], outputGainDb: -6 };

      for (const frequency of TEST_FREQUENCIES) {
        expect(getEightBandEqResponseDb(options, frequency, DEFAULT_SAMPLE_RATE)).toBe(-6);
      }
    });
  });

  describe("createEightBandEqCoefficients", () => {
    it("skips transparent bands and keeps the band order", () => {
      const coefficients = createEightBandEqCoefficients(
        {
          bands: [
            { type: "peaking", frequency: 500, gainDb: 0, q: 1 },
            { type: "highpass", frequency: 80, q: 0.7 },
            { type: "lowshelf", frequency: 100 },
            { type: "notch", frequency: 50, q: 10 },
            { type: "peaking", frequency: 2_000, gainDb: 6, q: 1, enabled: false },
          ],
        },
        DEFAULT_SAMPLE_RATE,
      );

      expect(coefficients).toEqual([
        createBiquadCoefficients({
          type: "highpass",
          frequency: 80,
          sampleRate: DEFAULT_SAMPLE_RATE,
          q: 0.7,
        }),
        createBiquadCoefficients({
          type: "notch",
          frequency: 50,
          sampleRate: DEFAULT_SAMPLE_RATE,
          q: 10,
        }),
      ]);
    });

    it("accepts the maximum number of bands", () => {
      const bands = Array.from({ length: EIGHT_BAND_EQ_BAND_COUNT }, () => VALID_BAND);

      expect(createEightBandEqCoefficients({ bands }, DEFAULT_SAMPLE_RATE)).toHaveLength(
        EIGHT_BAND_EQ_BAND_COUNT,
      );
    });

    it("rejects more than eight bands", () => {
      const bands = Array.from({ length: EIGHT_BAND_EQ_BAND_COUNT + 1 }, () => VALID_BAND);

      expect(() => createEightBandEqCoefficients({ bands }, DEFAULT_SAMPLE_RATE)).toThrow(
        new RangeError("Eight-band EQ supports up to 8 bands, but 9 were given."),
      );
    });

    it.each([
      { name: "a NaN frequency", band: { frequency: Number.NaN }, message: /Band 2 frequency/ },
      { name: "a zero frequency", band: { frequency: 0 }, message: /Band 2 frequency/ },
      { name: "a negative frequency", band: { frequency: -100 }, message: /Band 2 frequency/ },
      { name: "a zero Q", band: { q: 0 }, message: /Band 2 Q/ },
      { name: "a negative Q", band: { q: -1 }, message: /Band 2 Q/ },
      { name: "a NaN Q", band: { q: Number.NaN }, message: /Band 2 Q/ },
      { name: "an infinite gain", band: { gainDb: Number.POSITIVE_INFINITY }, message: /Band 2 gain/ },
    ])("rejects $name", ({ band, message }) => {
      const options: EightBandEqOptions = {
        bands: [VALID_BAND, { ...VALID_BAND, ...band }],
      };

      expect(() => createEightBandEqCoefficients(options, DEFAULT_SAMPLE_RATE)).toThrow(RangeError);
      expect(() => createEightBandEqCoefficients(options, DEFAULT_SAMPLE_RATE)).toThrow(message);
    });

    it("rejects invalid values of disabled bands", () => {
      const options: EightBandEqOptions = {
        bands: [{ ...VALID_BAND, frequency: Number.NaN, enabled: false }],
      };

      expect(() => createEightBandEqCoefficients(options, DEFAULT_SAMPLE_RATE)).toThrow(
        /Band 1 frequency/,
      );
    });

    it("rejects a non-finite output gain", () => {
      const options: EightBandEqOptions = {
        bands: [VALID_BAND],
        outputGainDb: Number.NEGATIVE_INFINITY,
      };

      expect(() => getEightBandEqResponseDb(options, 1_000, DEFAULT_SAMPLE_RATE)).toThrow(
        /output gain/,
      );
    });
  });

  describe("presets", () => {
    it("have unique ids", () => {
      const ids = EIGHT_BAND_EQ_PRESETS.map(preset => preset.id);

      expect(new Set(ids).size).toBe(ids.length);
    });

    it.each(EIGHT_BAND_EQ_PRESETS)("$id defines eight valid bands", preset => {
      expect(preset.bands).toHaveLength(EIGHT_BAND_EQ_BAND_COUNT);

      for (const frequency of TEST_FREQUENCIES) {
        const responseDb = getEightBandEqResponseDb(preset, frequency, DEFAULT_SAMPLE_RATE);

        expect(Number.isFinite(responseDb)).toBe(true);
      }
    });

    it("uses the default bands for the flat standard preset", () => {
      const standard = EIGHT_BAND_EQ_PRESETS.find(preset => preset.id === "standard");

      expect(standard?.bands).toEqual(DEFAULT_EIGHT_BAND_EQ_BANDS);
      expect(standard?.outputGainDb).toBe(0);

      for (const frequency of TEST_FREQUENCIES) {
        const responseDb = getEightBandEqResponseDb(
          { bands: DEFAULT_EIGHT_BAND_EQ_BANDS },
          frequency,
          DEFAULT_SAMPLE_RATE,
        );

        expect(responseDb).toBe(0);
      }
    });

    it("hum removal rejects 50 Hz and its harmonics but keeps the mids", () => {
      const humRemoval = EIGHT_BAND_EQ_PRESETS.find(preset => preset.id === "hum-removal");

      if (!humRemoval) {
        throw new Error("Preset hum-removal is missing.");
      }

      for (const frequency of [50, 100, 150, 200, 250, 300]) {
        expect(getEightBandEqResponseDb(humRemoval, frequency, DEFAULT_SAMPLE_RATE)).toBeLessThan(-40);
      }

      expect(getEightBandEqResponseDb(humRemoval, 1_000, DEFAULT_SAMPLE_RATE)).toBeCloseTo(0, 1);
    });
  });
});
