import { describe, expect, it } from "vitest";
import { addAudioTracks, EMPTY_PROJECT, getProjectDuration, removeTrack, resolveTrackSelection } from "./project";
import type { AudioAsset, Project } from "./project-types";

const DRUMS_ASSET: AudioAsset = { id: "asset-drums", name: "Drums.wav", duration: 184.32 };
const VOCALS_ASSET: AudioAsset = { id: "asset-vocals", name: "Lead Vocals.flac", duration: 176.5 };
const BASS_ASSET: AudioAsset = { id: "asset-bass", name: "Bass.mp3", duration: 180 };
const KEYS_ASSET: AudioAsset = { id: "asset-keys", name: "Keys.ogg", duration: 95.25 };

function createSequentialIds(): () => string {
  let count = 0;

  return () => `id-${++count}`;
}

/**
 * Drums on the first track, drums and vocals on the second track, bass on the third track. The mix track is muted and
 * the bass is soloed.
 */
const ARRANGED_PROJECT: Project = {
  assets: { [DRUMS_ASSET.id]: DRUMS_ASSET, [VOCALS_ASSET.id]: VOCALS_ASSET, [BASS_ASSET.id]: BASS_ASSET },
  tracks: [
    {
      id: "track-drums",
      name: "Drums",
      clips: [{ id: "clip-drums", assetId: DRUMS_ASSET.id, start: 0, offset: 0, duration: 184.32 }],
      effects: [],
      volume: 1,
      pan: 0,
      muted: false,
      soloed: false,
    },
    {
      id: "track-mix",
      name: "Mix",
      clips: [
        { id: "clip-mix-drums", assetId: DRUMS_ASSET.id, start: 0, offset: 10, duration: 20 },
        { id: "clip-mix-vocals", assetId: VOCALS_ASSET.id, start: 30, offset: 0, duration: 176.5 },
      ],
      effects: [],
      volume: 0.5,
      pan: -0.25,
      muted: true,
      soloed: false,
    },
    {
      id: "track-bass",
      name: "Bass",
      clips: [{ id: "clip-bass", assetId: BASS_ASSET.id, start: 12, offset: 2, duration: 150 }],
      effects: [],
      volume: 1.4,
      pan: 0.1,
      muted: false,
      soloed: true,
    },
  ],
  master: { volume: 0.8 },
};

describe("project", () => {
  describe("addAudioTracks", () => {
    it("adds a track with a clip over the whole asset, an empty effect chain and a neutral fader for every asset", () => {
      const project = addAudioTracks(EMPTY_PROJECT, [DRUMS_ASSET, VOCALS_ASSET], 0, createSequentialIds());

      expect(project).toEqual({
        assets: { [DRUMS_ASSET.id]: DRUMS_ASSET, [VOCALS_ASSET.id]: VOCALS_ASSET },
        tracks: [
          {
            id: "id-1",
            name: "Drums",
            clips: [{ id: "id-2", assetId: DRUMS_ASSET.id, start: 0, offset: 0, duration: 184.32 }],
            effects: [],
            volume: 1,
            pan: 0,
            muted: false,
            soloed: false,
          },
          {
            id: "id-3",
            name: "Lead Vocals",
            clips: [{ id: "id-4", assetId: VOCALS_ASSET.id, start: 0, offset: 0, duration: 176.5 }],
            effects: [],
            volume: 1,
            pan: 0,
            muted: false,
            soloed: false,
          },
        ],
        master: { volume: 1 },
      });
    });

    it("keeps the existing tracks and the master and places the new clips at the start position", () => {
      const project = addAudioTracks(ARRANGED_PROJECT, [KEYS_ASSET], 12.5, createSequentialIds());

      expect(project).toEqual({
        assets: { ...ARRANGED_PROJECT.assets, [KEYS_ASSET.id]: KEYS_ASSET },
        tracks: [
          ...ARRANGED_PROJECT.tracks,
          {
            id: "id-1",
            name: "Keys",
            clips: [{ id: "id-2", assetId: KEYS_ASSET.id, start: 12.5, offset: 0, duration: 95.25 }],
            effects: [],
            volume: 1,
            pan: 0,
            muted: false,
            soloed: false,
          },
        ],
        master: { volume: 0.8 },
      });
      expect(project.tracks[0]).toBe(ARRANGED_PROJECT.tracks[0]);
    });

    it.each([
      ["Take 1", "Take 1"],
      ["mix.final.wav", "mix.final"],
      [".hidden", ".hidden"],
    ])("names the track of file %s %s", (fileName, trackName) => {
      const project = addAudioTracks(EMPTY_PROJECT, [{ ...DRUMS_ASSET, name: fileName }], 0, createSequentialIds());

      expect(project.tracks.map(track => track.name)).toEqual([trackName]);
    });

    it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])("rejects the start position %s", start => {
      expect(() => addAudioTracks(EMPTY_PROJECT, [DRUMS_ASSET], start)).toThrow(
        new RangeError(`Clip start must be a non-negative number of seconds, but was ${start}.`),
      );
    });
  });

  describe("removeTrack", () => {
    it("removes the track and the assets that no other track uses and keeps the master", () => {
      const project = removeTrack(ARRANGED_PROJECT, "track-mix");

      expect(project).toEqual({
        assets: { [DRUMS_ASSET.id]: DRUMS_ASSET, [BASS_ASSET.id]: BASS_ASSET },
        tracks: [ARRANGED_PROJECT.tracks[0], ARRANGED_PROJECT.tracks[2]],
        master: { volume: 0.8 },
      });
    });

    it("returns the same project for an unknown track", () => {
      expect(removeTrack(ARRANGED_PROJECT, "track-unknown")).toBe(ARRANGED_PROJECT);
    });
  });

  describe("getProjectDuration", () => {
    it("returns the end of the last clip of all tracks", () => {
      expect(getProjectDuration(ARRANGED_PROJECT)).toBe(206.5);
    });

    it("returns 0 for a project without clips", () => {
      const project: Project = {
        ...EMPTY_PROJECT,
        tracks: [{ ...ARRANGED_PROJECT.tracks[0], id: "track-empty", name: "Empty", clips: [] }],
      };

      expect(getProjectDuration(project)).toBe(0);
    });
  });

  describe("resolveTrackSelection", () => {
    it.each([
      ["track-bass", "track-bass"],
      ["track-removed", "track-drums"],
      [null, "track-drums"],
    ])("resolves the selection %s to %s", (selectedTrackId, trackId) => {
      expect(resolveTrackSelection(ARRANGED_PROJECT, selectedTrackId)).toBe(trackId);
    });

    it("returns null for a project without tracks", () => {
      expect(resolveTrackSelection(EMPTY_PROJECT, "track-removed")).toBeNull();
    });
  });
});
