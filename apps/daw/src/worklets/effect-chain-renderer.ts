import { IDENTITY_BIQUAD, StreamingFilterChain, type BiquadCoefficients } from "@sonic-kit/audio-core";
import type { EffectChainEntry } from "./effect-chain-worklet-types";

export type EffectChainRendererOptions = {
  /** Number of samples over which effects glide to new settings and in and out of the chain. `0` switches at once. */
  transitionLength: number;
  /** Number of samples of the fade-out before and of the fade-in after the chain is reordered. */
  fadeLength: number;
};

type EffectUnit = {
  id: string;
  stageCount: number;
  chain: StreamingFilterChain;
  /** Samples until a removed effect has glided to transparent and is dropped, `null` while it belongs to the chain. */
  remainingRemovalSamples: number | null;
};

const NEUTRAL_GAIN_DB = 0;
// -160 dB, far below the noise floor of 24-bit audio.
const QUIET_LEVEL = 1e-8;

/**
 * Runs the audio of a track block by block through its effect chain. Every effect keeps its own filter states, so
 * changing one effect does not disturb the others, and all changes are click-free:
 *
 * - Effects glide to new settings over the transition length.
 * - Added effects glide in from transparent, removed effects glide out to transparent before they are dropped.
 * - Reordering would continue the filter states in another order and click. The output therefore fades out, the chain
 *   switches in silence and the output fades in again.
 */
export class EffectChainRenderer {
  private readonly transitionLength: number;
  private readonly fadeLength: number;
  private units: EffectUnit[] = [];
  /** Reordered chain that replaces the units as soon as the fade-out reaches silence. */
  private pendingEffects: readonly EffectChainEntry[] | null = null;
  /** Output gain in steps of `1 / fadeLength`. */
  private fadePosition: number;
  private fadeDirection: -1 | 0 | 1 = 0;
  private remainingTransitionSamples = 0;
  private isOutputQuiet = true;

  /**
   * Creates an empty chain, which passes the input unchanged.
   *
   * @throws RangeError If the transition length is not a non-negative integer or the fade length is not a positive
   *   integer.
   */
  constructor(options: EffectChainRendererOptions) {
    if (!Number.isInteger(options.transitionLength) || options.transitionLength < 0) {
      throw new RangeError(`Transition length must be a non-negative integer, but was ${options.transitionLength}.`);
    }

    if (!Number.isInteger(options.fadeLength) || options.fadeLength < 1) {
      throw new RangeError(`Fade length must be a positive integer, but was ${options.fadeLength}.`);
    }

    this.transitionLength = options.transitionLength;
    this.fadeLength = options.fadeLength;
    this.fadePosition = options.fadeLength;
  }

  /**
   * Replaces the chain. Effects are matched by identifier, so effects that stay in the chain keep their filter states
   * and glide to their new settings. If they keep their order, the chain changes without a fade.
   *
   * @param effects Effects in processing order, with unique identifiers.
   */
  setChain(effects: readonly EffectChainEntry[]): void {
    if (this.pendingEffects === null && this.keepsEffectOrder(effects)) {
      this.units = this.mergeUnits(effects);
      return;
    }

    this.pendingEffects = effects;
    this.fadeDirection = -1;
  }

  /**
   * Glides an effect to new settings. Effects that are not in the chain are ignored, because an update can cross the
   * removal of its effect.
   */
  updateEffect(effect: EffectChainEntry): void {
    const unitIndex = this.units.findIndex(unit => unit.id === effect.id && unit.remainingRemovalSamples === null);

    if (unitIndex !== -1) {
      this.units[unitIndex] = this.applyEffect(this.units[unitIndex], effect);
    }

    if (this.pendingEffects) {
      this.pendingEffects = this.pendingEffects.map(pendingEffect =>
        pendingEffect.id === effect.id ? effect : pendingEffect,
      );
    }
  }

  /**
   * Processes one block. Input channel `n` is written to output channel `n`. Output channels without an input channel
   * are processed as silence, so filter tails ring out after the sources stopped.
   *
   * @param input Input channels of the block, empty if no source plays.
   * @param output Output channels of the block, all with the block length.
   */
  process(input: readonly Float32Array[], output: readonly Float32Array[]): void {
    if (input.every(isSilent) && this.isSettled()) {
      // Processing silence would let the filter states decay into subnormal numbers, which are very slow on many
      // CPUs. The states are frozen instead, they are inaudible anyway.
      output.forEach(channel => channel.fill(0));
      return;
    }

    const frameCount = output[0]?.length ?? 0;

    for (let channel = 0; channel < output.length; channel++) {
      if (channel < input.length) {
        output[channel].set(input[channel]);
      } else {
        output[channel].fill(0);
      }
    }

    // Direct Form I reads every input sample before it writes the output sample, so the units can process in place.
    for (const unit of this.units) {
      unit.chain.process(output, output);
    }

    this.applyFade(output, frameCount);
    this.advanceRemovals(frameCount);
    this.remainingTransitionSamples = Math.max(0, this.remainingTransitionSamples - frameCount);
    this.isOutputQuiet = output.every(isQuiet);
  }

  /** True if the output decayed to silence and no effect is gliding or fading, so silence can skip processing. */
  private isSettled(): boolean {
    return (
      this.isOutputQuiet &&
      this.remainingTransitionSamples === 0 &&
      this.fadeDirection === 0 &&
      this.units.every(unit => unit.remainingRemovalSamples === null)
    );
  }

  /** True if the effects that stay in the chain keep their order, so the chain can change without a fade. */
  private keepsEffectOrder(effects: readonly EffectChainEntry[]): boolean {
    const unitIds = new Set(this.units.map(unit => unit.id));
    const effectIds = new Set(effects.map(effect => effect.id));
    const keptUnitIds = this.units.map(unit => unit.id).filter(id => effectIds.has(id));
    const keptEffectIds = effects.map(effect => effect.id).filter(id => unitIds.has(id));

    return keptUnitIds.length === keptEffectIds.length && keptUnitIds.every((id, index) => id === keptEffectIds[index]);
  }

  /**
   * Merges the effects into the units, see {@link keepsEffectOrder}. Removed units keep their position until they
   * are transparent, and added units start transparent, so the input of every unit stays continuous.
   */
  private mergeUnits(effects: readonly EffectChainEntry[]): EffectUnit[] {
    const unitsById = new Map(this.units.map(unit => [unit.id, unit]));
    const mergedUnits: EffectUnit[] = [];
    let unitIndex = 0;

    for (const effect of effects) {
      const unit = unitsById.get(effect.id);

      if (!unit) {
        mergedUnits.push(this.createUnit(effect));
        continue;
      }

      while (this.units[unitIndex] !== unit) {
        mergedUnits.push(this.startRemoval(this.units[unitIndex]));
        unitIndex++;
      }

      mergedUnits.push(this.applyEffect(unit, effect));
      unitIndex++;
    }

    for (const unit of this.units.slice(unitIndex)) {
      mergedUnits.push(this.startRemoval(unit));
    }

    return mergedUnits;
  }

  /** Expects silence, so units can be dropped and continue in another order. */
  private switchToPendingEffects(effects: readonly EffectChainEntry[]): void {
    const unitsById = new Map(this.units.map(unit => [unit.id, unit]));

    this.units = effects.map(effect => {
      const unit = unitsById.get(effect.id);

      return unit ? this.applyEffect(unit, effect) : this.createUnit(effect);
    });
    this.pendingEffects = null;
    this.fadeDirection = 1;
  }

  private createUnit(effect: EffectChainEntry): EffectUnit {
    const unit: EffectUnit = {
      id: effect.id,
      stageCount: effect.stages.length,
      chain: new StreamingFilterChain({ stageCount: effect.stages.length, transitionLength: this.transitionLength }),
      remainingRemovalSamples: null,
    };

    this.glide(unit, effect.stages, effect.outputGainDb);

    return unit;
  }

  /** Glides a unit to the settings of its effect, also if the unit was gliding out of the chain. */
  private applyEffect(unit: EffectUnit, effect: EffectChainEntry): EffectUnit {
    // The stage count of an effect type is fixed, recreating the unit only keeps malformed messages from throwing.
    if (effect.stages.length !== unit.stageCount) {
      return this.createUnit(effect);
    }

    unit.remainingRemovalSamples = null;
    this.glide(unit, effect.stages, effect.outputGainDb);

    return unit;
  }

  private startRemoval(unit: EffectUnit): EffectUnit {
    if (unit.remainingRemovalSamples === null) {
      unit.remainingRemovalSamples = this.transitionLength;
      this.glide(unit, Array.from({ length: unit.stageCount }, () => IDENTITY_BIQUAD), NEUTRAL_GAIN_DB);
    }

    return unit;
  }

  private glide(unit: EffectUnit, stages: readonly Readonly<BiquadCoefficients>[], outputGainDb: number): void {
    unit.chain.setChain(stages, outputGainDb);
    this.remainingTransitionSamples = this.transitionLength;
  }

  private applyFade(output: readonly Float32Array[], frameCount: number): void {
    if (this.fadeDirection === 0) {
      return;
    }

    for (let frame = 0; frame < frameCount; frame++) {
      this.fadePosition = Math.min(this.fadeLength, Math.max(0, this.fadePosition + this.fadeDirection));

      for (const channel of output) {
        channel[frame] *= this.fadePosition / this.fadeLength;
      }
    }

    if (this.fadeDirection === 1 && this.fadePosition === this.fadeLength) {
      this.fadeDirection = 0;
    } else if (this.pendingEffects && this.fadePosition === 0) {
      // The fade-out muted the rest of the block, so the next block starts in silence.
      this.switchToPendingEffects(this.pendingEffects);
    }
  }

  private advanceRemovals(frameCount: number): void {
    let hasDroppedUnits = false;

    for (const unit of this.units) {
      if (unit.remainingRemovalSamples !== null) {
        unit.remainingRemovalSamples -= frameCount;
        hasDroppedUnits ||= unit.remainingRemovalSamples <= 0;
      }
    }

    if (hasDroppedUnits) {
      this.units = this.units.filter(unit => unit.remainingRemovalSamples === null || unit.remainingRemovalSamples > 0);
    }
  }
}

function isSilent(channel: Float32Array): boolean {
  return channel.every(sample => sample === 0);
}

function isQuiet(channel: Float32Array): boolean {
  return channel.every(sample => Math.abs(sample) < QUIET_LEVEL);
}
