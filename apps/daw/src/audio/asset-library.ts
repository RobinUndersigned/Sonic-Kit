import type { WaveformPeaks } from "@sonic-kit/audio-core";
import { createRandomId } from "../project/create-random-id";
import type { AssetId, AudioAsset } from "../project/project-types";
import type { WaveformPeaksWorkerRequest, WaveformPeaksWorkerResponse } from "../workers/waveform-peaks-worker-types";

type AssetEntry = {
  buffer: AudioBuffer;
  /** `null` while the worker computes the peaks. */
  peaks: WaveformPeaks | null;
};

/**
 * Holds the decoded audio and the waveform peaks of the assets. They are kept outside the project, because the project
 * has to stay small and serializable.
 */
export class AssetLibrary {
  private readonly getContext: () => AudioContext;
  private readonly entries = new Map<AssetId, AssetEntry>();
  private readonly listeners = new Set<() => void>();
  private worker: Worker | null = null;

  constructor(getContext: () => AudioContext) {
    this.getContext = getContext;
  }

  /**
   * Decodes an audio file and starts computing its waveform peaks in the background.
   *
   * @returns Description of the new asset for the project.
   * @throws DOMException If the browser cannot decode the file.
   */
  async importFile(file: File): Promise<AudioAsset> {
    const buffer = await this.getContext().decodeAudioData(await file.arrayBuffer());
    const asset: AudioAsset = { id: createRandomId(), name: file.name, duration: buffer.duration };

    this.entries.set(asset.id, { buffer, peaks: null });
    this.requestPeaks(asset.id, buffer);

    return asset;
  }

  getBuffer(assetId: AssetId): AudioBuffer | null {
    return this.entries.get(assetId)?.buffer ?? null;
  }

  /** @returns Peaks of the asset, or `null` while they are computed. */
  getPeaks(assetId: AssetId): WaveformPeaks | null {
    return this.entries.get(assetId)?.peaks ?? null;
  }

  /** Frees the audio of assets that the project no longer uses. */
  release(assetIds: Iterable<AssetId>): void {
    for (const assetId of assetIds) {
      this.entries.delete(assetId);
    }
  }

  /** Registers a listener that is called whenever the peaks of an asset are ready. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  };

  private requestPeaks(assetId: AssetId, buffer: AudioBuffer): void {
    // Copies, because transferring the channels of the buffer itself would detach them from the audio playback.
    const channelData = Array.from({ length: buffer.numberOfChannels }, (_, channel) =>
      buffer.getChannelData(channel).slice(),
    );
    const request: WaveformPeaksWorkerRequest = {
      assetId,
      sampleRate: buffer.sampleRate,
      length: buffer.length,
      channelData,
    };

    this.getWorker().postMessage(
      request,
      channelData.map(channel => channel.buffer),
    );
  }

  private getWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL("../workers/waveform-peaks.worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = (event: MessageEvent<WaveformPeaksWorkerResponse>) => this.storePeaks(event.data);
    }

    return this.worker;
  }

  private storePeaks(response: WaveformPeaksWorkerResponse): void {
    if ("error" in response) {
      console.error(`Could not compute the waveform of asset ${response.assetId}: ${response.error}`);

      return;
    }

    const entry = this.entries.get(response.assetId);

    // The asset was released while the worker computed its peaks.
    if (!entry) {
      return;
    }

    this.entries.set(response.assetId, { ...entry, peaks: response.peaks });

    for (const listener of this.listeners) {
      listener();
    }
  }
}
