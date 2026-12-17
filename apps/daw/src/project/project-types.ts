import type { EightBandEqBand, FilterType } from "@sonic-kit/audio-core";

export type AssetId = string;
export type TrackId = string;
export type ClipId = string;
export type EffectId = string;

/** Decoded audio file. The samples are kept in the asset library, the project only describes the file. */
export type AudioAsset = {
  id: AssetId;
  /** File name including the extension. */
  name: string;
  /** Length in seconds. */
  duration: number;
};

/** Section of an asset placed on a track. All times are in seconds. */
export type Clip = {
  id: ClipId;
  assetId: AssetId;
  /** Timeline position where the clip starts. */
  start: number;
  /** Position in the asset that is played at the clip start. */
  offset: number;
  /** Played length of the asset. */
  duration: number;
};

type EffectBase = {
  id: EffectId;
  /** `false` bypasses the effect. It keeps its position and settings in the chain. */
  enabled: boolean;
};

export type FilterEffect = EffectBase & {
  type: "filter";
  filterType: FilterType;
  /** Cutoff or center frequency in Hz. */
  frequency: number;
  q: number;
  /** Only used by the peaking and shelving filter types. */
  gainDb: number;
};

/** Low shelf, mid peak and high shelf followed by an output gain. */
export type ThreeBandEqEffect = EffectBase & {
  type: "three-band-eq";
  lowGainDb: number;
  midGainDb: number;
  highGainDb: number;
  lowFrequency: number;
  midFrequency: number;
  highFrequency: number;
  midQ: number;
  outputGainDb: number;
};

export type EightBandEqEffect = EffectBase & {
  type: "eight-band-eq";
  /** Always eight bands, unused bands are disabled. */
  bands: readonly Required<EightBandEqBand>[];
  outputGainDb: number;
};

/** Effect in the chain of a track. The type defines the settings. */
export type Effect = FilterEffect | ThreeBandEqEffect | EightBandEqEffect;

export type EffectType = Effect["type"];

export type Track = {
  id: TrackId;
  name: string;
  clips: readonly Clip[];
  /** Effects in processing order. The track signal runs through all of them before it reaches the fader. */
  effects: readonly Effect[];
  /** Linear gain of the fader after the effects, from 0 (silent) over 1 (0 dB) to `MAX_VOLUME`. */
  volume: number;
  /** Stereo position from -1 (left) over 0 (center) to 1 (right). */
  pan: number;
  muted: boolean;
  /** While any track is soloed, only the soloed tracks are audible. */
  soloed: boolean;
};

/** Fader of the sum of all tracks. */
export type MasterChannel = {
  /** Linear gain from 0 (silent) over 1 (0 dB) to `MAX_VOLUME`. */
  volume: number;
};

/** Serializable description of the arrangement. Every change creates a new project object. */
export type Project = {
  assets: Readonly<Record<AssetId, AudioAsset>>;
  tracks: readonly Track[];
  master: MasterChannel;
};
