import { describe, expect, it } from "vitest";
import type { Project, Track } from "./project-types";
import {
  getAudibleTrackIds,
  setMasterVolume,
  setTrackMuted,
  setTrackPan,
  setTrackSoloed,
  setTrackVolume,
} from "./track-mixer";

const DRUMS_TRACK: Track = {
  id: "track-drums",
  name: "Drums",
  clips: [],
  effects: [],
  volume: 1,
  pan: 0,
  muted: false,
  soloed: false,
};
const GUITAR_TRACK: Track = {
  id: "track-guitar",
  name: "Guitar",
  clips: [],
  effects: [],
  volume: 0.7,
  pan: -0.4,
  muted: false,
  soloed: false,
};
const PIANO_TRACK: Track = {
  id: "track-piano",
  name: "Piano",
  clips: [],
  effects: [],
  volume: 0.5,
  pan: 0.35,
  muted: false,
  soloed: false,
};

/** A band mix with the drums centered at 0 dB, the guitar on the left and the piano on the right. */
const BAND_PROJECT: Project = {
  assets: {},
  tracks: [DRUMS_TRACK, GUITAR_TRACK, PIANO_TRACK],
  master: { volume: 0.9 },
};

function createBandProject(settings: Record<string, Partial<Track>>): Project {
  return {
    ...BAND_PROJECT,
    tracks: BAND_PROJECT.tracks.map(track => ({ ...track, ...settings[track.id] })),
  };
}

describe("track-mixer", () => {
  describe("setTrackVolume", () => {
    it.each([0, 0.25, 2])("sets the volume %s and keeps the other tracks", volume => {
      const project = setTrackVolume(BAND_PROJECT, "track-guitar", volume);

      expect(project).toEqual({ ...BAND_PROJECT, tracks: [DRUMS_TRACK, { ...GUITAR_TRACK, volume }, PIANO_TRACK] });
      expect(project.tracks[0]).toBe(DRUMS_TRACK);
      expect(project.tracks[2]).toBe(PIANO_TRACK);
    });

    it.each([-0.1, 2.5, Number.NaN, Number.POSITIVE_INFINITY])("rejects the volume %s", volume => {
      expect(() => setTrackVolume(BAND_PROJECT, "track-guitar", volume)).toThrow(
        new RangeError(`Volume must be a gain between 0 and 2, but was ${volume}.`),
      );
    });

    it.each([
      ["track-unknown", 0.5],
      ["track-guitar", 0.7],
    ])("returns the same project for track %s and volume %s", (trackId, volume) => {
      expect(setTrackVolume(BAND_PROJECT, trackId, volume)).toBe(BAND_PROJECT);
    });
  });

  describe("setTrackPan", () => {
    it.each([-1, 0, 0.6, 1])("sets the position %s and keeps the other tracks", pan => {
      const project = setTrackPan(BAND_PROJECT, "track-piano", pan);

      expect(project).toEqual({ ...BAND_PROJECT, tracks: [DRUMS_TRACK, GUITAR_TRACK, { ...PIANO_TRACK, pan }] });
      expect(project.tracks[0]).toBe(DRUMS_TRACK);
      expect(project.tracks[1]).toBe(GUITAR_TRACK);
    });

    it.each([-1.5, 1.2, Number.NaN, Number.NEGATIVE_INFINITY])("rejects the position %s", pan => {
      expect(() => setTrackPan(BAND_PROJECT, "track-piano", pan)).toThrow(
        new RangeError(`Pan must be a number between -1 and 1, but was ${pan}.`),
      );
    });

    it.each([
      ["track-unknown", 0.5],
      ["track-piano", 0.35],
    ])("returns the same project for track %s and position %s", (trackId, pan) => {
      expect(setTrackPan(BAND_PROJECT, trackId, pan)).toBe(BAND_PROJECT);
    });
  });

  describe("setTrackMuted", () => {
    it("mutes the track and keeps the other tracks", () => {
      const project = setTrackMuted(BAND_PROJECT, "track-drums", true);

      expect(project).toEqual(createBandProject({ "track-drums": { muted: true } }));
      expect(project.tracks[1]).toBe(GUITAR_TRACK);
    });

    it("unmutes the track", () => {
      const mutedProject = createBandProject({ "track-drums": { muted: true } });

      expect(setTrackMuted(mutedProject, "track-drums", false)).toEqual(BAND_PROJECT);
    });

    it.each([
      ["track-unknown", true],
      ["track-drums", false],
    ])("returns the same project for track %s and mute state %s", (trackId, muted) => {
      expect(setTrackMuted(BAND_PROJECT, trackId, muted)).toBe(BAND_PROJECT);
    });
  });

  describe("setTrackSoloed", () => {
    it("solos the track and keeps the other tracks", () => {
      const project = setTrackSoloed(BAND_PROJECT, "track-piano", true);

      expect(project).toEqual(createBandProject({ "track-piano": { soloed: true } }));
      expect(project.tracks[0]).toBe(DRUMS_TRACK);
    });

    it.each([
      ["track-unknown", true],
      ["track-piano", false],
    ])("returns the same project for track %s and solo state %s", (trackId, soloed) => {
      expect(setTrackSoloed(BAND_PROJECT, trackId, soloed)).toBe(BAND_PROJECT);
    });
  });

  describe("setMasterVolume", () => {
    it("sets the master volume and keeps the tracks", () => {
      const project = setMasterVolume(BAND_PROJECT, 1.25);

      expect(project).toEqual({ ...BAND_PROJECT, master: { volume: 1.25 } });
      expect(project.tracks).toBe(BAND_PROJECT.tracks);
    });

    it("returns the same project for the current master volume", () => {
      expect(setMasterVolume(BAND_PROJECT, 0.9)).toBe(BAND_PROJECT);
    });

    it.each([-0.5, 2.01, Number.NaN])("rejects the volume %s", volume => {
      expect(() => setMasterVolume(BAND_PROJECT, volume)).toThrow(
        new RangeError(`Volume must be a gain between 0 and 2, but was ${volume}.`),
      );
    });
  });

  describe("getAudibleTrackIds", () => {
    it.each<[string, Record<string, Partial<Track>>, string[]]>([
      ["all tracks without mute and solo", {}, ["track-drums", "track-guitar", "track-piano"]],
      ["all tracks except the muted ones", { "track-guitar": { muted: true } }, ["track-drums", "track-piano"]],
      [
        "only the soloed tracks",
        { "track-drums": { soloed: true }, "track-piano": { soloed: true } },
        ["track-drums", "track-piano"],
      ],
      [
        "only the soloed tracks that are not muted",
        { "track-drums": { soloed: true, muted: true }, "track-guitar": { soloed: true } },
        ["track-guitar"],
      ],
      [
        "no track when the only soloed track is muted",
        { "track-piano": { soloed: true, muted: true } },
        [],
      ],
    ])("returns %s", (_description, settings, expectedTrackIds) => {
      expect(getAudibleTrackIds(createBandProject(settings))).toEqual(new Set(expectedTrackIds));
    });

    it("returns no track for a project without tracks", () => {
      expect(getAudibleTrackIds({ ...BAND_PROJECT, tracks: [] })).toEqual(new Set());
    });
  });
});
