export type AudioData = {
  sampleRate: number;
  numberOfChannels: number;
  length: number;
  duration: number;
  channelData: Array<Float32Array<ArrayBuffer>>;
};

export type TimeRange = {
  start: number;
  end: number;
};

export type RenderedAudio = {
  audio: AudioData;
  sampleRate: number;
  duration: number;
};

export type AudioOperationType = "trim" | "gain" | "fade-in" | "fade-out" | "reverse";

export type AudioOperation =
  | { type: "trim"; range: TimeRange }
  | { type: "gain"; db: number }
  | { type: "fade-in"; duration: number }
  | { type: "fade-out"; duration: number }
  | { type: "reverse" }
  | { type: "normalize"; peakDb?: number }
  | { type: "filter"; options: FilterOptions }
  | { type: "three-band-eq"; options: ThreeBandEqOptions }
  | { type: "eight-band-eq"; options: EightBandEqOptions };

export type FilterType =
  | "lowpass"
  | "highpass"
  | "lowshelf"
  | "highshelf"
  | "peaking"
  | "notch";

export type FilterOptions = {
  type: FilterType;
  frequency: number;
  sampleRate: number;
  q?: number;
  gainDb?: number;
};

export type ThreeBandEqOptions = {
  lowGainDb: number;
  midGainDb: number;
  highGainDb: number;

  outputGainDb?: number;

  lowFrequency?: number;
  midFrequency?: number;
  highFrequency?: number;

  midQ?: number;
};

export type EightBandEqBand = {
  type: FilterType;
  frequency: number;
  gainDb?: number;
  q?: number;
  enabled?: boolean;
};

export type EightBandEqOptions = {
  bands: readonly EightBandEqBand[];
  outputGainDb?: number;
};

export type EightBandEqPreset = {
  id: string;
  label: string;
  description: string;
  bands: readonly Required<EightBandEqBand>[];
  outputGainDb: number;
};
