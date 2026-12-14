import {
  createBiquadCoefficients,
  createThreeBandEqCoefficients,
  EIGHT_BAND_EQ_BAND_COUNT,
  IDENTITY_BIQUAD,
  THREE_BAND_EQ_BAND_COUNT,
  type BiquadCoefficients,
} from "@sonic-kit/audio-core";
import type { EightBandEqEffect, Effect, EffectType } from "../project/project-types";

/** Biquad stages in processing order followed by an output gain, the settings of a `StreamingFilterChain`. */
export type EffectStages = {
  stages: readonly Readonly<BiquadCoefficients>[];
  outputGainDb: number;
};

const NEUTRAL_GAIN_DB = 0;
const STAGE_COUNTS: Readonly<Record<EffectType, number>> = {
  filter: 1,
  "three-band-eq": THREE_BAND_EQ_BAND_COUNT,
  "eight-band-eq": EIGHT_BAND_EQ_BAND_COUNT,
};

/**
 * Returns the number of biquad stages of an effect type. It does not depend on the settings, so the real-time
 * processing can glide between all settings of an effect, including bypass, without resetting its filter states.
 */
export function getEffectStageCount(type: EffectType): number {
  return STAGE_COUNTS[type];
}

/**
 * Creates the biquad stages and the output gain of an effect. The audio processing and the response charts both use
 * them, so the charts show exactly what is heard.
 *
 * @param effect Effect settings. A bypassed effect returns identity stages and 0 dB, so it passes the signal unchanged.
 * @param sampleRate Sample rate in Hz of the processed audio.
 * @returns {@link getEffectStageCount} stages and the output gain in dB.
 */
export function getEffectStages(effect: Effect, sampleRate: number): EffectStages {
  if (!effect.enabled) {
    return {
      stages: Array.from({ length: getEffectStageCount(effect.type) }, () => IDENTITY_BIQUAD),
      outputGainDb: NEUTRAL_GAIN_DB,
    };
  }

  switch (effect.type) {
    case "filter":
      return {
        stages: [
          createBiquadCoefficients({
            type: effect.filterType,
            frequency: effect.frequency,
            sampleRate,
            q: effect.q,
            gainDb: effect.gainDb,
          }),
        ],
        outputGainDb: NEUTRAL_GAIN_DB,
      };
    case "three-band-eq":
      return { stages: createThreeBandEqCoefficients(effect, sampleRate), outputGainDb: effect.outputGainDb };
    case "eight-band-eq":
      return { stages: createEightBandEqStages(effect, sampleRate), outputGainDb: effect.outputGainDb };
  }
}

/** Every band keeps its own stage, so toggling a band does not move the filter states of the other bands. */
function createEightBandEqStages(effect: EightBandEqEffect, sampleRate: number): Readonly<BiquadCoefficients>[] {
  return Array.from({ length: EIGHT_BAND_EQ_BAND_COUNT }, (_, index) => {
    const band = effect.bands[index];

    if (!band?.enabled) {
      return IDENTITY_BIQUAD;
    }

    return createBiquadCoefficients({
      type: band.type,
      frequency: band.frequency,
      sampleRate,
      q: band.q,
      gainDb: band.gainDb,
    });
  });
}
