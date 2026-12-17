import { describe, expect, it } from "vitest";
import {
  advanceStereoMeter,
  hasStereoMeterClipped,
  isStereoMeterAtRest,
  SILENT_STEREO_METER,
  type StereoMeter,
} from "./meter-ballistics";

const FRAME_SECONDS = 1 / 60;

/** A snare hit that peaked at about -6 dB on the left and -12 dB on the right a quarter second ago. */
const SNARE_METER: StereoMeter = {
  left: { level: 0.5, peakHold: 0.5, holdTime: 0.75 },
  right: { level: 0.25, peakHold: 0.25, holdTime: 0.75 },
  maxPeak: 0.5,
};

describe("meter-ballistics", () => {
  describe("advanceStereoMeter", () => {
    it("jumps to rising peaks and holds them for one second", () => {
      const meter = advanceStereoMeter(SILENT_STEREO_METER, [0.5, 0.25], FRAME_SECONDS);

      expect(meter).toEqual({
        left: { level: 0.5, peakHold: 0.5, holdTime: 1 },
        right: { level: 0.25, peakHold: 0.25, holdTime: 1 },
        maxPeak: 0.5,
      });
    });

    it("lets the level fall by 20 dB per second while the peak hold stays", () => {
      const meter = advanceStereoMeter(SNARE_METER, [0, 0], 0.5);

      expect(meter.left.level).toBeCloseTo(0.158114, 6);
      expect(meter.left.peakHold).toBe(0.5);
      expect(meter.left.holdTime).toBeCloseTo(0.25, 10);
      expect(meter.right.level).toBeCloseTo(0.079057, 6);
      expect(meter.maxPeak).toBe(0.5);
    });

    it("follows peaks above the falling level", () => {
      const meter = advanceStereoMeter(SNARE_METER, [0.49, 0.3], FRAME_SECONDS);

      expect(meter.left).toEqual({ level: 0.49, peakHold: 0.5, holdTime: 0.75 - FRAME_SECONDS });
      expect(meter.right).toEqual({ level: 0.3, peakHold: 0.3, holdTime: 1 });
    });

    it("drops the peak hold to the level when the hold time is over", () => {
      const meter = advanceStereoMeter(SNARE_METER, [0.1, 0.1], 0.8);

      expect(meter.left).toEqual({ level: 0.1, peakHold: 0.1, holdTime: 0 });
      expect(meter.right).toEqual({ level: 0.1, peakHold: 0.1, holdTime: 0 });
    });

    it("keeps the highest peak of both channels until the meter is reset", () => {
      const firstMeter = advanceStereoMeter(SNARE_METER, [0.2, 1.12], FRAME_SECONDS);
      const secondMeter = advanceStereoMeter(firstMeter, [0.9, 0.4], FRAME_SECONDS);

      expect(secondMeter.maxPeak).toBe(1.12);
    });

    it("shows levels below -100 dB as silence", () => {
      const meter = advanceStereoMeter(
        {
          left: { level: 0.000_012, peakHold: 0.000_012, holdTime: 0 },
          right: { level: 0.000_012, peakHold: 0.000_012, holdTime: 0 },
          maxPeak: 0.8,
        },
        [0, 0.000_009],
        0.1,
      );

      expect(meter).toEqual({ ...SILENT_STEREO_METER, maxPeak: 0.8 });
    });
  });

  describe("isStereoMeterAtRest", () => {
    it.each<[string, StereoMeter, boolean]>([
      ["a silent meter", SILENT_STEREO_METER, true],
      ["a silent meter with a peak since the last reset", { ...SILENT_STEREO_METER, maxPeak: 0.7 }, true],
      ["a meter with levels", SNARE_METER, false],
      [
        "a meter with a falling peak hold",
        { ...SILENT_STEREO_METER, right: { level: 0, peakHold: 0.2, holdTime: 0.4 } },
        false,
      ],
    ])("returns for %s: %s", (_description, meter, isAtRest) => {
      expect(isStereoMeterAtRest(meter)).toBe(isAtRest);
    });
  });

  describe("hasStereoMeterClipped", () => {
    it.each([
      [0.98, false],
      [1, false],
      [1.004, true],
    ])("returns for the highest peak %d: %s", (maxPeak, hasClipped) => {
      expect(hasStereoMeterClipped({ ...SNARE_METER, maxPeak })).toBe(hasClipped);
    });
  });
});
