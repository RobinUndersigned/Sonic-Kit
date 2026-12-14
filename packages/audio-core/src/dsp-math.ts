import { FilterOptions, FilterType } from "./types";

const DEFAULT_FILTER_Q = Math.SQRT1_2;
const DEFAULT_FILTER_GAIN_DB = 0;
const MIN_MAGNITUDE = 1e-12;
const GAIN_FILTER_TYPES: readonly FilterType[] = ["peaking", "lowshelf", "highshelf"];
const SHELF_FILTER_TYPES: readonly FilterType[] = ["lowshelf", "highshelf"];

export type BiquadCoefficients = {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
};

export function createBiquadCoefficients(options: FilterOptions): BiquadCoefficients {
  const q = options.q ?? DEFAULT_FILTER_Q;
  const gainDb = options.gainDb ?? DEFAULT_FILTER_GAIN_DB;

  const frequency = clampFrequency(options.frequency, options.sampleRate);
  const omega = (2 * Math.PI * frequency) / options.sampleRate;
  const sin = Math.sin(omega);
  const cos = Math.cos(omega);
  const alpha = sin / (2 * q);
  const a = Math.pow(10, gainDb / 40);

  let b0: number;
  let b1: number;
  let b2: number;
  let a0: number;
  let a1: number;
  let a2: number;

  switch (options.type) {
    case "lowpass": {
      b0 = (1 - cos) / 2;
      b1 = 1 - cos;
      b2 = (1 - cos) / 2;
      a0 = 1 + alpha;
      a1 = -2 * cos;
      a2 = 1 - alpha;
      break;
    }

    case "highpass": {
      b0 = (1 + cos) / 2;
      b1 = -(1 + cos);
      b2 = (1 + cos) / 2;
      a0 = 1 + alpha;
      a1 = -2 * cos;
      a2 = 1 - alpha;
      break;
    }

    case "peaking": {
      b0 = 1 + alpha * a;
      b1 = -2 * cos;
      b2 = 1 - alpha * a;
      a0 = 1 + alpha / a;
      a1 = -2 * cos;
      a2 = 1 - alpha / a;
      break;
    }

    case "notch": {
      b0 = 1;
      b1 = -2 * cos;
      b2 = 1;
      a0 = 1 + alpha;
      a1 = -2 * cos;
      a2 = 1 - alpha;
      break;
    }

    case "lowshelf": {
      const sqrtA = Math.sqrt(a);
      const shelfAlpha = (sin / 2) * Math.sqrt(2);

      b0 = a * ((a + 1) - (a - 1) * cos + 2 * sqrtA * shelfAlpha);
      b1 = 2 * a * ((a - 1) - (a + 1) * cos);
      b2 = a * ((a + 1) - (a - 1) * cos - 2 * sqrtA * shelfAlpha);

      a0 = (a + 1) + (a - 1) * cos + 2 * sqrtA * shelfAlpha;
      a1 = -2 * ((a - 1) + (a + 1) * cos);
      a2 = (a + 1) + (a - 1) * cos - 2 * sqrtA * shelfAlpha;
      break;
    }

    case "highshelf": {
      const sqrtA = Math.sqrt(a);
      const shelfAlpha = (sin / 2) * Math.sqrt(2);

      b0 = a * ((a + 1) + (a - 1) * cos + 2 * sqrtA * shelfAlpha);
      b1 = -2 * a * ((a - 1) + (a + 1) * cos);
      b2 = a * ((a + 1) + (a - 1) * cos - 2 * sqrtA * shelfAlpha);

      a0 = (a + 1) - (a - 1) * cos + 2 * sqrtA * shelfAlpha;
      a1 = 2 * ((a - 1) - (a + 1) * cos);
      a2 = (a + 1) - (a - 1) * cos - 2 * sqrtA * shelfAlpha;
      break;
    }
  }

  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: a1 / a0,
    a2: a2 / a0,
  };
}

export function clampFrequency(frequency: number, sampleRate: number): number {
  const nyquist = sampleRate / 2;
  return Math.min(nyquist - 1, Math.max(1, frequency));
}

/**
 * Returns the magnitude response of a biquad filter at a given frequency.
 *
 * @param coefficients Normalized biquad coefficients.
 * @param frequency Frequency in Hz to evaluate.
 * @param sampleRate Sample rate in Hz the coefficients were created for.
 * @returns Magnitude in dB. Floored at -240 dB so notch centers stay finite.
 */
export function getBiquadMagnitudeDb(
  coefficients: BiquadCoefficients,
  frequency: number,
  sampleRate: number,
): number {
  const omega = (2 * Math.PI * frequency) / sampleRate;
  const cos = Math.cos(omega);
  const sin = Math.sin(omega);
  const cos2 = Math.cos(2 * omega);
  const sin2 = Math.sin(2 * omega);

  const numeratorReal = coefficients.b0 + coefficients.b1 * cos + coefficients.b2 * cos2;
  const numeratorImaginary = -coefficients.b1 * sin - coefficients.b2 * sin2;
  const denominatorReal = 1 + coefficients.a1 * cos + coefficients.a2 * cos2;
  const denominatorImaginary = -coefficients.a1 * sin - coefficients.a2 * sin2;

  const numerator = Math.hypot(numeratorReal, numeratorImaginary);
  const denominator = Math.max(MIN_MAGNITUDE, Math.hypot(denominatorReal, denominatorImaginary));
  const magnitude = Math.max(MIN_MAGNITUDE, numerator / denominator);

  return 20 * Math.log10(magnitude);
}

/**
 * Returns whether the `gainDb` option changes the response of a filter type.
 *
 * @param type Filter type to check.
 * @returns `true` for peaking and shelving filters.
 */
export function filterTypeUsesGain(type: FilterType): boolean {
  return GAIN_FILTER_TYPES.includes(type);
}

/**
 * Returns whether the `q` option changes the response of a filter type.
 * Shelving filters use a fixed slope and therefore ignore `q`.
 *
 * @param type Filter type to check.
 * @returns `false` for shelving filters, otherwise `true`.
 */
export function filterTypeUsesQ(type: FilterType): boolean {
  return !SHELF_FILTER_TYPES.includes(type);
}

