import type { Effect, EffectId, Project, TrackId } from "./project-types";

/**
 * Inserts an effect into the chain of a track.
 *
 * @param index Position of the effect in the chain. Defaults to the end of the chain.
 * @returns New project with the effect, or the given project if it has no track with the identifier.
 * @throws RangeError If the index is not an integer between 0 and the chain length.
 * @throws Error If the chain already contains an effect with the identifier of the effect.
 */
export function addTrackEffect(project: Project, trackId: TrackId, effect: Effect, index?: number): Project {
  return updateTrackEffects(project, trackId, effects => {
    const insertIndex = index ?? effects.length;

    validateChainIndex(insertIndex, effects.length);

    if (effects.some(existingEffect => existingEffect.id === effect.id)) {
      throw new Error(`Track ${trackId} already has an effect with the identifier ${effect.id}.`);
    }

    return effects.toSpliced(insertIndex, 0, effect);
  });
}

/**
 * Removes an effect from the chain of a track.
 *
 * @returns New project without the effect, or the given project if the track or the effect does not exist.
 */
export function removeTrackEffect(project: Project, trackId: TrackId, effectId: EffectId): Project {
  return updateTrackEffects(project, trackId, effects => {
    const remainingEffects = effects.filter(effect => effect.id !== effectId);

    return remainingEffects.length === effects.length ? effects : remainingEffects;
  });
}

/**
 * Moves an effect to another position in the chain of a track.
 *
 * @param index Position of the effect in the chain after the move.
 * @returns New project with the reordered chain, or the given project if the track or the effect does not exist or
 *   the effect is already at the position.
 * @throws RangeError If the index is not an integer between 0 and the last position of the chain.
 */
export function moveTrackEffect(project: Project, trackId: TrackId, effectId: EffectId, index: number): Project {
  return updateTrackEffects(project, trackId, effects => {
    const currentIndex = effects.findIndex(effect => effect.id === effectId);

    if (currentIndex === -1) {
      return effects;
    }

    validateChainIndex(index, effects.length - 1);

    if (index === currentIndex) {
      return effects;
    }

    return effects.toSpliced(currentIndex, 1).toSpliced(index, 0, effects[currentIndex]);
  });
}

/**
 * Replaces the effect with the identifier of the given effect, for example to change its settings.
 *
 * @returns New project with the effect, or the given project if the track or the effect does not exist or the chain
 *   already contains the given effect object.
 */
export function replaceTrackEffect(project: Project, trackId: TrackId, effect: Effect): Project {
  return updateTrackEffects(project, trackId, effects => {
    const index = effects.findIndex(existingEffect => existingEffect.id === effect.id);

    return index === -1 || effects[index] === effect ? effects : effects.with(index, effect);
  });
}

/** Keeps the project, the track list and the track when the chain is unchanged, so consumers can compare references. */
function updateTrackEffects(
  project: Project,
  trackId: TrackId,
  updateEffects: (effects: readonly Effect[]) => readonly Effect[],
): Project {
  const trackIndex = project.tracks.findIndex(track => track.id === trackId);

  if (trackIndex === -1) {
    return project;
  }

  const track = project.tracks[trackIndex];
  const effects = updateEffects(track.effects);

  if (effects === track.effects) {
    return project;
  }

  return { ...project, tracks: project.tracks.with(trackIndex, { ...track, effects }) };
}

function validateChainIndex(index: number, maxIndex: number): void {
  if (!Number.isInteger(index) || index < 0 || index > maxIndex) {
    throw new RangeError(`Effect position must be an integer between 0 and ${maxIndex}, but was ${index}.`);
  }
}
