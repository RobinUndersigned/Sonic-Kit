/// <reference lib="webworker" />

import { computeWaveformPeaks } from "@sonic-kit/audio-core";
import type { WaveformPeaksWorkerRequest, WaveformPeaksWorkerResponse } from "./waveform-peaks-worker-types";

// The timeline zooms in to 1000 pixels per second. With a device pixel ratio of 3, a device pixel then covers 16
// frames at 48 kHz, so the most detailed level is never coarser than a drawn column.
const FRAMES_PER_PEAK = 16;

const workerScope: DedicatedWorkerGlobalScope = self as DedicatedWorkerGlobalScope;

workerScope.onmessage = (event: MessageEvent<WaveformPeaksWorkerRequest>) => {
  const { assetId, sampleRate, length, channelData } = event.data;

  try {
    // Built directly instead of with createAudioData, which would copy the transferred channels.
    const audio = { sampleRate, numberOfChannels: channelData.length, length, duration: length / sampleRate, channelData };
    const peaks = computeWaveformPeaks(audio, { framesPerPeak: FRAMES_PER_PEAK });
    const response: WaveformPeaksWorkerResponse = { assetId, peaks };

    workerScope.postMessage(
      response,
      peaks.levels.flatMap(level => [level.min.buffer, level.max.buffer]),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown waveform peaks worker error.";
    const response: WaveformPeaksWorkerResponse = { assetId, error: message };

    workerScope.postMessage(response);
  }
};
