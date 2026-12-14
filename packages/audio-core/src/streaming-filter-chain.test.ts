import { describe, expect, it } from "vitest";
import { createAudioData } from "./audio-data";
import { eightBandEqBuffer } from "./buffer-operations";
import { createBiquadCoefficients, IDENTITY_BIQUAD } from "./dsp-math";
import { createEightBandEqCoefficients } from "./eight-band-eq";
import { StreamingFilterChain } from "./streaming-filter-chain";
import { EightBandEqOptions } from "./types";

const DEFAULT_SAMPLE_RATE = 44_100;
const RENDER_QUANTUM_LENGTH = 128;
const TEST_SIGNAL_LENGTH = 4_096;
const HALF_GAIN_DB = 20 * Math.log10(0.5);
// The offline operations round to 32-bit floats between stages, the streaming chain does not.
const OFFLINE_MATCH_TOLERANCE = 1e-5;
const MAX_SWITCHING_PEAK = 1_000;
const RANDOM_MULTIPLIER = 1_664_525;
const RANDOM_INCREMENT = 1_013_904_223;
const RANDOM_MODULUS = 2 ** 32;
const ALL_FILTER_TYPES_OUTPUT_GAIN_DB = -3;
const ALL_FILTER_TYPES_EQ: EightBandEqOptions = {
  bands: [
    { type: "highpass", frequency: 40, q: 0.7 },
    { type: "lowshelf", frequency: 120, gainDb: 4 },
    { type: "peaking", frequency: 400, gainDb: -3, q: 1.2 },
    { type: "notch", frequency: 1_000, q: 8 },
    { type: "peaking", frequency: 2_500, gainDb: 5, q: 2 },
    { type: "peaking", frequency: 6_000, gainDb: 2, q: 0.8 },
    { type: "highshelf", frequency: 8_000, gainDb: -4 },
    { type: "lowpass", frequency: 16_000, q: 0.7 },
  ],
  outputGainDb: ALL_FILTER_TYPES_OUTPUT_GAIN_DB,
};

/** Deterministic white noise between -1 and 1 from a linear congruential generator. */
function createNoise(length: number, seed: number): Float32Array<ArrayBuffer> {
  let state = seed;

  return Float32Array.from({ length }, () => {
    state = (state * RANDOM_MULTIPLIER + RANDOM_INCREMENT) % RANDOM_MODULUS;
    return (2 * state) / RANDOM_MODULUS - 1;
  });
}

function processInBlocks(
  chain: StreamingFilterChain,
  input: readonly Float32Array[],
  blockLength: number,
): Float32Array[] {
  const output = input.map(channel => new Float32Array(channel.length));

  for (let start = 0; start < input[0].length; start += blockLength) {
    const end = Math.min(start + blockLength, input[0].length);

    chain.process(
      input.map(channel => channel.subarray(start, end)),
      output.map(channel => channel.subarray(start, end)),
    );
  }

  return output;
}

function processConstantSignal(chain: StreamingFilterChain, length: number): number[] {
  const output = new Float32Array(length);

  chain.process([new Float32Array(length).fill(1)], [output]);

  return Array.from(output);
}

function getMaxDifference(actual: readonly Float32Array[], expected: readonly Float32Array[]): number {
  return Math.max(
    ...actual.flatMap((channel, channelIndex) =>
      Array.from(channel, (sample, index) => Math.abs(sample - expected[channelIndex][index])),
    ),
  );
}

describe("StreamingFilterChain", () => {
  describe("process", () => {
    it("matches the offline eight-band EQ when processed in render quanta", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [createNoise(TEST_SIGNAL_LENGTH, 1), createNoise(TEST_SIGNAL_LENGTH, 2)],
      });
      const stages = createEightBandEqCoefficients(ALL_FILTER_TYPES_EQ, DEFAULT_SAMPLE_RATE);
      const chain = new StreamingFilterChain({ stageCount: stages.length, transitionLength: 0 });

      chain.setChain(stages, ALL_FILTER_TYPES_OUTPUT_GAIN_DB);
      const actual = processInBlocks(chain, audio.channelData, RENDER_QUANTUM_LENGTH);
      const expected = eightBandEqBuffer(audio, ALL_FILTER_TYPES_EQ).channelData;

      expect(actual.map(channel => channel.length)).toEqual([TEST_SIGNAL_LENGTH, TEST_SIGNAL_LENGTH]);
      expect(getMaxDifference(actual, expected)).toBeLessThan(OFFLINE_MATCH_TOLERANCE);
    });

    it("produces the same samples for any block length, also during a transition", () => {
      const input = [createNoise(TEST_SIGNAL_LENGTH, 3)];
      const stages = [
        createBiquadCoefficients({ type: "peaking", frequency: 1_000, sampleRate: DEFAULT_SAMPLE_RATE, q: 2, gainDb: 9 }),
      ];

      const [singleBlock, ...otherBlockLengths] = [TEST_SIGNAL_LENGTH, 1, 37, RENDER_QUANTUM_LENGTH].map(
        blockLength => {
          const chain = new StreamingFilterChain({ stageCount: 1, transitionLength: 300 });
          chain.setChain(stages, -2);
          return processInBlocks(chain, input, blockLength);
        },
      );

      expect(otherBlockLengths).toEqual([singleBlock, singleBlock, singleBlock]);
    });

    it("starts as a transparent chain", () => {
      const input = [createNoise(RENDER_QUANTUM_LENGTH, 4), createNoise(RENDER_QUANTUM_LENGTH, 5)];
      const chain = new StreamingFilterChain({ stageCount: 3, transitionLength: 64 });

      expect(processInBlocks(chain, input, RENDER_QUANTUM_LENGTH)).toEqual(input);
    });

    it("silences output channels without input and restarts returning channels from silence", () => {
      const chain = new StreamingFilterChain({ stageCount: 1, transitionLength: 0 });
      const createOnes = () => new Float32Array(4).fill(1);
      const firstStereoBlock = [new Float32Array(4), new Float32Array(4)];
      const monoBlock = [new Float32Array(4), createOnes()];
      const secondStereoBlock = [new Float32Array(4), new Float32Array(4)];

      chain.setChain([{ ...IDENTITY_BIQUAD, b1: 1 }], 0);
      chain.process([createOnes(), createOnes()], firstStereoBlock);
      chain.process([createOnes()], monoBlock);
      chain.process([createOnes(), createOnes()], secondStereoBlock);

      expect(firstStereoBlock.map(channel => Array.from(channel))).toEqual([
        [1, 2, 2, 2],
        [1, 2, 2, 2],
      ]);
      expect(monoBlock.map(channel => Array.from(channel))).toEqual([
        [2, 2, 2, 2],
        [0, 0, 0, 0],
      ]);
      expect(secondStereoBlock.map(channel => Array.from(channel))).toEqual([
        [2, 2, 2, 2],
        [1, 2, 2, 2],
      ]);
    });

    it("stays finite while switching rapidly between very different filters", () => {
      const filters = [
        createBiquadCoefficients({ type: "lowpass", frequency: 30, sampleRate: DEFAULT_SAMPLE_RATE, q: 20 }),
        createBiquadCoefficients({ type: "highpass", frequency: 18_000, sampleRate: DEFAULT_SAMPLE_RATE, q: 20 }),
        createBiquadCoefficients({
          type: "peaking",
          frequency: 60,
          sampleRate: DEFAULT_SAMPLE_RATE,
          q: 20,
          gainDb: 24,
        }),
        createBiquadCoefficients({ type: "notch", frequency: 15_000, sampleRate: DEFAULT_SAMPLE_RATE, q: 20 }),
        createBiquadCoefficients({ type: "highshelf", frequency: 10_000, sampleRate: DEFAULT_SAMPLE_RATE, gainDb: -24 }),
      ];
      const chain = new StreamingFilterChain({ stageCount: 1, transitionLength: 32 });
      const input = createNoise(RENDER_QUANTUM_LENGTH, 6);
      const output = new Float32Array(RENDER_QUANTUM_LENGTH);
      let peak = 0;

      for (let block = 0; block < 500; block++) {
        chain.setChain([filters[block % filters.length]], 0);
        chain.process([input], [output]);
        peak = Math.max(peak, ...output.map(Math.abs));
      }

      expect(peak).toBeLessThan(MAX_SWITCHING_PEAK);
    });

    it("rejects channels with a different length than the block", () => {
      const chain = new StreamingFilterChain({ stageCount: 1, transitionLength: 0 });

      expect(() => chain.process([new Float32Array(4)], [new Float32Array(8)])).toThrow(RangeError);
    });
  });

  describe("setChain", () => {
    it.each([
      { name: "output gain", stages: [IDENTITY_BIQUAD], outputGainDb: HALF_GAIN_DB },
      { name: "coefficients", stages: [{ ...IDENTITY_BIQUAD, b0: 0.5 }], outputGainDb: 0 },
    ])("interpolates the $name linearly over the transition length", ({ stages, outputGainDb }) => {
      const chain = new StreamingFilterChain({ stageCount: 1, transitionLength: 4 });

      chain.setChain(stages, outputGainDb);

      expect(processConstantSignal(chain, 6)).toEqual(
        [0.875, 0.75, 0.625, 0.5, 0.5, 0.5].map(value => expect.closeTo(value, 6)),
      );
    });

    it("continues from the current values when the chain changes during a transition", () => {
      const chain = new StreamingFilterChain({ stageCount: 1, transitionLength: 4 });

      chain.setChain([IDENTITY_BIQUAD], HALF_GAIN_DB);
      const beforeChange = processConstantSignal(chain, 2);
      chain.setChain([IDENTITY_BIQUAD], 0);
      const afterChange = processConstantSignal(chain, 5);

      expect([...beforeChange, ...afterChange]).toEqual(
        [0.875, 0.75, 0.8125, 0.875, 0.9375, 1, 1].map(value => expect.closeTo(value, 6)),
      );
    });

    it("applies changes immediately without a transition length", () => {
      const chain = new StreamingFilterChain({ stageCount: 1, transitionLength: 0 });

      chain.setChain([{ ...IDENTITY_BIQUAD, b0: 0.5 }], HALF_GAIN_DB);

      expect(processConstantSignal(chain, 3)).toEqual([0.25, 0.25, 0.25].map(value => expect.closeTo(value, 6)));
    });

    it("rejects invalid chains and keeps the previous chain", () => {
      const chain = new StreamingFilterChain({ stageCount: 1, transitionLength: 0 });

      expect(() => chain.setChain([IDENTITY_BIQUAD, IDENTITY_BIQUAD], 0)).toThrow(RangeError);
      expect(() => chain.setChain([{ ...IDENTITY_BIQUAD, a1: Number.NaN }], 0)).toThrow(RangeError);
      expect(() => chain.setChain([{ ...IDENTITY_BIQUAD, b0: 0.5 }], Number.POSITIVE_INFINITY)).toThrow(RangeError);
      expect(processConstantSignal(chain, 2)).toEqual([1, 1]);
    });
  });

  describe("constructor", () => {
    it.each([
      { stageCount: -1, transitionLength: 0 },
      { stageCount: 1.5, transitionLength: 0 },
      { stageCount: 1, transitionLength: -1 },
      { stageCount: 1, transitionLength: Number.NaN },
    ])("rejects the options %o", options => {
      expect(() => new StreamingFilterChain(options)).toThrow(RangeError);
    });
  });
});
