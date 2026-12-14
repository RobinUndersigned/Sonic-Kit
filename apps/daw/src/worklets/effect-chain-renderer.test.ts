import { describe, expect, it } from "vitest";
import { createBiquadCoefficients, IDENTITY_BIQUAD, StreamingFilterChain } from "@sonic-kit/audio-core";
import { EffectChainRenderer } from "./effect-chain-renderer";
import type { EffectChainEntry } from "./effect-chain-worklet-types";

const SAMPLE_RATE = 48_000;
const BLOCK_LENGTH = 8;
// Lengths of a few samples keep the expected samples readable.
const TRANSITION_LENGTH = 4;
const FADE_LENGTH = 2;
const QUIET_LEVEL = 1e-8;

/** Effect without filtering that scales the signal, so the expected samples of a constant input are exact. */
function createTrim(id: string, gain: number): EffectChainEntry {
  return { id, stages: [IDENTITY_BIQUAD], outputGainDb: 20 * Math.log10(gain) };
}

const VOCAL_TRIM = createTrim("effect-vocal-trim", 0.5);
const BUS_TRIM = createTrim("effect-bus-trim", 0.5);
const INSERT_TRIM = createTrim("effect-insert-trim", 0.5);
const VOCAL_HIGH_CUT: EffectChainEntry = {
  id: "effect-vocal-high-cut",
  stages: [createBiquadCoefficients({ type: "lowpass", frequency: 1_000, sampleRate: SAMPLE_RATE, q: Math.SQRT1_2 })],
  outputGainDb: 0,
};

function createRenderer(transitionLength = TRANSITION_LENGTH, fadeLength = FADE_LENGTH): EffectChainRenderer {
  return new EffectChainRenderer({ transitionLength, fadeLength });
}

/** Creates a high-cut filter that processes like the renderer, but without any chain handling. */
function createHighCutReference(): StreamingFilterChain {
  const reference = new StreamingFilterChain({ stageCount: 1, transitionLength: 0 });

  reference.setChain(VOCAL_HIGH_CUT.stages, VOCAL_HIGH_CUT.outputGainDb);

  return reference;
}

function createImpulse(): Float32Array {
  const impulse = new Float32Array(BLOCK_LENGTH);

  impulse[0] = 1;

  return impulse;
}

function processBlock(
  renderer: EffectChainRenderer,
  input: readonly Float32Array[],
  outputChannelCount = 1,
): Float32Array[] {
  const output = Array.from({ length: outputChannelCount }, () => new Float32Array(BLOCK_LENGTH));

  renderer.process(input, output);

  return output;
}

/** Processes a constant mono input of 1, so the output samples are the gain of the chain. */
function processGainBlock(renderer: EffectChainRenderer): number[] {
  return Array.from(processBlock(renderer, [new Float32Array(BLOCK_LENGTH).fill(1)])[0]);
}

function processReferenceBlock(reference: StreamingFilterChain, input: Float32Array): Float32Array {
  const output = new Float32Array(BLOCK_LENGTH);

  reference.process([input], [output]);

  return output;
}

function expectSamples(actual: readonly number[], expected: readonly number[]): void {
  expect(actual).toEqual(expected.map(sample => expect.closeTo(sample, 6)));
}

describe("EffectChainRenderer", () => {
  it("passes the input unchanged without effects", () => {
    const left = Float32Array.from([0.5, -0.25, 0.125, 0, -1, 1, 0.75, -0.5]);
    const right = Float32Array.from([-0.5, 0.25, -0.125, 0, 1, -1, -0.75, 0.5]);

    expect(processBlock(createRenderer(), [left, right], 2)).toEqual([left, right]);
  });

  it("silences output channels without an input channel", () => {
    const mono = new Float32Array(BLOCK_LENGTH).fill(0.25);

    expect(processBlock(createRenderer(), [mono], 2)).toEqual([mono, new Float32Array(BLOCK_LENGTH)]);
  });

  it("glides an added effect in from transparent", () => {
    const renderer = createRenderer();

    renderer.setChain([VOCAL_TRIM]);

    expectSamples(processGainBlock(renderer), [0.875, 0.75, 0.625, 0.5, 0.5, 0.5, 0.5, 0.5]);
  });

  it("glides an effect to updated settings", () => {
    const renderer = createRenderer();

    renderer.setChain([VOCAL_TRIM]);
    processGainBlock(renderer);
    renderer.updateEffect(createTrim(VOCAL_TRIM.id, 0.25));

    expectSamples(processGainBlock(renderer), [0.4375, 0.375, 0.3125, 0.25, 0.25, 0.25, 0.25, 0.25]);
  });

  it("ignores updates of effects that are not in the chain", () => {
    const renderer = createRenderer();

    renderer.setChain([VOCAL_TRIM]);
    processGainBlock(renderer);
    renderer.updateEffect(createTrim(BUS_TRIM.id, 0.25));

    expectSamples(processGainBlock(renderer), [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
  });

  it("inserts an effect between others without interrupting the signal", () => {
    const renderer = createRenderer();

    renderer.setChain([VOCAL_TRIM, BUS_TRIM]);
    processGainBlock(renderer);
    renderer.setChain([VOCAL_TRIM, INSERT_TRIM, BUS_TRIM]);

    expectSamples(processGainBlock(renderer), [0.21875, 0.1875, 0.15625, 0.125, 0.125, 0.125, 0.125, 0.125]);
  });

  it("keeps the filter states of effects that stay in the chain", () => {
    const renderer = createRenderer(0);
    const reference = createHighCutReference();

    renderer.setChain([VOCAL_HIGH_CUT]);
    processBlock(renderer, [createImpulse()]);
    processReferenceBlock(reference, createImpulse());
    renderer.setChain([VOCAL_TRIM, VOCAL_HIGH_CUT, BUS_TRIM]);

    const tail = processBlock(renderer, [new Float32Array(BLOCK_LENGTH)])[0];
    const referenceTail = processReferenceBlock(reference, new Float32Array(BLOCK_LENGTH));

    // The trim in front only scales the silent input, the trim behind halves the tail of the high cut.
    expect(tail).toEqual(referenceTail.map(sample => sample / 2));
  });

  it("glides a removed effect out", () => {
    const renderer = createRenderer();

    renderer.setChain([VOCAL_TRIM, BUS_TRIM]);
    processGainBlock(renderer);
    renderer.setChain([BUS_TRIM]);

    expectSamples(processGainBlock(renderer), [0.3125, 0.375, 0.4375, 0.5, 0.5, 0.5, 0.5, 0.5]);
  });

  it("drops a removed effect after it glided out", () => {
    const renderer = createRenderer();

    renderer.setChain([VOCAL_TRIM, BUS_TRIM]);
    processGainBlock(renderer);
    renderer.setChain([BUS_TRIM]);
    processGainBlock(renderer);
    // Would be a reorder with a fade if the removed effect was still in front of the bus trim.
    renderer.setChain([BUS_TRIM, VOCAL_TRIM]);

    expectSamples(processGainBlock(renderer), [0.4375, 0.375, 0.3125, 0.25, 0.25, 0.25, 0.25, 0.25]);
  });

  it("glides an effect back that returns while it glides out", () => {
    const renderer = createRenderer(16);

    renderer.setChain([VOCAL_TRIM]);
    processGainBlock(renderer);
    processGainBlock(renderer);
    renderer.setChain([]);
    // Glides halfway out, from a gain of 0.5 to 0.75.
    processGainBlock(renderer);
    renderer.setChain([VOCAL_TRIM]);

    expectSamples(
      processGainBlock(renderer),
      [0.734375, 0.71875, 0.703125, 0.6875, 0.671875, 0.65625, 0.640625, 0.625],
    );
  });

  it("fades out, switches and fades in when effects change their order", () => {
    const renderer = createRenderer(0);

    renderer.setChain([VOCAL_TRIM, BUS_TRIM]);
    processGainBlock(renderer);
    renderer.setChain([BUS_TRIM, VOCAL_TRIM]);

    expectSamples(processGainBlock(renderer), [0.125, 0, 0, 0, 0, 0, 0, 0]);
    expectSamples(processGainBlock(renderer), [0.125, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25]);
  });

  it("switches to the latest chain when the chain changes during the fade-out", () => {
    const renderer = createRenderer(0, 16);

    renderer.setChain([VOCAL_TRIM, BUS_TRIM]);
    processGainBlock(renderer);
    renderer.setChain([BUS_TRIM, VOCAL_TRIM]);
    // Fades out halfway.
    processGainBlock(renderer);
    renderer.setChain([BUS_TRIM]);

    expectSamples(
      processGainBlock(renderer),
      [0.109375, 0.09375, 0.078125, 0.0625, 0.046875, 0.03125, 0.015625, 0],
    );
    expectSamples(processGainBlock(renderer), [0.03125, 0.0625, 0.09375, 0.125, 0.15625, 0.1875, 0.21875, 0.25]);
  });

  it("applies updates during the fade-out to the chain after the switch", () => {
    const renderer = createRenderer(0);

    renderer.setChain([VOCAL_TRIM, BUS_TRIM]);
    processGainBlock(renderer);
    renderer.setChain([BUS_TRIM, VOCAL_TRIM]);
    renderer.updateEffect(createTrim(VOCAL_TRIM.id, 0.25));
    processGainBlock(renderer);

    expectSamples(processGainBlock(renderer), [0.0625, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125]);
  });

  it("fades out from the current gain when the order changes during the fade-in", () => {
    const renderer = createRenderer(0, 16);

    renderer.setChain([VOCAL_TRIM, BUS_TRIM]);
    processGainBlock(renderer);
    renderer.setChain([BUS_TRIM, VOCAL_TRIM]);
    processGainBlock(renderer);
    processGainBlock(renderer);
    // Fades in halfway.
    processGainBlock(renderer);
    renderer.setChain([VOCAL_TRIM, BUS_TRIM]);

    expectSamples(
      processGainBlock(renderer),
      [0.109375, 0.09375, 0.078125, 0.0625, 0.046875, 0.03125, 0.015625, 0],
    );
  });

  it("lets filter tails ring out while no source plays", () => {
    const renderer = createRenderer(0);
    const reference = createHighCutReference();

    renderer.setChain([VOCAL_HIGH_CUT]);
    processBlock(renderer, [createImpulse()]);
    processReferenceBlock(reference, createImpulse());

    expect(processBlock(renderer, [])).toEqual([processReferenceBlock(reference, new Float32Array(BLOCK_LENGTH))]);
  });

  it("outputs exact silence once a tail decayed below the quiet level", () => {
    const blockCount = 64;
    const renderer = createRenderer(0);
    const reference = createHighCutReference();

    renderer.setChain([VOCAL_HIGH_CUT]);
    processBlock(renderer, [createImpulse()]);
    processReferenceBlock(reference, createImpulse());

    const blocks = Array.from({ length: blockCount }, () => processBlock(renderer, [])[0]);
    const referenceBlocks = Array.from({ length: blockCount }, () =>
      processReferenceBlock(reference, new Float32Array(BLOCK_LENGTH)),
    );
    const silenceStart = blocks.findIndex(block => block.every(sample => sample === 0));

    expect(silenceStart).toBeGreaterThan(0);
    expect(blocks.slice(0, silenceStart)).toEqual(referenceBlocks.slice(0, silenceStart));
    expect(referenceBlocks[silenceStart - 1].every(sample => Math.abs(sample) < QUIET_LEVEL)).toBe(true);
    expect(referenceBlocks[silenceStart].some(sample => sample !== 0)).toBe(true);
    expect(blocks.slice(silenceStart)).toEqual(
      Array.from({ length: blockCount - silenceStart }, () => new Float32Array(BLOCK_LENGTH)),
    );
  });

  it("rejects invalid lengths", () => {
    expect(() => createRenderer(-1)).toThrow(
      new RangeError("Transition length must be a non-negative integer, but was -1."),
    );
    expect(() => createRenderer(2.5)).toThrow(
      new RangeError("Transition length must be a non-negative integer, but was 2.5."),
    );
    expect(() => createRenderer(TRANSITION_LENGTH, 0)).toThrow(
      new RangeError("Fade length must be a positive integer, but was 0."),
    );
  });
});
