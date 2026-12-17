import type { Project, Track, TrackId } from "./project-types";

/** Unity gain (0 dB), the volume of new tracks and of the master. */
export const DEFAULT_VOLUME = 1;
/** Highest volume, about +6 dB. */
export const MAX_VOLUME = 2;

type TrackMixerSettings = Pick<Track, "volume" | "pan" | "muted" | "soloed">;

/**
 * Sets the volume of a track.
 *
 * @param volume Linear gain from 0 (silent) to {@link MAX_VOLUME}.
 * @returns New project with the volume, or the given project if it has no track with the identifier or the track
 *   already has the volume.
 * @throws RangeError If the volume is outside of this range.
 */
export function setTrackVolume(project: Project, trackId: TrackId, volume: number): Project {
  validateVolume(volume);

  return updateTrackMixer(project, trackId, "volume", volume);
}

/**
 * Sets the stereo position of a track.
 *
 * @param pan Position from -1 (left) over 0 (center) to 1 (right).
 * @returns New project with the position, or the given project if it has no track with the identifier or the track
 *   already has the position.
 * @throws RangeError If the position is outside of this range.
 */
export function setTrackPan(project: Project, trackId: TrackId, pan: number): Project {
  if (!Number.isFinite(pan) || pan < -1 || pan > 1) {
    throw new RangeError(`Pan must be a number between -1 and 1, but was ${pan}.`);
  }

  return updateTrackMixer(project, trackId, "pan", pan);
}

/** @returns New project with the mute state, or the given project if the track does not exist or is unchanged. */
export function setTrackMuted(project: Project, trackId: TrackId, muted: boolean): Project {
  return updateTrackMixer(project, trackId, "muted", muted);
}

/** @returns New project with the solo state, or the given project if the track does not exist or is unchanged. */
export function setTrackSoloed(project: Project, trackId: TrackId, soloed: boolean): Project {
  return updateTrackMixer(project, trackId, "soloed", soloed);
}

/**
 * Sets the volume of the master.
 *
 * @param volume Linear gain from 0 (silent) to {@link MAX_VOLUME}.
 * @returns New project with the volume, or the given project if the master already has the volume.
 * @throws RangeError If the volume is outside of this range.
 */
export function setMasterVolume(project: Project, volume: number): Project {
  validateVolume(volume);

  return volume === project.master.volume ? project : { ...project, master: { ...project.master, volume } };
}

/**
 * Returns the tracks whose signal reaches the master. Muted tracks are silent. While any track is soloed, only the
 * soloed tracks are audible, and a soloed track that is muted stays silent.
 */
export function getAudibleTrackIds(project: Project): ReadonlySet<TrackId> {
  const isSoloActive = project.tracks.some(track => track.soloed);
  const audibleTracks = project.tracks.filter(track => !track.muted && (track.soloed || !isSoloActive));

  return new Set(audibleTracks.map(track => track.id));
}

/** Keeps the project, track list and track if the setting is unchanged, so consumers can compare references. */
function updateTrackMixer<Setting extends keyof TrackMixerSettings>(
  project: Project,
  trackId: TrackId,
  setting: Setting,
  value: TrackMixerSettings[Setting],
): Project {
  const trackIndex = project.tracks.findIndex(track => track.id === trackId);

  if (trackIndex === -1 || project.tracks[trackIndex][setting] === value) {
    return project;
  }

  return { ...project, tracks: project.tracks.with(trackIndex, { ...project.tracks[trackIndex], [setting]: value }) };
}

function validateVolume(volume: number): void {
  if (!Number.isFinite(volume) || volume < 0 || volume > MAX_VOLUME) {
    throw new RangeError(`Volume must be a gain between 0 and ${MAX_VOLUME}, but was ${volume}.`);
  }
}
