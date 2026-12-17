import { createRandomId } from "./create-random-id";
import type { AudioAsset, Project, Track, TrackId } from "./project-types";
import { DEFAULT_VOLUME } from "./track-mixer";

export const EMPTY_PROJECT: Project = { assets: {}, tracks: [], master: { volume: DEFAULT_VOLUME } };

/**
 * Adds one track per asset. Every track gets a single clip that plays the whole asset from the given position, an
 * empty effect chain and a centered fader at 0 dB.
 *
 * @param project Project to extend.
 * @param assets Assets in the order of the new tracks.
 * @param start Timeline position of the clips in seconds.
 * @param createId Creates the track and clip identifiers.
 * @returns New project with the assets and tracks added.
 * @throws RangeError If the start is negative or not finite.
 */
export function addAudioTracks(
  project: Project,
  assets: readonly AudioAsset[],
  start: number,
  createId: () => string = createRandomId,
): Project {
  if (!Number.isFinite(start) || start < 0) {
    throw new RangeError(`Clip start must be a non-negative number of seconds, but was ${start}.`);
  }

  const tracks = assets.map(
    (asset): Track => ({
      id: createId(),
      name: removeFileExtension(asset.name),
      clips: [{ id: createId(), assetId: asset.id, start, offset: 0, duration: asset.duration }],
      effects: [],
      volume: DEFAULT_VOLUME,
      pan: 0,
      muted: false,
      soloed: false,
    }),
  );

  return {
    ...project,
    assets: { ...project.assets, ...Object.fromEntries(assets.map(asset => [asset.id, asset])) },
    tracks: [...project.tracks, ...tracks],
  };
}

/**
 * Removes a track together with the assets that no other track uses.
 *
 * @returns New project without the track, or the given project if it has no track with the identifier.
 */
export function removeTrack(project: Project, trackId: TrackId): Project {
  const tracks = project.tracks.filter(track => track.id !== trackId);

  if (tracks.length === project.tracks.length) {
    return project;
  }

  const usedAssetIds = new Set(tracks.flatMap(track => track.clips.map(clip => clip.assetId)));
  const assets = Object.fromEntries(Object.entries(project.assets).filter(([assetId]) => usedAssetIds.has(assetId)));

  return { ...project, assets, tracks };
}

/** End of the last clip in seconds, `0` for a project without clips. */
export function getProjectDuration(project: Project): number {
  let duration = 0;

  for (const track of project.tracks) {
    for (const clip of track.clips) {
      duration = Math.max(duration, clip.start + clip.duration);
    }
  }

  return duration;
}

/**
 * Returns the track that a selection refers to. The first track takes over if nothing is selected or the selected track
 * was removed, so a project with tracks always has a selected track.
 *
 * @returns Identifier of the selected track, or `null` if the project has no tracks.
 */
export function resolveTrackSelection(project: Project, trackId: TrackId | null): TrackId | null {
  return project.tracks.find(track => track.id === trackId)?.id ?? project.tracks[0]?.id ?? null;
}

function removeFileExtension(fileName: string): string {
  const extensionStart = fileName.lastIndexOf(".");

  return extensionStart > 0 ? fileName.slice(0, extensionStart) : fileName;
}
