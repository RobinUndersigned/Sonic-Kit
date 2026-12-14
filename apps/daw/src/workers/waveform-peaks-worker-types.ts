import type { WaveformPeaks } from "@sonic-kit/audio-core";
import type { AssetId } from "../project/project-types";

export type WaveformPeaksWorkerRequest = {
  assetId: AssetId;
  sampleRate: number;
  /** Number of sample frames per channel. */
  length: number;
  channelData: Array<Float32Array<ArrayBuffer>>;
};

export type WaveformPeaksWorkerResponse =
  | { assetId: AssetId; peaks: WaveformPeaks }
  | { assetId: AssetId; error: string };
