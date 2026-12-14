import { describe, expect, it } from "vitest";
import { getTileRange } from "./tile-range";

// Four tiles: three full tiles of 512 pixels and a last tile of 464 pixels.
const STRIP_WIDTH = 2000;

describe("tile-range", () => {
  describe("getTileRange", () => {
    it.each([
      ["inside the strip", 600, 1100, { first: 1, end: 3 }],
      ["across the strip start", -300, 100, { first: 0, end: 1 }],
      ["across the strip end", 1800, 2600, { first: 3, end: 4 }],
      ["beyond the whole strip", -100, 2100, { first: 0, end: 4 }],
      ["before the strip", -900, -10, { first: 0, end: 0 }],
      ["after the strip", 2100, 2600, { first: 4, end: 4 }],
    ])("returns the tiles of a visible range %s", (_, visibleStart, visibleEnd, range) => {
      expect(getTileRange(STRIP_WIDTH, visibleStart, visibleEnd)).toEqual(range);
    });

    it("returns no tiles for an empty strip", () => {
      expect(getTileRange(0, 0, 1000)).toEqual({ first: 0, end: 0 });
    });
  });
});
