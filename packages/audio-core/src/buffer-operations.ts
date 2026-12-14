import {AudioData, EightBandEqOptions, FilterOptions, ThreeBandEqOptions, TimeRange} from "./types";
import {cloneEmptyAudioData, createAudioData} from "./audio-data";
import {createBiquadCoefficients, type BiquadCoefficients} from "./dsp-math";
import {createEightBandEqCoefficients, DEFAULT_EIGHT_BAND_EQ_OUTPUT_GAIN_DB} from "./eight-band-eq";

const DEFAULT_THREE_BAND_LOW_FREQUENCY = 200;
const DEFAULT_THREE_BAND_MID_FREQUENCY = 1_000;
const DEFAULT_THREE_BAND_HIGH_FREQUENCY = 6_000;
const DEFAULT_THREE_BAND_MID_Q = 1;
const DEFAULT_THREE_BAND_OUTPUT_GAIN_DB = 0;

/**
 * Returns a new buffer trimmed to a given time range.
 *
 * @param audio Source audio buffer.
 * @param range Time range in seconds. Start and end are clamped to valid sample indices.
 * @returns New audio buffer containing only the selected range.
 */
export function trimBuffer(audio: AudioData, range: TimeRange): AudioData {
  const startSample = clampSample(
    Math.floor(range.start * audio.sampleRate),
    audio.length,
  );

  const endSample = clampSample(
    Math.floor(range.end * audio.sampleRate),
    audio.length,
  );

  const from = Math.min(startSample, endSample);
  const to = Math.max(startSample, endSample);

  return createAudioData({
    sampleRate: audio.sampleRate,
    channelData: audio.channelData.map(channel =>
      new Float32Array(channel.slice(from, to)),
    ),
  });
}

/**
 * Returns a new buffer with gain applied to all samples.
 *
 * @param audio Source audio buffer.
 * @param db Gain in dB. Positive values amplify, negative values attenuate.
 * @returns New audio buffer with scaled samples.
 */
export function gainBuffer(audio: AudioData, db: number): AudioData {
  const gain = Math.pow(10, db / 20);
  const output = cloneEmptyAudioData(audio);

  forEachSample(audio, output, sample => sample * gain);

  return output;
}

/**
 * Returns a new buffer with a linear fade-in or fade-out.
 *
 * @param audio Source audio buffer.
 * @param duration Fade duration in seconds.
 * @param direction Fade direction: "in" for fade-in, "out" for fade-out.
 * @returns New audio buffer with the fade applied.
 */
export function fadeBuffer(
  audio: AudioData,
  duration: number,
  direction: "in" | "out",
): AudioData {
  const output = cloneEmptyAudioData(audio);
  const fadeSamples = Math.max(1, Math.floor(duration * audio.sampleRate));

  forEachSample(audio, output, (sample, index, length) => {
    const fadeIndex = direction === "in" ? index : length - index - 1;
    const factor = Math.min(1, Math.max(0, fadeIndex / fadeSamples));

    return sample * factor;
  });

  return output;
}

/**
 * Returns a new buffer with sample order reversed for each channel.
 *
 * @param audio Source audio buffer.
 * @returns New audio buffer that plays in reverse.
 */
export function reverseBuffer(audio: AudioData): AudioData {
  return createAudioData({
    sampleRate: audio.sampleRate,
    channelData: audio.channelData.map(channel => {
      const reversed = new Float32Array(channel.length);

      for (let i = 0; i < channel.length; i++) {
        reversed[i] = channel[channel.length - i - 1];
      }

      return reversed;
    }),
  });
}

/**
 * Returns a new buffer normalized to a target peak level.
 *
 * @param audio Source audio buffer.
 * @param peakDb Target peak level in dBFS. Defaults to -1 dBFS.
 * @returns New normalized audio buffer. Silent input is returned unchanged.
 */
export function normalizeBuffer(audio: AudioData, peakDb = -1): AudioData {
  const peak = getPeak(audio);

  if (peak === 0) {
    return createAudioData({
      sampleRate: audio.sampleRate,
      channelData: audio.channelData,
    });
  }

  const targetPeak = Math.pow(10, peakDb / 20);
  const gain = targetPeak / peak;

  const output = cloneEmptyAudioData(audio);

  forEachSample(audio, output, sample => sample * gain);

  return output;
}

/**
 * Returns the maximum absolute sample value across all channels.
 *
 * @param audio Source audio buffer.
 * @returns Peak amplitude as a non-negative linear amplitude value.
 */
function getPeak(audio: AudioData): number {
  let peak = 0;

  for (const channel of audio.channelData) {
    for (const sample of channel) {
      peak = Math.max(peak, Math.abs(sample));
    }
  }

  return peak;
}

/**
 * Maps all samples from a source buffer into a destination buffer.
 *
 * @param input Source audio buffer.
 * @param output Destination audio buffer with matching channel and sample layout.
 * @param map Mapping callback receiving sample value, sample index, and channel length.
 */
function forEachSample(
  input: AudioData,
  output: AudioData,
  map: (sample: number, index: number, length: number) => number,
): void {
  for (let channel = 0; channel < input.numberOfChannels; channel++) {
    const source = input.channelData[channel];
    const target = output.channelData[channel];

    for (let i = 0; i < source.length; i++) {
      target[i] = map(source[i], i, source.length);
    }
  }
}

/**
 * Clamps a sample index to the valid range `[0, length]`.
 *
 * @param sample Requested sample index.
 * @param length Upper bound of the valid index range.
 * @returns Sample index clamped to the valid range.
 */
function clampSample(sample: number, length: number): number {
  return Math.min(length, Math.max(0, sample));
}


export function filterBuffer(
  audio: AudioData,
  options: FilterOptions,
): AudioData {
  const coefficients = createBiquadCoefficients({
    type: options.type,
    frequency: options.frequency,
    sampleRate: audio.sampleRate,
    q: options.q,
    gainDb: options.gainDb,
  });

  return createAudioData({
    sampleRate: audio.sampleRate,
    channelData: audio.channelData.map(channel =>
      applyBiquadFilter(channel, coefficients),
    ),
  });
}

function applyBiquadFilter(
  input: Float32Array,
  coefficients: BiquadCoefficients,
): Float32Array {
  const output = new Float32Array(input.length);

  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;

  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];

    const y0 =
      coefficients.b0 * x0 +
      coefficients.b1 * x1 +
      coefficients.b2 * x2 -
      coefficients.a1 * y1 -
      coefficients.a2 * y2;

    output[i] = y0;

    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }

  return output;
}


export function threeBandEqBuffer(
  audio: AudioData,
  options: ThreeBandEqOptions,
): AudioData {
  const lowFrequency = options.lowFrequency ?? DEFAULT_THREE_BAND_LOW_FREQUENCY;
  const midFrequency = options.midFrequency ?? DEFAULT_THREE_BAND_MID_FREQUENCY;
  const highFrequency = options.highFrequency ?? DEFAULT_THREE_BAND_HIGH_FREQUENCY;
  const midQ = options.midQ ?? DEFAULT_THREE_BAND_MID_Q;
  const outputGainDb = options.outputGainDb ?? DEFAULT_THREE_BAND_OUTPUT_GAIN_DB;

  const lowShelf = createBiquadCoefficients({
    type: "lowshelf",
    frequency: lowFrequency,
    sampleRate: audio.sampleRate,
    gainDb: options.lowGainDb,
  });

  const midPeak = createBiquadCoefficients({
    type: "peaking",
    frequency: midFrequency,
    sampleRate: audio.sampleRate,
    q: midQ,
    gainDb: options.midGainDb,
  });

  const highShelf = createBiquadCoefficients({
    type: "highshelf",
    frequency: highFrequency,
    sampleRate: audio.sampleRate,
    gainDb: options.highGainDb,
  });

  return applyFilterChain(audio, [lowShelf, midPeak, highShelf], outputGainDb);
}

/**
 * Returns a new buffer processed by an eight-band parametric EQ.
 *
 * @param audio Source audio buffer.
 * @param options Up to eight bands, processed in order, and an optional output gain in dB.
 * @returns New audio buffer with all enabled bands and the output gain applied.
 * @throws RangeError If more than eight bands are given or a band or the output gain is invalid.
 */
export function eightBandEqBuffer(
  audio: AudioData,
  options: EightBandEqOptions,
): AudioData {
  return applyFilterChain(
    audio,
    createEightBandEqCoefficients(options, audio.sampleRate),
    options.outputGainDb ?? DEFAULT_EIGHT_BAND_EQ_OUTPUT_GAIN_DB,
  );
}

/**
 * Runs every channel through a series of biquad filters and applies an output gain afterwards.
 *
 * @param audio Source audio buffer.
 * @param chain Biquad coefficients in processing order.
 * @param outputGainDb Gain in dB applied after the last filter.
 * @returns New audio buffer with the filter chain applied.
 */
function applyFilterChain(
  audio: AudioData,
  chain: readonly BiquadCoefficients[],
  outputGainDb: number,
): AudioData {
  const outputGain = Math.pow(10, outputGainDb / 20);

  return createAudioData({
    sampleRate: audio.sampleRate,
    channelData: audio.channelData.map(channel => {
      const filtered = chain.reduce<Float32Array>(
        (signal, coefficients) => applyBiquadFilter(signal, coefficients),
        channel,
      );

      return applyLinearGain(filtered, outputGain);
    }),
  });
}

function applyLinearGain(
  input: Float32Array,
  gain: number,
): Float32Array {
  const output = new Float32Array(input.length);

  for (let i = 0; i < input.length; i++) {
    output[i] = input[i] * gain;
  }

  return output;
}