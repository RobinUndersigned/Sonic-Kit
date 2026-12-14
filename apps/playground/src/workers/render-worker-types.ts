import type { AudioData } from "@sonic-kit/audio-core";

/** Settings of the operations that change the whole buffer and are therefore rendered offline. */
export type RenderSettings = {
  trimStart: number;
  trimEnd: number;
  gainDb: number;
  fadeIn: number;
  fadeOut: number;
  normalizePeakDb: number;
  reverse: boolean;
};

export type RenderWorkerRequest = {
  requestId: number;
  audio: AudioData;
  settings: RenderSettings;
};

export type RenderWorkerResponse =
  | { requestId: number; audio: AudioData }
  | { requestId: number; error: string };
