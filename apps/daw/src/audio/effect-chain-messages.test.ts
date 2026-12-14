import { describe, expect, it } from "vitest";
import type { FilterEffect, ThreeBandEqEffect } from "../project/project-types";
import { getEffectStages } from "../effects/effect-stages";
import { createEffectChainMessages } from "./effect-chain-messages";

const SAMPLE_RATE = 48_000;

const VOCAL_LOW_CUT: FilterEffect = {
  id: "effect-vocal-low-cut",
  type: "filter",
  enabled: true,
  filterType: "highpass",
  frequency: 80,
  q: Math.SQRT1_2,
  gainDb: 0,
};
const VOCAL_TONE: ThreeBandEqEffect = {
  id: "effect-vocal-tone",
  type: "three-band-eq",
  enabled: true,
  lowGainDb: -2,
  midGainDb: 1.5,
  highGainDb: 3,
  lowFrequency: 200,
  midFrequency: 2_500,
  highFrequency: 8_000,
  midQ: 0.8,
  outputGainDb: -1,
};
const VOCAL_HIGH_CUT: FilterEffect = {
  id: "effect-vocal-high-cut",
  type: "filter",
  enabled: true,
  filterType: "lowpass",
  frequency: 16_000,
  q: Math.SQRT1_2,
  gainDb: 0,
};
const VOCAL_CHAIN = [VOCAL_LOW_CUT, VOCAL_TONE, VOCAL_HIGH_CUT];

describe("createEffectChainMessages", () => {
  it("sends nothing when the chain did not change", () => {
    expect(createEffectChainMessages(VOCAL_CHAIN, VOCAL_CHAIN, SAMPLE_RATE)).toEqual([]);
  });

  it("updates only the effects whose settings changed", () => {
    const brighterLowCut: FilterEffect = { ...VOCAL_LOW_CUT, frequency: 120 };
    const bypassedHighCut: FilterEffect = { ...VOCAL_HIGH_CUT, enabled: false };

    expect(
      createEffectChainMessages(VOCAL_CHAIN, [brighterLowCut, VOCAL_TONE, bypassedHighCut], SAMPLE_RATE),
    ).toEqual([
      {
        type: "update-effect",
        effect: { id: "effect-vocal-low-cut", ...getEffectStages(brighterLowCut, SAMPLE_RATE) },
      },
      {
        type: "update-effect",
        effect: { id: "effect-vocal-high-cut", ...getEffectStages(bypassedHighCut, SAMPLE_RATE) },
      },
    ]);
  });

  it.each([
    { change: "added", next: [...VOCAL_CHAIN, { ...VOCAL_HIGH_CUT, id: "effect-vocal-air-cut" }] },
    { change: "removed", next: [VOCAL_LOW_CUT, VOCAL_HIGH_CUT] },
    { change: "moved", next: [VOCAL_TONE, VOCAL_LOW_CUT, VOCAL_HIGH_CUT] },
  ])("replaces the whole chain when an effect was $change", ({ next }) => {
    expect(createEffectChainMessages(VOCAL_CHAIN, next, SAMPLE_RATE)).toEqual([
      {
        type: "set-chain",
        effects: next.map(effect => ({ id: effect.id, ...getEffectStages(effect, SAMPLE_RATE) })),
      },
    ]);
  });
});
