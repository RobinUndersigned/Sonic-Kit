import { describe, expect, it } from "vitest";
import { createBiquadCoefficients, getBiquadMagnitudeDb, IDENTITY_BIQUAD } from "@sonic-kit/audio-core";
import { getEffectResponseDb } from "./effect-response";

const SAMPLE_RATE = 48_000;
const FREQUENCIES = [100, 1_000, 10_000];

describe("effect-response", () => {
  describe("getEffectResponseDb", () => {
    it("returns the output gain for identity stages", () => {
      expect(
        getEffectResponseDb({ stages: [IDENTITY_BIQUAD, IDENTITY_BIQUAD], outputGainDb: -4.5 }, FREQUENCIES, SAMPLE_RATE),
      ).toEqual([-4.5, -4.5, -4.5]);
    });

    it("adds the responses of the stages in series and the output gain", () => {
      const presenceBoost = createBiquadCoefficients({
        type: "peaking",
        frequency: 1_000,
        sampleRate: SAMPLE_RATE,
        q: 1,
        gainDb: 6,
      });
      const lowCut = createBiquadCoefficients({ type: "highpass", frequency: 120, sampleRate: SAMPLE_RATE, q: 0.7 });

      const responseDb = getEffectResponseDb(
        { stages: [presenceBoost, lowCut], outputGainDb: -3 },
        FREQUENCIES,
        SAMPLE_RATE,
      );

      expect(responseDb).toEqual(
        FREQUENCIES.map(frequency =>
          expect.closeTo(
            getBiquadMagnitudeDb(presenceBoost, frequency, SAMPLE_RATE) +
              getBiquadMagnitudeDb(lowCut, frequency, SAMPLE_RATE) -
              3,
            10,
          ),
        ),
      );
      expect(responseDb[1]).toBeCloseTo(3, 1);
    });
  });
});
