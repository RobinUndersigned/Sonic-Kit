import { describe, expect, it } from "vitest";
import { createAudioData } from "./audio-data";
import {
  eightBandEqBuffer,
  fadeBuffer, filterBuffer,
  gainBuffer,
  normalizeBuffer,
  reverseBuffer, threeBandEqBuffer,
  trimBuffer,
} from "./buffer-operations";
import { getEightBandEqResponseDb } from "./eight-band-eq";
import { DEFAULT_EIGHT_BAND_EQ_BANDS, EIGHT_BAND_EQ_PRESETS } from "./eight-band-eq-presets";
import { AudioData } from "./types";

const DEFAULT_SAMPLE_RATE = 44_100;

describe("buffer operations", () => {
  it("applies gain in decibels", () => {
    const audio = createAudioData({
      sampleRate: DEFAULT_SAMPLE_RATE,
      channelData: [new Float32Array([0.5, -0.5])],
    });

    const result = gainBuffer(audio, 6);
    const data = result.channelData[0];

    expect(data[0]).toBeCloseTo(0.997, 2);
    expect(data[1]).toBeCloseTo(-0.997, 2);
  });

  it("trims audio by time range", () => {
    const audio = createAudioData({
      sampleRate: 10,
      channelData: [new Float32Array([0, 1, 2, 3, 4, 5])],
    });

    const result = trimBuffer(audio, { start: 0.2, end: 0.5 });

    expect([...result.channelData[0]]).toEqual([2, 3, 4]);
  });

  it("reverses audio", () => {
    const audio = createAudioData({
      sampleRate: DEFAULT_SAMPLE_RATE,
      channelData: [new Float32Array([1, 2, 3])],
    });

    const result = reverseBuffer(audio);

    expect([...result.channelData[0]]).toEqual([3, 2, 1]);
  });

  it("normalizes audio to target peak", () => {
    const audio = createAudioData({
      sampleRate: DEFAULT_SAMPLE_RATE,
      channelData: [new Float32Array([0.25, -0.5])],
    });

    const result = normalizeBuffer(audio, 0);

    expect(result.channelData[0][0]).toBeCloseTo(0.5);
    expect(result.channelData[0][1]).toBeCloseTo(-1);
  });

  it("applies fade in", () => {
    const audio = createAudioData({
      sampleRate: 4,
      channelData: [new Float32Array([1, 1, 1, 1])],
    });

    const result = fadeBuffer(audio, 1, "in");

    expect([...result.channelData[0]]).toEqual([0, 0.25, 0.5, 0.75]);
  });


  describe("filterBuffer", () => {
    it("keeps metadata stable", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [
          new Float32Array([0, 0.25, -0.25, 0.5, -0.5]),
          new Float32Array([0, -0.25, 0.25, -0.5, 0.5]),
        ],
      });

      const result = filterBuffer(audio, {
        sampleRate: 0,
        type: "lowpass",
        frequency: 1_000
      });

      expect(result.sampleRate).toBe(audio.sampleRate);
      expect(result.numberOfChannels).toBe(audio.numberOfChannels);
      expect(result.length).toBe(audio.length);
      expect(result.duration).toBe(audio.duration);
    });

    it("does not mutate the input", () => {
      const original = new Float32Array([0, 1, -1, 0.5]);

      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [original],
      });

      filterBuffer(audio, {
        sampleRate: DEFAULT_SAMPLE_RATE,
        type: "highpass",
        frequency: 500
      });

      expect([...audio.channelData[0]]).toEqual([0, 1, -1, 0.5]);
    });

    it("lowpass smoothes a fast alternating signal", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [
          new Float32Array([1, -1, 1, -1, 1, -1, 1, -1]),
        ],
      });

      const result = filterBuffer(audio, {
        sampleRate: DEFAULT_SAMPLE_RATE,
        type: "lowpass",
        frequency: 400,
        q: 0.707
      });

      const inputPeak = Math.max(...audio.channelData[0].map(Math.abs));
      const outputPeak = Math.max(...result.channelData[0].map(Math.abs));

      expect(outputPeak).toBeLessThan(inputPeak);
    });

    it("highpass removes most of a constant signal after settling", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [new Float32Array(256).fill(1)],
      });

      const result = filterBuffer(audio, {
        sampleRate: DEFAULT_SAMPLE_RATE,
        type: "highpass",
        frequency: 1_000,
        q: 0.707
      });

      const tail = result.channelData[0].slice(128);
      const maxTail = Math.max(...tail.map(Math.abs));

      expect(maxTail).toBeLessThan(0.1);
    });
  });

  describe("threeBandEqBuffer", () => {
    it("keeps metadata stable", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [
          new Float32Array([0, 0.25, -0.25, 0.5, -0.5]),
          new Float32Array([0, -0.25, 0.25, -0.5, 0.5]),
        ],
      });

      const result = threeBandEqBuffer(audio, {
        lowGainDb: 3,
        midGainDb: -2,
        highGainDb: 1,
      });

      expect(result.sampleRate).toBe(audio.sampleRate);
      expect(result.numberOfChannels).toBe(audio.numberOfChannels);
      expect(result.length).toBe(audio.length);
      expect(result.duration).toBe(audio.duration);
    });

    it("does not mutate the input", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [new Float32Array([0.1, 0.2, 0.3])],
      });

      threeBandEqBuffer(audio, {
        lowGainDb: 6,
        midGainDb: -3,
        highGainDb: 2,
        outputGainDb: -2,
      });

      expect([...audio.channelData[0]]).toEqual([
        expect.closeTo(0.1),
        expect.closeTo(0.2),
        expect.closeTo(0.3),
      ]);
    });

    it("outputGainDb attenuates the processed signal", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [new Float32Array([0.25, -0.25, 0.5, -0.5])],
      });

      const unity = threeBandEqBuffer(audio, {
        lowGainDb: 0,
        midGainDb: 0,
        highGainDb: 0,
        outputGainDb: 0,
      });

      const attenuated = threeBandEqBuffer(audio, {
        lowGainDb: 0,
        midGainDb: 0,
        highGainDb: 0,
        outputGainDb: -6,
      });

      const unityPeak = getPeak(unity.channelData[0]);
      const attenuatedPeak = getPeak(attenuated.channelData[0]);

      expect(attenuatedPeak).toBeLessThan(unityPeak);
      expect(attenuatedPeak / unityPeak).toBeCloseTo(
        Math.pow(10, -6 / 20),
        2,
      );
    });

    it("boosting a band changes the signal", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [new Float32Array([0, 0.25, -0.25, 0.5, -0.5, 0])],
      });

      const result = threeBandEqBuffer(audio, {
        lowGainDb: 6,
        midGainDb: 0,
        highGainDb: 0,
      });

      expect([...result.channelData[0]]).not.toEqual([
        ...audio.channelData[0],
      ]);
    });
  });

  describe("eightBandEqBuffer", () => {
    it("keeps metadata stable", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [
          new Float32Array([0, 0.25, -0.25, 0.5, -0.5]),
          new Float32Array([0, -0.25, 0.25, -0.5, 0.5]),
        ],
      });

      const result = eightBandEqBuffer(audio, getPreset("vocal-presence"));

      expect(result.sampleRate).toBe(audio.sampleRate);
      expect(result.numberOfChannels).toBe(audio.numberOfChannels);
      expect(result.length).toBe(audio.length);
      expect(result.duration).toBe(audio.duration);
    });

    it("does not mutate the input", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [new Float32Array([0, 1, -1, 0.5])],
      });

      eightBandEqBuffer(audio, getPreset("telephone"));

      expect([...audio.channelData[0]]).toEqual([0, 1, -1, 0.5]);
    });

    it("passes the signal through with the default bands", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [new Float32Array([0.1, -0.2, 0.3, -0.4])],
      });

      const result = eightBandEqBuffer(audio, { bands: DEFAULT_EIGHT_BAND_EQ_BANDS });

      expect(result.channelData[0]).not.toBe(audio.channelData[0]);
      expect([...result.channelData[0]]).toEqual([...audio.channelData[0]]);
    });

    it("outputGainDb attenuates the processed signal", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [new Float32Array([0.25, -0.25, 0.5, -0.5])],
      });

      const result = eightBandEqBuffer(audio, {
        bands: DEFAULT_EIGHT_BAND_EQ_BANDS,
        outputGainDb: -6,
      });

      expect(getPeak(result.channelData[0]) / getPeak(audio.channelData[0])).toBeCloseTo(
        Math.pow(10, -6 / 20),
        5,
      );
    });

    it.each([100, 1_000, 3_000, 10_000])(
      "changes the level of a %i Hz sine like the frequency response",
      frequency => {
        const options = getPreset("vocal-presence");
        const audio = createSineAudio(frequency, 0.5);

        const result = eightBandEqBuffer(audio, options);

        const measuredDb = 20 * Math.log10(
          getSettledRms(result.channelData[0]) / getSettledRms(audio.channelData[0]),
        );

        expect(measuredDb).toBeCloseTo(
          getEightBandEqResponseDb(options, frequency, DEFAULT_SAMPLE_RATE),
          1,
        );
      },
    );

    it("removes a sine at the notch frequency", () => {
      const audio = createSineAudio(1_000, 0.25);

      const result = eightBandEqBuffer(audio, {
        bands: [{ type: "notch", frequency: 1_000, q: 10 }],
      });

      expect(getSettledRms(result.channelData[0])).toBeLessThan(
        getSettledRms(audio.channelData[0]) * 0.001,
      );
    });

    it("rejects more than eight bands", () => {
      const audio = createAudioData({
        sampleRate: DEFAULT_SAMPLE_RATE,
        channelData: [new Float32Array([0, 1])],
      });

      expect(() =>
        eightBandEqBuffer(audio, {
          bands: [...DEFAULT_EIGHT_BAND_EQ_BANDS, DEFAULT_EIGHT_BAND_EQ_BANDS[0]],
        }),
      ).toThrow(RangeError);
    });
  });

  function getPeak(data: Float32Array): number {
    let peak = 0;

    for (const sample of data) {
      peak = Math.max(peak, Math.abs(sample));
    }

    return peak;
  }

  function getPreset(id: string) {
    const preset = EIGHT_BAND_EQ_PRESETS.find(candidate => candidate.id === id);

    if (!preset) {
      throw new Error(`Preset ${id} is missing.`);
    }

    return preset;
  }

  function createSineAudio(frequency: number, durationSeconds: number): AudioData {
    const samples = new Float32Array(Math.round(durationSeconds * DEFAULT_SAMPLE_RATE));

    for (let i = 0; i < samples.length; i++) {
      samples[i] = 0.5 * Math.sin((2 * Math.PI * frequency * i) / DEFAULT_SAMPLE_RATE);
    }

    return createAudioData({ sampleRate: DEFAULT_SAMPLE_RATE, channelData: [samples] });
  }

  /**
   * Returns the RMS of the second half, after the filter transients have decayed.
   */
  function getSettledRms(data: Float32Array): number {
    const settled = data.subarray(Math.floor(data.length / 2));
    let sum = 0;

    for (const sample of settled) {
      sum += sample * sample;
    }

    return Math.sqrt(sum / settled.length);
  }
});