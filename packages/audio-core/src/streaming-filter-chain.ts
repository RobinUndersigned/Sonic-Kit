import { IDENTITY_BIQUAD, type BiquadCoefficients } from "./dsp-math";

const COEFFICIENTS_PER_STAGE = 5;
const STATE_VALUES_PER_STAGE = 4;

export type StreamingFilterChainOptions = {
  /** Number of biquad stages. Every chain passed to {@link StreamingFilterChain.setChain} must have exactly this many. */
  stageCount: number;
  /** Number of samples over which coefficient and output gain changes are interpolated. `0` applies changes immediately. */
  transitionLength: number;
};

/**
 * Runs audio block by block through a fixed number of biquad stages followed by an output gain, and keeps the
 * filter state of every channel between blocks. This makes it suitable for real-time processing, for example in
 * an `AudioWorkletProcessor`, while producing the same result as the offline buffer operations.
 *
 * New coefficients are reached by linear interpolation over the transition length, so parameter changes during
 * playback do not click. Every intermediate stage stays stable, because the stable region of `(a1, a2)` is convex.
 * Disabled stages can be expressed with {@link IDENTITY_BIQUAD}.
 */
export class StreamingFilterChain {
  private readonly stageCount: number;
  private readonly transitionLength: number;
  private readonly coefficients: Float64Array;
  private readonly targetCoefficients: Float64Array;
  private readonly coefficientSteps: Float64Array;
  private readonly channelStates: Float64Array[] = [];
  private outputGain = 1;
  private targetOutputGain = 1;
  private outputGainStep = 0;
  private remainingTransitionSamples = 0;

  /**
   * Creates a transparent chain: every stage starts as {@link IDENTITY_BIQUAD} with an output gain of 0 dB.
   *
   * @param options Number of stages and transition length in samples.
   * @throws RangeError If the stage count or the transition length is not a non-negative integer.
   */
  constructor(options: StreamingFilterChainOptions) {
    validateNonNegativeInteger("Stage count", options.stageCount);
    validateNonNegativeInteger("Transition length", options.transitionLength);

    this.stageCount = options.stageCount;
    this.transitionLength = options.transitionLength;
    this.coefficients = new Float64Array(options.stageCount * COEFFICIENTS_PER_STAGE);
    this.targetCoefficients = new Float64Array(options.stageCount * COEFFICIENTS_PER_STAGE);
    this.coefficientSteps = new Float64Array(options.stageCount * COEFFICIENTS_PER_STAGE);

    for (let stage = 0; stage < options.stageCount; stage++) {
      writeStageCoefficients(this.targetCoefficients, stage, IDENTITY_BIQUAD);
    }

    this.coefficients.set(this.targetCoefficients);
  }

  /**
   * Sets new target coefficients and a new output gain. They are reached after the transition length, starting
   * from the current, possibly still interpolating values. Filter states are kept.
   *
   * @param stages Coefficients of all stages in processing order.
   * @param outputGainDb Gain in dB applied after the last stage.
   * @throws RangeError If the number of stages differs from the stage count or a value is not finite.
   */
  setChain(stages: readonly Readonly<BiquadCoefficients>[], outputGainDb: number): void {
    this.validateChain(stages, outputGainDb);

    stages.forEach((coefficients, stage) => writeStageCoefficients(this.targetCoefficients, stage, coefficients));
    this.targetOutputGain = Math.pow(10, outputGainDb / 20);

    if (this.transitionLength === 0) {
      this.finishTransition();
      return;
    }

    for (let index = 0; index < this.coefficients.length; index++) {
      this.coefficientSteps[index] = (this.targetCoefficients[index] - this.coefficients[index]) / this.transitionLength;
    }

    this.outputGainStep = (this.targetOutputGain - this.outputGain) / this.transitionLength;
    this.remainingTransitionSamples = this.transitionLength;
  }

  /**
   * Filters one block of audio. Input channel `n` is written to output channel `n`.
   * Output channels without a matching input channel are filled with silence. Channels that are missing in a
   * block lose their filter state and start from silence when they return.
   *
   * @param input Input channels of the block.
   * @param output Output channels of the block. Its first channel defines the block length.
   * @throws RangeError If a processed input or output channel is shorter or longer than the block.
   */
  process(input: readonly Float32Array[], output: readonly Float32Array[]): void {
    const channelCount = Math.min(input.length, output.length);
    const frameCount = output[0]?.length ?? 0;

    validateChannelLengths(input, output, channelCount, frameCount);
    this.prepareChannelStates(channelCount);

    for (let frame = 0; frame < frameCount; frame++) {
      if (this.remainingTransitionSamples > 0) {
        this.advanceTransition();
      }

      for (let channel = 0; channel < channelCount; channel++) {
        output[channel][frame] = this.processSample(input[channel][frame], this.channelStates[channel]);
      }
    }

    for (let channel = channelCount; channel < output.length; channel++) {
      output[channel].fill(0);
    }
  }

  /** Runs one sample through all stages in Direct Form I, which keeps no coefficients in its state. */
  private processSample(sample: number, state: Float64Array): number {
    let signal = sample;

    for (let stage = 0; stage < this.stageCount; stage++) {
      const coefficientOffset = stage * COEFFICIENTS_PER_STAGE;
      const stateOffset = stage * STATE_VALUES_PER_STAGE;
      const x1 = state[stateOffset];
      const x2 = state[stateOffset + 1];
      const y1 = state[stateOffset + 2];
      const y2 = state[stateOffset + 3];
      const y0 =
        this.coefficients[coefficientOffset] * signal +
        this.coefficients[coefficientOffset + 1] * x1 +
        this.coefficients[coefficientOffset + 2] * x2 -
        this.coefficients[coefficientOffset + 3] * y1 -
        this.coefficients[coefficientOffset + 4] * y2;

      state[stateOffset] = signal;
      state[stateOffset + 1] = x1;
      state[stateOffset + 2] = y0;
      state[stateOffset + 3] = y1;
      signal = y0;
    }

    return signal * this.outputGain;
  }

  private advanceTransition(): void {
    this.remainingTransitionSamples--;

    if (this.remainingTransitionSamples === 0) {
      this.finishTransition();
      return;
    }

    for (let index = 0; index < this.coefficients.length; index++) {
      this.coefficients[index] += this.coefficientSteps[index];
    }

    this.outputGain += this.outputGainStep;
  }

  /** Jumps to the exact target values, so rounding errors of the interpolation do not accumulate. */
  private finishTransition(): void {
    this.coefficients.set(this.targetCoefficients);
    this.outputGain = this.targetOutputGain;
    this.remainingTransitionSamples = 0;
  }

  private prepareChannelStates(channelCount: number): void {
    this.channelStates.length = Math.min(this.channelStates.length, channelCount);

    while (this.channelStates.length < channelCount) {
      this.channelStates.push(new Float64Array(this.stageCount * STATE_VALUES_PER_STAGE));
    }
  }

  private validateChain(stages: readonly Readonly<BiquadCoefficients>[], outputGainDb: number): void {
    if (stages.length !== this.stageCount) {
      throw new RangeError(`Filter chain needs ${this.stageCount} stages, but ${stages.length} were given.`);
    }

    stages.forEach((coefficients, stage) => {
      const { b0, b1, b2, a1, a2 } = coefficients;

      if (![b0, b1, b2, a1, a2].every(Number.isFinite)) {
        throw new RangeError(`Stage ${stage + 1} coefficients must be finite numbers.`);
      }
    });

    if (!Number.isFinite(outputGainDb)) {
      throw new RangeError(`Output gain must be a finite number of dB, but was ${outputGainDb}.`);
    }
  }
}

function writeStageCoefficients(
  destination: Float64Array,
  stage: number,
  coefficients: Readonly<BiquadCoefficients>,
): void {
  const offset = stage * COEFFICIENTS_PER_STAGE;

  destination[offset] = coefficients.b0;
  destination[offset + 1] = coefficients.b1;
  destination[offset + 2] = coefficients.b2;
  destination[offset + 3] = coefficients.a1;
  destination[offset + 4] = coefficients.a2;
}

function validateChannelLengths(
  input: readonly Float32Array[],
  output: readonly Float32Array[],
  channelCount: number,
  frameCount: number,
): void {
  for (let channel = 0; channel < channelCount; channel++) {
    if (input[channel].length !== frameCount || output[channel].length !== frameCount) {
      throw new RangeError(
        `Channel ${channel + 1} must have ${frameCount} input and output samples, ` +
          `but has ${input[channel].length} input and ${output[channel].length} output samples.`,
      );
    }
  }
}

function validateNonNegativeInteger(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, but was ${value}.`);
  }
}
