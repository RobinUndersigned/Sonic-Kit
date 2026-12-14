import { describe, expect, it } from "vitest";
import { addAudioTracks, EMPTY_PROJECT, getProjectDuration, removeTrack, resolveTrackSelection } from "./project";
import type { AudioAsset, Project } from "./project-types";

const DRUMS_ASSET: AudioAsset = { id: "asset-drums", name: "Drums.wav", duration: 184.32 };
const VOCALS_ASSET: AudioAsset = { id: "asset-vocals", name: "Lead Vocals.flac", duration: 176.5 };
const BASS_ASSET: AudioAsset = { id: "asset-bass", name: "Bass.mp3", duration: 180 };

function createSequentialIds(): () => string {
  let count = 0;

  return () => `id-${++count}`;
}

/** Drums on the first track, drums and vocals on the second track, bass on the third track. */
const ARRANGED_PROJECT: Project = {
  assets: { [DRUMS_ASSET.id]: DRUMS_ASSET, [VOCALS_ASSET.id]: VOCALS_ASSET, [BASS_ASSET.id]: BASS_ASSET },
  tracks: [
    {
      id: "track-drums",
      name: "Drums",
      clips: [{ id: "clip-drums", assetId: DRUMS_ASSET.id, start: 0, offset: 0, duration: 184.32 }],
      effects: [],
    },
    {
      id: "track-mix",
      name: "Mix",
      clips: [
        { id: "clip-mix-drums", assetId: DRUMS_ASSET.id, start: 0, offset: 10, duration: 20 },
        { id: "clip-mix-vocals", assetId: VOCALS_ASSET.id, start: 30, offset: 0, duration: 176.5 },
      ],
      effects: [],
    },
    {
      id: "track-bass",
      name: "Bass",
      clips: [{ id: "clip-bass", assetId: BASS_ASSET.id, start: 12, offset: 2, duration: 150 }],
      effects: [],
    },
  ],
};

describe("project", () => {
  describe("addAudioTracks", () => {
    it("adds a track with a clip over the whole asset and an empty effect chain for every asset", () => {
      const project = addAudioTracks(EMPTY_PROJECT, [DRUMS_ASSET, VOCALS_ASSET], 0, createSequentialIds());

      expect(project).toEqual({
        assets: { [DRUMS_ASSET.id]: DRUMS_ASSET, [VOCALS_ASSET.id]: VOCALS_ASSET },
        tracks: [
          {
            id: "id-1",
            name: "Drums",
            clips: [{ id: "id-2", assetId: DRUMS_ASSET.id, start: 0, offset: 0, duration: 184.32 }],
            effects: [],
          },
          {
            id: "id-3",
            name: "Lead Vocals",
            clips: [{ id: "id-4", assetId: VOCALS_ASSET.id, start: 0, offset: 0, duration: 176.5 }],
            effects: [],
          },
        ],
      });
    });

    it("keeps the existing tracks and places the new clips at the start position", () => {
      const existingProject = addAudioTracks(EMPTY_PROJECT, [DRUMS_ASSET], 0, () => "existing");

      const project = addAudioTracks(existingProject, [BASS_ASSET], 12.5, createSequentialIds());

      expect(project).toEqual({
        assets: { [DRUMS_ASSET.id]: DRUMS_ASSET, [BASS_ASSET.id]: BASS_ASSET },
        tracks: [
          existingProject.tracks[0],
          {
            id: "id-1",
            name: "Bass",
            clips: [{ id: "id-2", assetId: BASS_ASSET.id, start: 12.5, offset: 0, duration: 180 }],
            effects: [],
          },
        ],
      });
      expect(project.tracks[0]).toBe(existingProject.tracks[0]);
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
    it("removes the track and the assets that no other track uses", () => {
      const project = removeTrack(ARRANGED_PROJECT, "track-mix");

      expect(project).toEqual({
        assets: { [DRUMS_ASSET.id]: DRUMS_ASSET, [BASS_ASSET.id]: BASS_ASSET },
        tracks: [ARRANGED_PROJECT.tracks[0], ARRANGED_PROJECT.tracks[2]],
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
      const project: Project = { assets: {}, tracks: [{ id: "track-empty", name: "Empty", clips: [], effects: [] }] };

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
