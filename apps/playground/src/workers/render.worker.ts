/// <reference lib="webworker" />

import { AudioProject, type AudioData } from "@sonic-kit/audio-core";
import type {
  RenderWorkerRequest,
  RenderWorkerResponse,
  WorkerOperationSettings,
} from "./render-worker-types";

const workerScope: DedicatedWorkerGlobalScope = self as DedicatedWorkerGlobalScope;

workerScope.onmessage = (event: MessageEvent<RenderWorkerRequest>) => {
  const { requestId, audio, settings } = event.data;

  try {
    const rendered = buildRenderedAudio(audio, settings);
    const response: RenderWorkerResponse = { requestId, audio: rendered };
    workerScope.postMessage(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown render worker error.";
    const response: RenderWorkerResponse = { requestId, error: message };
    workerScope.postMessage(response);
  }
};

function buildRenderedAudio(audio: AudioData, settings: WorkerOperationSettings): AudioData {
  const trimEnd = settings.trimEnd === 0 ? audio.duration : settings.trimEnd;
  let project = AudioProject.fromAudioData(audio);

  if (settings.trimStart > 0 || trimEnd < audio.duration) {
    project = project.trim({
      start: Math.min(settings.trimStart, trimEnd),
      end: Math.max(settings.trimStart, trimEnd),
    });
  }

  if (settings.gainDb !== 0) {
    project = project.gain(settings.gainDb);
  }

  if (settings.fadeIn > 0) {
    project = project.fadeIn(settings.fadeIn);
  }

  if (settings.fadeOut > 0) {
    project = project.fadeOut(settings.fadeOut);
  }

  project = project.normalize(settings.normalizePeakDb);

  if (settings.reverse) {
    project = project.reverse();
  }

  if (settings.filterEnabled) {
    project = project.filter({
      type: settings.filterType,
      frequency: settings.filterFrequency,
      sampleRate: audio.sampleRate,
      q: settings.filterQ,
      gainDb: settings.filterGainDb,
    });
  }

  if (settings.eqEnabled) {
    project = project.threeBandEq({
      lowGainDb: settings.lowGainDb,
      midGainDb: settings.midGainDb,
      highGainDb: settings.highGainDb,
      outputGainDb: settings.outputGainDb,
      lowFrequency: settings.lowFrequency,
      midFrequency: settings.midFrequency,
      highFrequency: settings.highFrequency,
      midQ: settings.midQ,
    });
  }

  if (settings.eightBandEqEnabled) {
    project = project.eightBandEq({
      bands: settings.eightBandEqBands,
      outputGainDb: settings.eightBandEqOutputGainDb,
    });
  }

  return project.render().audio;
}

