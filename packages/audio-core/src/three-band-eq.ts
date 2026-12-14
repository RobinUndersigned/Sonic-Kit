import { createBiquadCoefficients, type BiquadCoefficients } from "./dsp-math";
import { ThreeBandEqOptions } from "./types";

export const THREE_BAND_EQ_BAND_COUNT = 3;
export const DEFAULT_THREE_BAND_EQ_OUTPUT_GAIN_DB = 0;

const DEFAULT_THREE_BAND_EQ_LOW_FREQUENCY = 200;
const DEFAULT_THREE_BAND_EQ_MID_FREQUENCY = 1_000;
const DEFAULT_THREE_BAND_EQ_HIGH_FREQUENCY = 6_000;
const DEFAULT_THREE_BAND_EQ_MID_Q = 1;

/**
 * Creates the biquad coefficients of the three-band EQ. Bands at 0 dB are transparent.
 *
 * @param options Band gains and optional band frequencies and mid Q. The output gain is not part of the coefficients.
 * @param sampleRate Sample rate in Hz the coefficients are created for.
 * @returns Coefficients of the low shelf, the mid peak and the high shelf in processing order.
 */
export function createThreeBandEqCoefficients(
  options: ThreeBandEqOptions,
  sampleRate: number,
): BiquadCoefficients[] {
  return [
    createBiquadCoefficients({
      type: "lowshelf",
      frequency: options.lowFrequency ?? DEFAULT_THREE_BAND_EQ_LOW_FREQUENCY,
      sampleRate,
      gainDb: options.lowGainDb,
    }),
    createBiquadCoefficients({
      type: "peaking",
      frequency: options.midFrequency ?? DEFAULT_THREE_BAND_EQ_MID_FREQUENCY,
      sampleRate,
      q: options.midQ ?? DEFAULT_THREE_BAND_EQ_MID_Q,
      gainDb: options.midGainDb,
    }),
    createBiquadCoefficients({
      type: "highshelf",
      frequency: options.highFrequency ?? DEFAULT_THREE_BAND_EQ_HIGH_FREQUENCY,
      sampleRate,
      gainDb: options.highGainDb,
    }),
  ];
}
