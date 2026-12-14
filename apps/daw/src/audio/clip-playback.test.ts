import { describe, expect, it } from "vitest";
import type { Clip } from "../project/project-types";
import { getClipPlayback } from "./clip-playback";

const CLIP: Clip = { id: "clip-vocals", assetId: "asset-vocals", start: 10, offset: 2, duration: 8 };

describe("clip-playback", () => {
  describe("getClipPlayback", () => {
    it("delays a clip that starts after the position", () => {
      expect(getClipPlayback(CLIP, 7.5)).toEqual({ delay: 2.5, offset: 2, duration: 8 });
    });

    it("plays a clip that starts at the position without delay", () => {
      expect(getClipPlayback(CLIP, 10)).toEqual({ delay: 0, offset: 2, duration: 8 });
    });

    it("skips the played part of a clip that contains the position", () => {
      expect(getClipPlayback(CLIP, 13.5)).toEqual({ delay: 0, offset: 5.5, duration: 4.5 });
    });

    it.each([18, 25])("skips a clip that ends before or at the position %s", position => {
      expect(getClipPlayback(CLIP, position)).toBeNull();
    });
  });
});
