import { FilterOptions, FilterType } from "./types";

const DEFAULT_FILTER_Q = Math.SQRT1_2;
const DEFAULT_FILTER_GAIN_DB = 0;
const SHELF_Q = Math.SQRT1_2;
const MAX_SHELF_MATCH_OMEGA = 0.75 * Math.PI;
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

/** Coefficients of a transparent biquad that passes the signal through unchanged. */
export const IDENTITY_BIQUAD: Readonly<BiquadCoefficients> = Object.freeze({ b0: 1, b1: 0, b2: 0, a1: 0, a2: 0 });

type BiquadPoles = Pick<BiquadCoefficients, "a1" | "a2">;
type BiquadZeros = Pick<BiquadCoefficients, "b0" | "b1" | "b2">;
type ShelfType = Extract<FilterType, "lowshelf" | "highshelf">;

/**
 * Squared magnitude of a polynomial `p(z) = c0 + c1·z⁻¹ + c2·z⁻²`, split into
 * `|p(e^jω)|² = dc·cos²(ω/2) + nyquist·sin²(ω/2) + cross·sin²(ω)`
 * with `dc = p(1)²`, `nyquist = p(-1)²` and `cross = -4·c0·c2`.
 */
type SquaredMagnitudeTerms = {
  dc: number;
  nyquist: number;
  cross: number;
};

/** Weights of the {@link SquaredMagnitudeTerms} at one angular frequency. */
type FrequencyWeights = {
  dc: number;
  nyquist: number;
  cross: number;
};

/**
 * Creates biquad coefficients whose magnitude response follows the analog prototype of the
 * filter type (Audio EQ Cookbook shapes) up to the Nyquist frequency.
 *
 * The bilinear transform used by the cookbook compresses the response towards Nyquist, so
 * slopes and bandwidths would change with the frequency. Instead, the poles are placed by
 * impulse invariance and the zeros are fitted to the analog magnitude, following Martin Vicanek,
 * "Matched Second Order Digital Filters" (2016): https://vicanek.de/articles/BiquadFits.pdf
 *
 * @param options Filter type, frequency, sample rate, Q and gain. The frequency is clamped with {@link clampFrequency}.
 * @returns Coefficients normalized to `a0 = 1`.
 */
export function createBiquadCoefficients(options: FilterOptions): BiquadCoefficients {
  const q = options.q ?? DEFAULT_FILTER_Q;
  const gainDb = options.gainDb ?? DEFAULT_FILTER_GAIN_DB;
  const frequency = clampFrequency(options.frequency, options.sampleRate);
  const omega = (2 * Math.PI * frequency) / options.sampleRate;

  switch (options.type) {
    case "lowpass":
      return createLowpass(omega, q);
    case "highpass":
      return createHighpass(omega, q);
    case "peaking":
      return createPeaking(omega, q, gainDb);
    case "notch":
      return createNotch(omega, q);
    case "lowshelf":
    case "highshelf":
      return createShelf(options.type, omega, gainDb);
  }
}

/** Unity gain at DC and the analog magnitude `q` at the cutoff (Vicanek, section 4.1). */
function createLowpass(omega: number, q: number): BiquadCoefficients {
  const poles = createMatchedPoles(omega, getDamping(q));
  const denominator = getDenominatorTerms(poles);
  const weights = createFrequencyWeights(omega);
  const cutoffTarget = evaluateSquaredMagnitude(denominator, weights) * q ** 2;
  const nyquist = (cutoffTarget - denominator.dc * weights.dc) / weights.nyquist;

  return { ...factorMinimumPhase({ dc: denominator.dc, nyquist, cross: 0 }), ...poles };
}

/** Double zero at DC and the analog magnitude `q` at the cutoff (Vicanek, section 4.2). */
function createHighpass(omega: number, q: number): BiquadCoefficients {
  const poles = createMatchedPoles(omega, getDamping(q));
  const weights = createFrequencyWeights(omega);
  const denominatorAtCutoff = evaluateSquaredMagnitude(getDenominatorTerms(poles), weights);
  const b0 = (q * Math.sqrt(denominatorAtCutoff)) / (4 * weights.nyquist);

  return { b0, b1: -2 * b0, b2: b0, ...poles };
}

/** A cut is the exact inverse of the boost with the same absolute gain, like in the analog prototype. */
function createPeaking(omega: number, q: number, gainDb: number): BiquadCoefficients {
  const boost = createPeakingBoost(omega, q, getLinearGain(Math.abs(gainDb)));
  return gainDb < 0 ? invertBiquad(boost) : boost;
}

/** Unity gain at DC, the analog gain at the center and a flat top at the center (Vicanek, section 4.4). */
function createPeakingBoost(omega: number, q: number, linearGain: number): BiquadCoefficients {
  const poles = createMatchedPoles(omega, getDamping(Math.sqrt(linearGain) * q));
  const denominator = getDenominatorTerms(poles);
  const weights = createFrequencyWeights(omega);
  const gainSquared = linearGain ** 2;
  const centerTarget = evaluateSquaredMagnitude(denominator, weights) * gainSquared;
  const denominatorSlope =
    denominator.nyquist - denominator.dc + 4 * (weights.dc - weights.nyquist) * denominator.cross;
  const slopeTarget = denominatorSlope * gainSquared;
  const cross = (centerTarget - slopeTarget * weights.nyquist - denominator.dc) / (4 * weights.nyquist ** 2);
  const nyquist = slopeTarget + denominator.dc + 4 * (weights.nyquist - weights.dc) * cross;

  return { ...factorMinimumPhase({ dc: denominator.dc, nyquist, cross }), ...poles };
}

/** Zeros exactly at the center frequency and unity gain at DC. */
function createNotch(omega: number, q: number): BiquadCoefficients {
  const poles = createMatchedPoles(omega, getDamping(q));
  const b0 = (1 + poles.a1 + poles.a2) / (4 * createFrequencyWeights(omega).nyquist);

  return { b0, b1: -2 * Math.cos(omega) * b0, b2: b0, ...poles };
}

/**
 * Fits the shelf variant with its poles below the center frequency (lowshelf boost, highshelf cut)
 * and inverts it for the opposite gain, because a direct fit of poles above the center is inaccurate.
 */
function createShelf(type: ShelfType, omega: number, gainDb: number): BiquadCoefficients {
  const hasPolesBelowCenter = (type === "lowshelf") === (gainDb >= 0);
  const shelf = createShelfWithPolesBelowCenter(type, omega, hasPolesBelowCenter ? gainDb : -gainDb);
  return hasPolesBelowCenter ? shelf : invertBiquad(shelf);
}

/**
 * Matches the analog magnitude at DC, at Nyquist and at the center frequency. Close to Nyquist,
 * the fit uses {@link MAX_SHELF_MATCH_OMEGA} instead of the center, where it stays well-conditioned.
 */
function createShelfWithPolesBelowCenter(type: ShelfType, omega: number, gainDb: number): BiquadCoefficients {
  const amplitude = Math.sqrt(getLinearGain(gainDb));
  const poleOmega = type === "lowshelf" ? omega / Math.sqrt(amplitude) : omega * Math.sqrt(amplitude);
  const poles = createMatchedPoles(poleOmega, getDamping(SHELF_Q));
  const denominator = getDenominatorTerms(poles);
  const getAnalogMagnitude = (targetOmega: number) =>
    getAnalogShelfSquaredMagnitude(type, targetOmega / omega, amplitude);

  const matchOmega = Math.min(omega, MAX_SHELF_MATCH_OMEGA);
  const matchWeights = createFrequencyWeights(matchOmega);
  const dc = denominator.dc * getAnalogMagnitude(0);
  const nyquist = denominator.nyquist * getAnalogMagnitude(Math.PI);
  const matchTarget = evaluateSquaredMagnitude(denominator, matchWeights) * getAnalogMagnitude(matchOmega);
  const cross = (matchTarget - dc * matchWeights.dc - nyquist * matchWeights.nyquist) / matchWeights.cross;

  return { ...factorMinimumPhase({ dc, nyquist, cross }), ...poles };
}

/**
 * Squared magnitude of the analog Audio EQ Cookbook shelf with a fixed slope.
 *
 * @param frequencyRatio Frequency relative to the center frequency.
 * @param amplitude The cookbook's `A = 10^(gainDb / 40)`.
 */
function getAnalogShelfSquaredMagnitude(type: ShelfType, frequencyRatio: number, amplitude: number): number {
  const ratioSquared = frequencyRatio ** 2;
  const dampingTerm = (amplitude / SHELF_Q ** 2) * ratioSquared;
  const lowshelfNumerator = (amplitude - ratioSquared) ** 2 + dampingTerm;
  const lowshelfDenominator = (1 - amplitude * ratioSquared) ** 2 + dampingTerm;
  const shape =
    type === "lowshelf" ? lowshelfNumerator / lowshelfDenominator : lowshelfDenominator / lowshelfNumerator;

  return amplitude ** 2 * shape;
}

/** Places the poles of the analog prototype by impulse invariance (Vicanek, equation 12). */
function createMatchedPoles(omega: number, damping: number): BiquadPoles {
  if (damping < 1) {
    const radius = Math.exp(-damping * omega);
    const angle = Math.sqrt(1 - damping ** 2) * omega;
    return { a1: -2 * radius * Math.cos(angle), a2: radius ** 2 };
  }

  const spread = Math.sqrt(damping ** 2 - 1) * omega;
  const slowPole = Math.exp(-damping * omega + spread);
  const fastPole = Math.exp(-damping * omega - spread);
  return { a1: -(slowPole + fastPole), a2: slowPole * fastPole };
}

/**
 * Returns the minimum-phase zeros whose squared magnitude has the given terms (Vicanek, equation 29).
 * Terms that would require the square root of a negative number are clamped to zero.
 */
function factorMinimumPhase(terms: SquaredMagnitudeTerms): BiquadZeros {
  const dcRoot = Math.sqrt(Math.max(0, terms.dc));
  const nyquistRoot = Math.sqrt(Math.max(0, terms.nyquist));
  const outerCoefficientSum = (dcRoot + nyquistRoot) / 2;
  const b0 = (outerCoefficientSum + Math.sqrt(Math.max(0, outerCoefficientSum ** 2 + terms.cross))) / 2;

  return { b0, b1: (dcRoot - nyquistRoot) / 2, b2: -terms.cross / (4 * b0) };
}

/** Swaps poles and zeros, which turns a boost into the cut with the same absolute gain. */
function invertBiquad(coefficients: BiquadCoefficients): BiquadCoefficients {
  const { b0, b1, b2, a1, a2 } = coefficients;
  return { b0: 1 / b0, b1: a1 / b0, b2: a2 / b0, a1: b1 / b0, a2: b2 / b0 };
}

function getDenominatorTerms(poles: BiquadPoles): SquaredMagnitudeTerms {
  return {
    dc: (1 + poles.a1 + poles.a2) ** 2,
    nyquist: (1 - poles.a1 + poles.a2) ** 2,
    cross: -4 * poles.a2,
  };
}

/**
 * Derives all weights from `sin²(ω/2)` so that `dc + nyquist = 1` and `cross = 4·dc·nyquist` hold
 * consistently. The fits cancel large terms at low frequencies and lose precision otherwise.
 */
function createFrequencyWeights(omega: number): FrequencyWeights {
  const nyquist = Math.sin(omega / 2) ** 2;
  const dc = 1 - nyquist;
  return { dc, nyquist, cross: 4 * dc * nyquist };
}

function evaluateSquaredMagnitude(terms: SquaredMagnitudeTerms, weights: FrequencyWeights): number {
  return terms.dc * weights.dc + terms.nyquist * weights.nyquist + terms.cross * weights.cross;
}

function getDamping(q: number): number {
  return 1 / (2 * q);
}

function getLinearGain(gainDb: number): number {
  return Math.pow(10, gainDb / 20);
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

