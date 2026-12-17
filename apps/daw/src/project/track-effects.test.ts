import { describe, expect, it } from "vitest";
import { DEFAULT_EIGHT_BAND_EQ_BANDS } from "@sonic-kit/audio-core";
import type { EightBandEqEffect, FilterEffect, Project, ThreeBandEqEffect } from "./project-types";
import { addTrackEffect, moveTrackEffect, removeTrackEffect, replaceTrackEffect } from "./track-effects";

const VOCAL_LOW_CUT: FilterEffect = {
  id: "effect-vocal-low-cut",
  type: "filter",
  enabled: true,
  filterType: "highpass",
  frequency: 80,
  q: Math.SQRT1_2,
  gainDb: 0,
};
const VOCAL_TONE: ThreeBandEqEffect = {
  id: "effect-vocal-tone",
  type: "three-band-eq",
  enabled: true,
  lowGainDb: -2,
  midGainDb: 1.5,
  highGainDb: 3,
  lowFrequency: 200,
  midFrequency: 2_500,
  highFrequency: 8_000,
  midQ: 0.8,
  outputGainDb: -1,
};
const VOCAL_SIBILANCE_NOTCH: FilterEffect = {
  id: "effect-vocal-sibilance-notch",
  type: "filter",
  enabled: false,
  filterType: "notch",
  frequency: 6_500,
  q: 4,
  gainDb: 0,
};
const VOCAL_HIGH_CUT: FilterEffect = {
  id: "effect-vocal-high-cut",
  type: "filter",
  enabled: true,
  filterType: "lowpass",
  frequency: 16_000,
  q: Math.SQRT1_2,
  gainDb: 0,
};
const BASS_EQ: EightBandEqEffect = {
  id: "effect-bass-eq",
  type: "eight-band-eq",
  enabled: true,
  bands: DEFAULT_EIGHT_BAND_EQ_BANDS,
  outputGainDb: 0,
};

/** Vocals with three effects, one of them bypassed, and bass with an eight-band EQ. */
const MIX_PROJECT: Project = {
  assets: {},
  tracks: [
    {
      id: "track-vocals",
      name: "Vocals",
      clips: [],
      effects: [VOCAL_LOW_CUT, VOCAL_TONE, VOCAL_SIBILANCE_NOTCH],
      volume: 1,
      pan: 0,
      muted: false,
      soloed: false,
    },
    { id: "track-bass", name: "Bass", clips: [], effects: [BASS_EQ], volume: 0.8, pan: 0, muted: false, soloed: false },
  ],
  master: { volume: 1 },
};
const [VOCALS_TRACK, BASS_TRACK] = MIX_PROJECT.tracks;

describe("track-effects", () => {
  describe("addTrackEffect", () => {
    it("appends the effect to the chain and keeps the other tracks", () => {
      const project = addTrackEffect(MIX_PROJECT, "track-vocals", VOCAL_HIGH_CUT);

      expect(project).toEqual({
        ...MIX_PROJECT,
        tracks: [
          { ...VOCALS_TRACK, effects: [VOCAL_LOW_CUT, VOCAL_TONE, VOCAL_SIBILANCE_NOTCH, VOCAL_HIGH_CUT] },
          BASS_TRACK,
        ],
      });
      expect(project.tracks[1]).toBe(BASS_TRACK);
    });

    it("inserts the effect at the given position", () => {
      const project = addTrackEffect(MIX_PROJECT, "track-vocals", VOCAL_HIGH_CUT, 1);

      expect(project.tracks[0].effects).toEqual([VOCAL_LOW_CUT, VOCAL_HIGH_CUT, VOCAL_TONE, VOCAL_SIBILANCE_NOTCH]);
    });

    it.each([-1, 4, 1.5, Number.NaN])("rejects the position %s", index => {
      expect(() => addTrackEffect(MIX_PROJECT, "track-vocals", VOCAL_HIGH_CUT, index)).toThrow(
        new RangeError(`Effect position must be an integer between 0 and 3, but was ${index}.`),
      );
    });

    it("rejects an effect whose identifier is already in the chain", () => {
      expect(() => addTrackEffect(MIX_PROJECT, "track-vocals", { ...VOCAL_TONE, midGainDb: 6 })).toThrow(
        new Error("Track track-vocals already has an effect with the identifier effect-vocal-tone."),
      );
    });

    it("returns the same project for an unknown track", () => {
      expect(addTrackEffect(MIX_PROJECT, "track-unknown", VOCAL_HIGH_CUT)).toBe(MIX_PROJECT);
    });
  });

  describe("removeTrackEffect", () => {
    it("removes the effect and keeps the other tracks", () => {
      const project = removeTrackEffect(MIX_PROJECT, "track-vocals", "effect-vocal-tone");

      expect(project).toEqual({
        ...MIX_PROJECT,
        tracks: [{ ...VOCALS_TRACK, effects: [VOCAL_LOW_CUT, VOCAL_SIBILANCE_NOTCH] }, BASS_TRACK],
      });
      expect(project.tracks[1]).toBe(BASS_TRACK);
    });

    it.each([
      ["track-vocals", "effect-unknown"],
      ["track-unknown", "effect-vocal-tone"],
      ["track-bass", "effect-vocal-tone"],
    ])("returns the same project for track %s and effect %s", (trackId, effectId) => {
      expect(removeTrackEffect(MIX_PROJECT, trackId, effectId)).toBe(MIX_PROJECT);
    });
  });

  describe("moveTrackEffect", () => {
    it.each([
      ["effect-vocal-low-cut", 2, [VOCAL_TONE, VOCAL_SIBILANCE_NOTCH, VOCAL_LOW_CUT]],
      ["effect-vocal-sibilance-notch", 0, [VOCAL_SIBILANCE_NOTCH, VOCAL_LOW_CUT, VOCAL_TONE]],
      ["effect-vocal-tone", 2, [VOCAL_LOW_CUT, VOCAL_SIBILANCE_NOTCH, VOCAL_TONE]],
    ])("moves %s to position %s", (effectId, index, effects) => {
      const project = moveTrackEffect(MIX_PROJECT, "track-vocals", effectId, index);

      expect(project).toEqual({ ...MIX_PROJECT, tracks: [{ ...VOCALS_TRACK, effects }, BASS_TRACK] });
      expect(project.tracks[1]).toBe(BASS_TRACK);
    });

    it.each([
      ["track-vocals", "effect-vocal-tone", 1],
      ["track-vocals", "effect-unknown", 0],
      ["track-unknown", "effect-vocal-tone", 0],
    ])("returns the same project for track %s, effect %s and position %s", (trackId, effectId, index) => {
      expect(moveTrackEffect(MIX_PROJECT, trackId, effectId, index)).toBe(MIX_PROJECT);
    });

    it.each([-1, 3, 0.5])("rejects the position %s", index => {
      expect(() => moveTrackEffect(MIX_PROJECT, "track-vocals", "effect-vocal-tone", index)).toThrow(
        new RangeError(`Effect position must be an integer between 0 and 2, but was ${index}.`),
      );
    });
  });

  describe("replaceTrackEffect", () => {
    it("replaces the effect with the same identifier and keeps the other effects", () => {
      const brighterTone: ThreeBandEqEffect = { ...VOCAL_TONE, highGainDb: 5.5 };

      const project = replaceTrackEffect(MIX_PROJECT, "track-vocals", brighterTone);

      expect(project).toEqual({
        ...MIX_PROJECT,
        tracks: [{ ...VOCALS_TRACK, effects: [VOCAL_LOW_CUT, brighterTone, VOCAL_SIBILANCE_NOTCH] }, BASS_TRACK],
      });
      expect(project.tracks[0].effects[0]).toBe(VOCAL_LOW_CUT);
      expect(project.tracks[0].effects[2]).toBe(VOCAL_SIBILANCE_NOTCH);
      expect(project.tracks[1]).toBe(BASS_TRACK);
    });

    it.each([
      ["the unchanged effect", "track-vocals", VOCAL_TONE],
      ["an effect that is not in the chain", "track-vocals", VOCAL_HIGH_CUT],
      ["an unknown track", "track-unknown", { ...VOCAL_TONE, highGainDb: 5.5 }],
    ])("returns the same project for %s", (_, trackId, effect) => {
      expect(replaceTrackEffect(MIX_PROJECT, trackId, effect)).toBe(MIX_PROJECT);
    });
  });
});
