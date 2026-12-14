import type { Effect } from "../project/project-types";
import type { EffectChainRendererOptions } from "../worklets/effect-chain-renderer";
import effectChainWorkletUrl from "../worklets/effect-chain.worklet.ts?worker&url";
import { EFFECT_CHAIN_PROCESSOR_NAME, type EffectChainMessage } from "../worklets/effect-chain-worklet-types";
import { createEffectChainMessages } from "./effect-chain-messages";

// Long enough to avoid clicks, short enough to follow a dragged control without audible lag.
const TRANSITION_SECONDS = 0.02;
// Reordering effects dips the track this briefly, too short to be heard as a gap.
const FADE_SECONDS = 0.005;
const STEREO_CHANNEL_COUNT = 2;

/**
 * Loads the effect chain processor into an audio context. Effect chain nodes can be created once it resolved.
 *
 * @throws Error If AudioWorklets are not available or the processor cannot be loaded.
 */
export async function loadEffectChainModule(context: BaseAudioContext): Promise<void> {
  if (!context.audioWorklet) {
    throw new Error("AudioWorklets are not available. Open the DAW via localhost or HTTPS.");
  }

  await context.audioWorklet.addModule(effectChainWorkletUrl);
}

/** Runs the audio of a track through its effects in real time. */
export class EffectChainNode {
  readonly node: AudioWorkletNode;
  private effects: readonly Effect[] = [];

  /**
   * Creates a node that passes its input unchanged until it gets effects.
   *
   * @param context Audio context for which {@link loadEffectChainModule} resolved.
   */
  constructor(context: BaseAudioContext) {
    const processorOptions: EffectChainRendererOptions = {
      transitionLength: Math.round(context.sampleRate * TRANSITION_SECONDS),
      fadeLength: Math.max(1, Math.round(context.sampleRate * FADE_SECONDS)),
    };

    // A fixed stereo layout keeps the filter states of both channels while sources start and stop. Mono sources are
    // mixed to both channels, as the destination would do.
    this.node = new AudioWorkletNode(context, EFFECT_CHAIN_PROCESSOR_NAME, {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [STEREO_CHANNEL_COUNT],
      channelCount: STEREO_CHANNEL_COUNT,
      channelCountMode: "explicit",
      channelInterpretation: "speakers",
      processorOptions,
    });
  }

  /**
   * Sends the changes since the last update to the processor, which glides to the new effects.
   *
   * @param effects Effect chain of the track.
   */
  update(effects: readonly Effect[]): void {
    for (const message of createEffectChainMessages(this.effects, effects, this.node.context.sampleRate)) {
      this.node.port.postMessage(message);
    }

    this.effects = effects;
  }

  /** Stops the processor and disconnects the node, so the browser can release it. */
  dispose(): void {
    const message: EffectChainMessage = { type: "dispose" };

    this.node.port.postMessage(message);
    this.node.disconnect();
  }
}
