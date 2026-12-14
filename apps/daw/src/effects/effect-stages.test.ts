import { describe, expect, it } from "vitest";
import {
  createBiquadCoefficients,
  createThreeBandEqCoefficients,
  IDENTITY_BIQUAD,
} from "@sonic-kit/audio-core";
import type { EightBandEqEffect, Effect, EffectType, FilterEffect, ThreeBandEqEffect } from "../project/project-types";
import { getEffectStageCount, getEffectStages } from "./effect-stages";

const SAMPLE_RATE = 48_000;

const PRESENCE_BELL: FilterEffect = {
  id: "effect-presence-bell",
  type: "filter",
  enabled: true,
  filterType: "peaking",
  frequency: 3_000,
  q: 1.4,
  gainDb: 4,
};
const VOCAL_TONE: ThreeBandEqEffect = {
  id: "effect-vocal-tone",
  type: "three-band-eq",
  enabled: true,
  lowGainDb: -2,
  midGainDb: 1.5,
  highGainDb: 3,
  lowFrequency: 180,
  midFrequency: 2_500,
  highFrequency: 8_000,
  midQ: 0.8,
  outputGainDb: -1,
};
/** Low cut, low shelf, two bells and a high shelf. The fourth and sixth bell and the high cut are off. */
const BASS_EQ: EightBandEqEffect = {
  id: "effect-bass-eq",
  type: "eight-band-eq",
  enabled: true,
  bands: [
    { type: "highpass", frequency: 35, gainDb: 0, q: Math.SQRT1_2, enabled: true },
    { type: "lowshelf", frequency: 90, gainDb: 3, q: Math.SQRT1_2, enabled: true },
    { type: "peaking", frequency: 250, gainDb: -4, q: 1.2, enabled: true },
    { type: "peaking", frequency: 700, gainDb: 5, q: 1, enabled: false },
    { type: "peaking", frequency: 1_500, gainDb: 2, q: 1, enabled: true },
    { type: "peaking", frequency: 3_000, gainDb: -6, q: 1, enabled: false },
    { type: "highshelf", frequency: 6_000, gainDb: -3, q: Math.SQRT1_2, enabled: true },
    { type: "lowpass", frequency: 12_000, gainDb: 0, q: Math.SQRT1_2, enabled: false },
  ],
  outputGainDb: -1.5,
};

describe("effect-stages", () => {
  describe("getEffectStageCount", () => {
    it.each<[EffectType, number]>([
      ["filter", 1],
      ["three-band-eq", 3],
      ["eight-band-eq", 8],
    ])("gives the %s %s stages", (type, stageCount) => {
      expect(getEffectStageCount(type)).toBe(stageCount);
    });
  });

  describe("getEffectStages", () => {
    it("creates the stage of the filter type, frequency, Q and gain without output gain", () => {
      expect(getEffectStages(PRESENCE_BELL, SAMPLE_RATE)).toEqual({
        stages: [
          createBiquadCoefficients({ type: "peaking", frequency: 3_000, sampleRate: 48_000, q: 1.4, gainDb: 4 }),
        ],
        outputGainDb: 0,
      });
    });

    it("creates the shelf, peak and shelf stages of the three-band EQ with its output gain", () => {
      expect(getEffectStages(VOCAL_TONE, SAMPLE_RATE)).toEqual({
        stages: createThreeBandEqCoefficients(
          {
            lowGainDb: -2,
            midGainDb: 1.5,
            highGainDb: 3,
            lowFrequency: 180,
            midFrequency: 2_500,
            highFrequency: 8_000,
            midQ: 0.8,
          },
          48_000,
        ),
        outputGainDb: -1,
      });
    });

    it("creates one stage per band of the eight-band EQ and keeps the stages of disabled bands transparent", () => {
      expect(getEffectStages(BASS_EQ, SAMPLE_RATE)).toEqual({
        stages: [
          createBiquadCoefficients({ type: "highpass", frequency: 35, sampleRate: 48_000, q: Math.SQRT1_2, gainDb: 0 }),
          createBiquadCoefficients({ type: "lowshelf", frequency: 90, sampleRate: 48_000, q: Math.SQRT1_2, gainDb: 3 }),
          createBiquadCoefficients({ type: "peaking", frequency: 250, sampleRate: 48_000, q: 1.2, gainDb: -4 }),
          IDENTITY_BIQUAD,
          createBiquadCoefficients({ type: "peaking", frequency: 1_500, sampleRate: 48_000, q: 1, gainDb: 2 }),
          IDENTITY_BIQUAD,
          createBiquadCoefficients({
            type: "highshelf",
            frequency: 6_000,
            sampleRate: 48_000,
            q: Math.SQRT1_2,
            gainDb: -3,
          }),
          IDENTITY_BIQUAD,
        ],
        outputGainDb: -1.5,
      });
    });

    it.each<[string, Effect, number]>([
      ["filter", { ...PRESENCE_BELL, enabled: false }, 1],
      ["three-band EQ", { ...VOCAL_TONE, enabled: false }, 3],
      ["eight-band EQ", { ...BASS_EQ, enabled: false }, 8],
    ])("passes the signal of a bypassed %s unchanged with the same stage count", (_, effect, stageCount) => {
      expect(getEffectStages(effect, SAMPLE_RATE)).toEqual({
        stages: Array.from({ length: stageCount }, () => IDENTITY_BIQUAD),
        outputGainDb: 0,
      });
    });
  });
});
