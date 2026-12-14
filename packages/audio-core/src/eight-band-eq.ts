import {
  createBiquadCoefficients,
  filterTypeUsesGain,
  getBiquadMagnitudeDb,
  type BiquadCoefficients,
} from "./dsp-math";
import { EightBandEqBand, EightBandEqOptions } from "./types";

export const EIGHT_BAND_EQ_BAND_COUNT = 8;
export const DEFAULT_EIGHT_BAND_EQ_OUTPUT_GAIN_DB = 0;

const NEUTRAL_GAIN_DB = 0;

/**
 * Creates the biquad coefficients of all bands that change the signal, in band order.
 * Disabled bands and peaking or shelving bands at 0 dB are skipped because they are transparent.
 *
 * @param options Eight-band EQ options with up to eight bands.
 * @param sampleRate Sample rate in Hz the coefficients are created for.
 * @returns Coefficients of the effective bands in processing order.
 * @throws RangeError If more than eight bands are given or a band or the output gain is invalid.
 */
export function createEightBandEqCoefficients(
  options: EightBandEqOptions,
  sampleRate: number,
): BiquadCoefficients[] {
  validateEightBandEqOptions(options);

  return options.bands
    .filter(isEffectiveBand)
    .map(band =>
      createBiquadCoefficients({
        type: band.type,
        frequency: band.frequency,
        sampleRate,
        q: band.q,
        gainDb: band.gainDb,
      }),
    );
}

/**
 * Returns the combined magnitude response of the eight-band EQ including its output gain.
 * Uses the same coefficients as the audio processing, so visualizations match the rendered audio.
 *
 * @param options Eight-band EQ options with up to eight bands.
 * @param frequency Frequency in Hz to evaluate.
 * @param sampleRate Sample rate in Hz of the processed audio.
 * @returns Magnitude in dB.
 * @throws RangeError If more than eight bands are given or a band or the output gain is invalid.
 */
export function getEightBandEqResponseDb(
  options: EightBandEqOptions,
  frequency: number,
  sampleRate: number,
): number {
  const outputGainDb = options.outputGainDb ?? DEFAULT_EIGHT_BAND_EQ_OUTPUT_GAIN_DB;

  return createEightBandEqCoefficients(options, sampleRate).reduce(
    (responseDb, coefficients) =>
      responseDb + getBiquadMagnitudeDb(coefficients, frequency, sampleRate),
    outputGainDb,
  );
}

function isEffectiveBand(band: EightBandEqBand): boolean {
  if (band.enabled === false) {
    return false;
  }

  return !filterTypeUsesGain(band.type) || (band.gainDb ?? NEUTRAL_GAIN_DB) !== NEUTRAL_GAIN_DB;
}

function validateEightBandEqOptions(options: EightBandEqOptions): void {
  if (options.bands.length > EIGHT_BAND_EQ_BAND_COUNT) {
    throw new RangeError(
      `Eight-band EQ supports up to ${EIGHT_BAND_EQ_BAND_COUNT} bands, but ${options.bands.length} were given.`,
    );
  }

  if (options.outputGainDb !== undefined && !Number.isFinite(options.outputGainDb)) {
    throw new RangeError(
      `Eight-band EQ output gain must be a finite number of dB, but was ${options.outputGainDb}.`,
    );
  }

  options.bands.forEach(validateBand);
}

function validateBand(band: EightBandEqBand, index: number): void {
  const bandNumber = index + 1;

  if (!Number.isFinite(band.frequency) || band.frequency <= 0) {
    throw new RangeError(
      `Band ${bandNumber} frequency must be a positive number of Hz, but was ${band.frequency}.`,
    );
  }

  if (band.q !== undefined && (!Number.isFinite(band.q) || band.q <= 0)) {
    throw new RangeError(`Band ${bandNumber} Q must be a positive number, but was ${band.q}.`);
  }

  if (band.gainDb !== undefined && !Number.isFinite(band.gainDb)) {
    throw new RangeError(
      `Band ${bandNumber} gain must be a finite number of dB, but was ${band.gainDb}.`,
    );
  }
}
