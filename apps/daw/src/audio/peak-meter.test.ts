import { describe, expect, it } from "vitest";
import { getSamplePeak } from "./peak-meter";

describe("peak-meter", () => {
  describe("getSamplePeak", () => {
    it.each([
      ["a sine wave", Float32Array.from({ length: 480 }, (_, index) => 0.5 * Math.sin((2 * Math.PI * index) / 48)), 0.5],
      ["a negative peak", Float32Array.of(0.12, -0.84, 0.3, -0.2), 0.84],
      ["a signal above full scale", Float32Array.of(0.4, 1.25, -0.9), 1.25],
      ["silence", new Float32Array(128), 0],
      ["no samples", new Float32Array(0), 0],
    ])("returns the peak of %s", (_description, samples, peak) => {
      expect(getSamplePeak(samples)).toBeCloseTo(peak, 6);
    });
  });
});
