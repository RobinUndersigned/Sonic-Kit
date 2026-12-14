import {
  createBiquadCoefficients,
  createThreeBandEqCoefficients,
  EIGHT_BAND_EQ_BAND_COUNT,
  IDENTITY_BIQUAD,
  THREE_BAND_EQ_BAND_COUNT,
  type BiquadCoefficients,
  type EightBandEqBand,
  type StreamingFilterChainOptions,
} from "@sonic-kit/audio-core";
import filterChainWorkletUrl from "../worklets/filter-chain.worklet.ts?worker&url";
import { FILTER_CHAIN_PROCESSOR_NAME, type FilterChainMessage } from "../worklets/filter-chain-worklet-types";

export type FilterUiType = "lowpass" | "highpass" | "peaking" | "lowshelf" | "highshelf";

/** Settings of the effects that are applied in real time during playback. */
export type EffectSettings = {
  filterEnabled: boolean;
  filterType: FilterUiType;
  filterFrequency: number;
  filterQ: number;
  filterGainDb: number;
  eqEnabled: boolean;
  lowGainDb: number;
  midGainDb: number;
  highGainDb: number;
  outputGainDb: number;
  lowFrequency: number;
  midFrequency: number;
  highFrequency: number;
  midQ: number;
  eightBandEqEnabled: boolean;
  eightBandEqBands: readonly Required<EightBandEqBand>[];
  eightBandEqOutputGainDb: number;
};

const FILTER_STAGE_COUNT = 1;
const EFFECT_CHAIN_STAGE_COUNT = FILTER_STAGE_COUNT + THREE_BAND_EQ_BAND_COUNT + EIGHT_BAND_EQ_BAND_COUNT;
// Long enough to avoid clicks, short enough to follow a dragged control without audible lag.
const EFFECT_TRANSITION_SECONDS = 0.02;

/**
 * Loads the filter chain worklet and creates a node that runs the filter, the three-band EQ and the eight-band
 * EQ in real time. The node is connected to the destination and starts transparent.
 *
 * @param context Audio context that plays the audio. AudioWorklets need a secure context (localhost or HTTPS).
 * @returns Node to connect playback sources to.
 * @throws Error If AudioWorklets are not available or the worklet cannot be loaded.
 */
export async function createEffectChainNode(context: BaseAudioContext): Promise<AudioWorkletNode> {
  if (!context.audioWorklet) {
    throw new Error("AudioWorklets are not available. Open the playground via localhost or HTTPS.");
  }

  await context.audioWorklet.addModule(filterChainWorkletUrl);

  const processorOptions: StreamingFilterChainOptions = {
    stageCount: EFFECT_CHAIN_STAGE_COUNT,
    transitionLength: Math.round(context.sampleRate * EFFECT_TRANSITION_SECONDS),
  };
  const node = new AudioWorkletNode(context, FILTER_CHAIN_PROCESSOR_NAME, { processorOptions });

  node.connect(context.destination);

  return node;
}

/**
 * Sends the coefficients for the given settings to the node, which glides to them within a few milliseconds.
 *
 * @param node Node created by {@link createEffectChainNode}.
 * @param settings Current effect settings.
 */
export function updateEffectChainNode(node: AudioWorkletNode, settings: EffectSettings): void {
  const sampleRate = node.context.sampleRate;
  const message: FilterChainMessage = {
    stages: [
      createFilterStage(settings, sampleRate),
      ...createThreeBandEqStages(settings, sampleRate),
      ...createEightBandEqStages(settings, sampleRate),
    ],
    outputGainDb:
      (settings.eqEnabled ? settings.outputGainDb : 0) +
      (settings.eightBandEqEnabled ? settings.eightBandEqOutputGainDb : 0),
  };

  node.port.postMessage(message);
}

function createFilterStage(settings: EffectSettings, sampleRate: number): Readonly<BiquadCoefficients> {
  if (!settings.filterEnabled) {
    return IDENTITY_BIQUAD;
  }

  return createBiquadCoefficients({
    type: settings.filterType,
    frequency: settings.filterFrequency,
    sampleRate,
    q: settings.filterQ,
    gainDb: settings.filterGainDb,
  });
}

function createThreeBandEqStages(settings: EffectSettings, sampleRate: number): Readonly<BiquadCoefficients>[] {
  if (!settings.eqEnabled) {
    return Array.from({ length: THREE_BAND_EQ_BAND_COUNT }, () => IDENTITY_BIQUAD);
  }

  return createThreeBandEqCoefficients(
    {
      lowGainDb: settings.lowGainDb,
      midGainDb: settings.midGainDb,
      highGainDb: settings.highGainDb,
      lowFrequency: settings.lowFrequency,
      midFrequency: settings.midFrequency,
      highFrequency: settings.highFrequency,
      midQ: settings.midQ,
    },
    sampleRate,
  );
}

/** Every band keeps its own stage, so toggling a band does not move the filter states of the other bands. */
function createEightBandEqStages(settings: EffectSettings, sampleRate: number): Readonly<BiquadCoefficients>[] {
  return Array.from({ length: EIGHT_BAND_EQ_BAND_COUNT }, (_, index) => {
    const band = settings.eightBandEqBands[index];

    if (!settings.eightBandEqEnabled || !band?.enabled) {
      return IDENTITY_BIQUAD;
    }

    return createBiquadCoefficients({
      type: band.type,
      frequency: band.frequency,
      sampleRate,
      q: band.q,
      gainDb: band.gainDb,
    });
  });
}
