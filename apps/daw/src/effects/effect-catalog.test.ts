import { describe, expect, it } from "vitest";
import { DEFAULT_EIGHT_BAND_EQ_BANDS } from "@sonic-kit/audio-core";
import type { Effect, EffectType } from "../project/project-types";
import { createEffect, EFFECT_TYPES, getEffectLabel } from "./effect-catalog";

describe("effect-catalog", () => {
  describe("createEffect", () => {
    it.each<[EffectType, string, Effect]>([
      [
        "filter",
        "Filter",
        {
          id: "effect-new",
          type: "filter",
          enabled: true,
          filterType: "lowpass",
          frequency: 1_200,
          q: Math.SQRT1_2,
          gainDb: 0,
        },
      ],
      [
        "three-band-eq",
        "3-Band EQ",
        {
          id: "effect-new",
          type: "three-band-eq",
          enabled: true,
          lowGainDb: 0,
          midGainDb: 0,
          highGainDb: 0,
          lowFrequency: 200,
          midFrequency: 1_000,
          highFrequency: 6_000,
          midQ: 1,
          outputGainDb: 0,
        },
      ],
      [
        "eight-band-eq",
        "8-Band EQ",
        { id: "effect-new", type: "eight-band-eq", enabled: true, bands: DEFAULT_EIGHT_BAND_EQ_BANDS, outputGainDb: 0 },
      ],
    ])("creates an enabled %s labeled %s with default settings", (type, label, effect) => {
      expect(createEffect(type, "effect-new")).toEqual(effect);
      expect(getEffectLabel(type)).toBe(label);
    });
  });

  it("offers every effect type", () => {
    expect(EFFECT_TYPES).toEqual(["filter", "three-band-eq", "eight-band-eq"]);
  });
});
