import { DEFAULT_EIGHT_BAND_EQ_BANDS } from "@sonic-kit/audio-core";
import type {
  EightBandEqEffect,
  Effect,
  EffectId,
  EffectType,
  FilterEffect,
  ThreeBandEqEffect,
} from "../project/project-types";

/** Settings of an effect without its identifier. */
type EffectSettings<T extends Effect> = Readonly<Omit<T, "id">>;

/** Effect types in the order in which the device panel offers them. */
export const EFFECT_TYPES: readonly EffectType[] = ["filter", "three-band-eq", "eight-band-eq"];

/** Starts as an audible low-pass, so adding the filter gives immediate feedback. */
export const DEFAULT_FILTER_SETTINGS: EffectSettings<FilterEffect> = {
  type: "filter",
  enabled: true,
  filterType: "lowpass",
  frequency: 1_200,
  q: Math.SQRT1_2,
  gainDb: 0,
};

export const DEFAULT_THREE_BAND_EQ_SETTINGS: EffectSettings<ThreeBandEqEffect> = {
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
};

export const DEFAULT_EIGHT_BAND_EQ_SETTINGS: EffectSettings<EightBandEqEffect> = {
  type: "eight-band-eq",
  enabled: true,
  bands: DEFAULT_EIGHT_BAND_EQ_BANDS,
  outputGainDb: 0,
};

const EFFECT_LABELS: Readonly<Record<EffectType, string>> = {
  filter: "Filter",
  "three-band-eq": "3-Band EQ",
  "eight-band-eq": "8-Band EQ",
};

export function getEffectLabel(type: EffectType): string {
  return EFFECT_LABELS[type];
}

/** Creates an enabled effect with default settings. The EQs start neutral. */
export function createEffect(type: EffectType, id: EffectId): Effect {
  switch (type) {
    case "filter":
      return { id, ...DEFAULT_FILTER_SETTINGS };
    case "three-band-eq":
      return { id, ...DEFAULT_THREE_BAND_EQ_SETTINGS };
    case "eight-band-eq":
      return { id, ...DEFAULT_EIGHT_BAND_EQ_SETTINGS };
  }
}
