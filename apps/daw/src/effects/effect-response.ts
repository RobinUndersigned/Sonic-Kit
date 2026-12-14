import { getBiquadMagnitudeDb } from "@sonic-kit/audio-core";
import type { EffectStages } from "./effect-stages";

/**
 * Computes the magnitude response of the stages of an effect, which process the signal in series, plus its output
 * gain.
 *
 * @param effectStages Stages of the effect, including the output gain.
 * @param frequencies Frequencies in Hz to compute the response for.
 * @param sampleRate Sample rate in Hz that the stages were created for.
 * @returns Response in dB for every frequency.
 */
export function getEffectResponseDb(
  effectStages: EffectStages,
  frequencies: readonly number[],
  sampleRate: number,
): number[] {
  return frequencies.map(frequency =>
    effectStages.stages.reduce(
      (responseDb, stage) => responseDb + getBiquadMagnitudeDb(stage, frequency, sampleRate),
      effectStages.outputGainDb,
    ),
  );
}
