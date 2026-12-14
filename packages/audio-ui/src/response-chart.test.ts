import { describe, expect, it } from "vitest";
import {
  createResponseAreaPath,
  createResponseChartFrame,
  createResponseLinePath,
} from "./response-chart";

const SAMPLE_RATE = 48_000;
const CHART_WIDTH = 360;
const CHART_HEIGHT = 150;
// 632.46 Hz is the logarithmic center between 20 Hz and 20 kHz.
const FREQUENCIES = [20, Math.sqrt(20 * 20_000), 20_000];
// -48 dB lies below the visible range, the path keeps it so clipping can hide it.
const RESPONSE_DB = [0, 24, -48];

describe("response-chart", () => {
  describe("createResponseChartFrame", () => {
    it("ends the frequency axis at 20 kHz when the Nyquist frequency is higher", () => {
      expect(createResponseChartFrame(CHART_WIDTH, CHART_HEIGHT, SAMPLE_RATE)).toEqual({
        width: 360,
        height: 150,
        padding: 14,
        innerWidth: 332,
        innerHeight: 122,
        sampleRate: 48_000,
        nyquist: 24_000,
        maxFrequency: 20_000,
      });
    });
  });

  describe("createResponseLinePath", () => {
    it("maps every frequency and unlimited dB value to a path point", () => {
      const frame = createResponseChartFrame(CHART_WIDTH, CHART_HEIGHT, SAMPLE_RATE);

      expect(createResponseLinePath(frame, FREQUENCIES, RESPONSE_DB)).toBe(
        "M14.00,75.00 L180.00,14.00 L346.00,197.00",
      );
    });
  });

  describe("createResponseAreaPath", () => {
    it("closes the curve along the baseline", () => {
      const frame = createResponseChartFrame(CHART_WIDTH, CHART_HEIGHT, SAMPLE_RATE);

      expect(createResponseAreaPath(frame, FREQUENCIES, RESPONSE_DB, 75)).toBe(
        "M14.00,75.00 L180.00,14.00 L346.00,197.00 L346.00,75.00 L14.00,75.00 Z",
      );
    });
  });
});
