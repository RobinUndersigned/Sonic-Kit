import type { AudioData, EightBandEqBand } from "@sonic-kit/audio-core";

export type FilterUiType = "lowpass" | "highpass" | "peaking" | "lowshelf" | "highshelf";

export type WorkerOperationSettings = {
  trimStart: number;
  trimEnd: number;
  gainDb: number;
  fadeIn: number;
  fadeOut: number;
  normalizePeakDb: number;
  reverse: boolean;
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

export type RenderWorkerRequest = {
  requestId: number;
  audio: AudioData;
  settings: WorkerOperationSettings;
};

export type RenderWorkerResponse =
  | { requestId: number; audio: AudioData }
  | { requestId: number; error: string };

