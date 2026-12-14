import { describe, expect, it } from "vitest";
import { formatTime } from "./format-time";

describe("format-time", () => {
  describe("formatTime", () => {
    it.each([
      [0, 3, "0:00.000"],
      [65.25, 3, "1:05.250"],
      [59.9996, 3, "1:00.000"],
      [3.14159, 1, "0:03.1"],
      [754, 0, "12:34"],
      [-2, 2, "0:00.00"],
    ])("formats %s seconds with %s fraction digits as %s", (seconds, fractionDigits, text) => {
      expect(formatTime(seconds, fractionDigits)).toBe(text);
    });

    it.each([-1, 1.5, 4])("rejects %s fraction digits", fractionDigits => {
      expect(() => formatTime(1, fractionDigits)).toThrow(
        new RangeError(`Fraction digits must be an integer between 0 and 3, but were ${fractionDigits}.`),
      );
    });
  });
});
