import { describe, expect, it } from "vitest";
import { DEFAULT_PIXELS_PER_SECOND, getFitPixelsPerSecond, zoomAroundAnchor } from "./zoom";

describe("zoom", () => {
  describe("getFitPixelsPerSecond", () => {
    it("fits the project with some free space after its end", () => {
      expect(getFitPixelsPerSecond(100, 1050)).toBeCloseTo(10);
    });

    it.each([
      [36_000, 1000, 0.5],
      [0.1, 1000, 1000],
    ])("limits the zoom level for %s seconds in %s pixels to %s", (duration, viewportWidth, pixelsPerSecond) => {
      expect(getFitPixelsPerSecond(duration, viewportWidth)).toBe(pixelsPerSecond);
    });

    it.each([
      [0, 1000],
      [100, 0],
    ])("returns the default zoom level for %s seconds in %s pixels", (duration, viewportWidth) => {
      expect(getFitPixelsPerSecond(duration, viewportWidth)).toBe(DEFAULT_PIXELS_PER_SECOND);
    });
  });

  describe("zoomAroundAnchor", () => {
    it("keeps the time at the anchor in place", () => {
      expect(zoomAroundAnchor({ pixelsPerSecond: 100, scrollLeft: 200 }, 2, 300)).toEqual({
        pixelsPerSecond: 200,
        scrollLeft: 700,
      });
    });

    it("limits the zoom level", () => {
      expect(zoomAroundAnchor({ pixelsPerSecond: 800, scrollLeft: 1600 }, 2, 400)).toEqual({
        pixelsPerSecond: 1000,
        scrollLeft: 2100,
      });
    });

    it("does not scroll before the beginning", () => {
      expect(zoomAroundAnchor({ pixelsPerSecond: 100, scrollLeft: 0 }, 0.5, 300)).toEqual({
        pixelsPerSecond: 50,
        scrollLeft: 0,
      });
    });
  });
});
