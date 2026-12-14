import { describe, expect, it } from "vitest";
import { createAudioData } from "./audio-data";
import { computeWaveformPeaks, readWaveformColumns } from "./waveform-peaks";

const DEFAULT_SAMPLE_RATE = 48_000;
const RAMP_LENGTH = 64;
const RAMP_FRAMES_PER_PEAK = 4;

/** Mono ramp whose sample `i` is `i / 64`, so the lowest and highest sample of a range are its first and last frame. */
function createRampPeaks() {
  const ramp = Float32Array.from({ length: RAMP_LENGTH }, (_, frame) => frame / RAMP_LENGTH);
  const audio = createAudioData({ sampleRate: DEFAULT_SAMPLE_RATE, channelData: [ramp] });

  return computeWaveformPeaks(audio, { framesPerPeak: RAMP_FRAMES_PER_PEAK });
}

function rampValues(...frames: number[]): Float32Array {
  return Float32Array.from(frames, frame => frame / RAMP_LENGTH);
}

describe("waveform peaks", () => {
  describe("computeWaveformPeaks", () => {
    it("summarizes the lowest and highest sample of all channels per peak on every level", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [
          new Float32Array([0.125, 0.5, -0.25, 0.375, 0, 0.25, 0.75, -0.5, 0.125, -0.25]),
          new Float32Array([-0.75, 0.25, 0, 0, 0.5, -0.125, 0, 0, 0.375, 0]),
        ],
      });

      const peaks = computeWaveformPeaks(audio, { framesPerPeak: 4 });

      expect(peaks).toEqual({
        sampleRate: DEFAULT_SAMPLE_RATE,
        length: 10,
        levels: [
          { framesPerPeak: 4, min: Float32Array.of(-0.75, -0.5, -0.25), max: Float32Array.of(0.5, 0.75, 0.375) },
          { framesPerPeak: 8, min: Float32Array.of(-0.75, -0.25), max: Float32Array.of(0.75, 0.375) },
          { framesPerPeak: 16, min: Float32Array.of(-0.75), max: Float32Array.of(0.75) },
        ],
      });
    });

    it("uses 32 frames per peak on the most detailed level by default", () => {
      const audio = createAudioData({ sampleRate: DEFAULT_SAMPLE_RATE, channelData: [new Float32Array(100)] });

      const peaks = computeWaveformPeaks(audio);

      expect(peaks.levels.map(level => [level.framesPerPeak, level.min.length, level.max.length])).toEqual([
        [32, 4, 4],
        [64, 2, 2],
        [128, 1, 1],
      ]);
    });

    it("creates a single level without peaks for empty audio", () => {
      const audio = createAudioData({ sampleRate: DEFAULT_SAMPLE_RATE, channelData: [new Float32Array(0)] });

      const peaks = computeWaveformPeaks(audio);

      expect(peaks).toEqual({
        sampleRate: DEFAULT_SAMPLE_RATE,
        length: 0,
        levels: [{ framesPerPeak: 32, min: new Float32Array(0), max: new Float32Array(0) }],
      });
    });

    it.each([0, -4, 1.5, Number.NaN])("rejects %s frames per peak", framesPerPeak => {
      const audio = createAudioData({ sampleRate: DEFAULT_SAMPLE_RATE, channelData: [new Float32Array(8)] });

      expect(() => computeWaveformPeaks(audio, { framesPerPeak })).toThrow(
        new RangeError(`Frames per peak must be a positive integer, but was ${framesPerPeak}.`),
      );
    });
  });

  describe("readWaveformColumns", () => {
    it("reads every column from the level whose peaks match the column width", () => {
      const columns = readWaveformColumns(createRampPeaks(), 0, 16, 4);

      expect(columns).toEqual({ min: rampValues(0, 16, 32, 48), max: rampValues(15, 31, 47, 63) });
    });

    it("rounds the column borders outward to whole peaks of the selected level", () => {
      const columns = readWaveformColumns(createRampPeaks(), 0, 12, 3);

      expect(columns).toEqual({ min: rampValues(0, 8, 24), max: rampValues(15, 23, 39) });
    });

    it("reads the enclosing peak when columns are narrower than the most detailed peaks", () => {
      const columns = readWaveformColumns(createRampPeaks(), 0, 2, 3);

      expect(columns).toEqual({ min: rampValues(0, 0, 4), max: rampValues(3, 3, 7) });
    });

    it("returns NaN for columns before and after the audio", () => {
      const columns = readWaveformColumns(createRampPeaks(), -16, 16, 6);

      expect(columns).toEqual({
        min: Float32Array.of(Number.NaN, ...rampValues(0, 16, 32, 48), Number.NaN),
        max: Float32Array.of(Number.NaN, ...rampValues(15, 31, 47, 63), Number.NaN),
      });
    });

    it.each([
      [Number.NaN, 16, 4, "Start frame must be a finite number, but was NaN."],
      [Number.POSITIVE_INFINITY, 16, 4, "Start frame must be a finite number, but was Infinity."],
      [0, 0, 4, "Frames per column must be a positive finite number, but was 0."],
      [0, Number.POSITIVE_INFINITY, 4, "Frames per column must be a positive finite number, but was Infinity."],
      [0, 16, -1, "Column count must be a non-negative integer, but was -1."],
      [0, 16, 2.5, "Column count must be a non-negative integer, but was 2.5."],
    ])(
      "rejects start frame %s, %s frames per column and %s columns",
      (startFrame, framesPerColumn, columnCount, message) => {
        expect(() => readWaveformColumns(createRampPeaks(), startFrame, framesPerColumn, columnCount)).toThrow(
          new RangeError(message),
        );
      },
    );
  });
});
