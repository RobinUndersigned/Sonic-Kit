import type { BiquadCoefficients } from "@sonic-kit/audio-core";

export const EFFECT_CHAIN_PROCESSOR_NAME = "effect-chain";

/** Biquad stages and output gain of one effect. The identifier connects updates to the filter states of the effect. */
export type EffectChainEntry = {
  id: string;
  stages: readonly Readonly<BiquadCoefficients>[];
  outputGainDb: number;
};

/** Message from the main thread to the effect chain processor. */
export type EffectChainMessage =
  /** Replaces the whole chain, for example after an effect was added, removed or moved. */
  | { type: "set-chain"; effects: readonly EffectChainEntry[] }
  /** Changes the settings of one effect in the chain. */
  | { type: "update-effect"; effect: EffectChainEntry }
  /** Stops the processor, so the browser can release the node. */
  | { type: "dispose" };
