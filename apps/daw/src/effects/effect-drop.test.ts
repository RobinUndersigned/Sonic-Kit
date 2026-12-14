import { describe, expect, it } from "vitest";
import { getDroppedEffectIndex, getEffectDropGap } from "./effect-drop";

const CARD_CENTERS = [180, 520, 860];

describe("effect-drop", () => {
  describe("getEffectDropGap", () => {
    it.each([
      [40, 0],
      [180, 0],
      [181, 1],
      [700, 2],
      [1_200, 3],
    ])("returns the gap at pointer position %d: %d", (pointerX, gap) => {
      expect(getEffectDropGap(CARD_CENTERS, pointerX)).toBe(gap);
    });

    it("returns gap 0 for an empty chain", () => {
      expect(getEffectDropGap([], 300)).toBe(0);
    });
  });

  describe("getDroppedEffectIndex", () => {
    it.each([
      [0, 0, 0],
      [0, 1, 0],
      [0, 2, 1],
      [0, 3, 2],
      [2, 0, 0],
      [2, 1, 1],
      [2, 2, 2],
      [2, 3, 2],
    ])("moves the effect at position %d dropped into gap %d to position %d", (draggedIndex, gap, index) => {
      expect(getDroppedEffectIndex(draggedIndex, gap)).toBe(index);
    });
  });
});
