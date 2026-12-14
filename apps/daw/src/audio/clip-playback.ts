import type { Clip } from "../project/project-types";

/** Part of a clip that plays when the transport starts at a timeline position. All times are in seconds. */
export type ClipPlayback = {
  /** Time from the transport start until the clip becomes audible. */
  delay: number;
  /** Position in the asset where playback begins. */
  offset: number;
  /** Length of the asset section to play. */
  duration: number;
};

/**
 * Determines which part of a clip plays when the transport starts at a timeline position.
 *
 * @returns Playback of the clip, or `null` if the clip ends at or before the position.
 */
export function getClipPlayback(clip: Clip, position: number): ClipPlayback | null {
  if (clip.start + clip.duration <= position) {
    return null;
  }

  if (position <= clip.start) {
    return { delay: clip.start - position, offset: clip.offset, duration: clip.duration };
  }

  const playedTime = position - clip.start;

  return { delay: 0, offset: clip.offset + playedTime, duration: clip.duration - playedTime };
}
