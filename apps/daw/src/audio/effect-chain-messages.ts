import { getEffectStages } from "../effects/effect-stages";
import type { Effect } from "../project/project-types";
import type { EffectChainEntry, EffectChainMessage } from "../worklets/effect-chain-worklet-types";

/**
 * Creates the messages that bring an effect chain processor from one chain of a track to the next. Changed settings
 * become updates of the changed effects only, so the other effects are not touched. Added, removed or moved effects
 * replace the whole chain.
 *
 * @param previous Chain that the processor runs.
 * @param next New chain. Unchanged effects must keep their object identity, as in the project.
 * @param sampleRate Sample rate of the audio context in Hz.
 * @returns Messages in sending order, empty if the chain did not change.
 */
export function createEffectChainMessages(
  previous: readonly Effect[],
  next: readonly Effect[],
  sampleRate: number,
): EffectChainMessage[] {
  const keepsEffects =
    previous.length === next.length && previous.every((effect, index) => effect.id === next[index].id);

  if (!keepsEffects) {
    return [{ type: "set-chain", effects: next.map(effect => createEffectChainEntry(effect, sampleRate)) }];
  }

  return next
    .filter((effect, index) => effect !== previous[index])
    .map(effect => ({ type: "update-effect", effect: createEffectChainEntry(effect, sampleRate) }));
}

function createEffectChainEntry(effect: Effect, sampleRate: number): EffectChainEntry {
  return { id: effect.id, ...getEffectStages(effect, sampleRate) };
}
