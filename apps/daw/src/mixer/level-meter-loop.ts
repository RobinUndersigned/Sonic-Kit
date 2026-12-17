import type { AudioEngine } from "../audio/audio-engine";
import type { StereoPeaks } from "../audio/peak-meter";
import type { ProjectStore } from "../project/project-store";
import type { TrackId } from "../project/project-types";
import { advanceStereoMeter, isStereoMeterAtRest, SILENT_STEREO_METER, type StereoMeter } from "./meter-ballistics";

/** Source of the master meter, next to the track identifiers. */
export const MASTER_METER = Symbol("master meter");

/** Track or master whose signal a meter shows. */
export type MeterSource = TrackId | typeof MASTER_METER;

export type MeterListener = (meter: StereoMeter) => void;

type MeterEngine = Pick<AudioEngine, "subscribe" | "getTransportState" | "getTrackPeaks" | "getMasterPeaks">;

/**
 * Animates the level meters of all tracks and the master in one animation frame loop. The loop runs during playback
 * and afterwards until every meter has fallen to silence. Listeners get every change, so meters can update the DOM
 * directly instead of rendering React components on every frame.
 */
export class LevelMeterLoop {
  private readonly engine: MeterEngine;
  private readonly store: Pick<ProjectStore, "getState">;
  private readonly meters = new Map<MeterSource, StereoMeter>();
  private readonly listeners = new Map<MeterSource, Set<MeterListener>>();
  private frame: number | null = null;
  /** Time of the previous frame, `null` before the first frame of a loop. */
  private previousTime: number | null = null;

  constructor(engine: MeterEngine, store: Pick<ProjectStore, "getState">) {
    this.engine = engine;
    this.store = store;
    engine.subscribe(() => {
      if (engine.getTransportState().isPlaying) {
        this.start();
      }
    });
  }

  /**
   * Calls the listener with the current meter of the source and then with every change.
   *
   * @returns Function that removes the listener.
   */
  subscribe(source: MeterSource, listener: MeterListener): () => void {
    const sourceListeners = this.listeners.get(source) ?? new Set();

    sourceListeners.add(listener);
    this.listeners.set(source, sourceListeners);
    listener(this.getMeter(source));

    return () => {
      sourceListeners.delete(listener);

      if (sourceListeners.size === 0 && this.listeners.get(source) === sourceListeners) {
        this.listeners.delete(source);
      }
    };
  }

  /** @returns Current meter of the source, silence for sources without signal so far. */
  getMeter(source: MeterSource): StereoMeter {
    return this.meters.get(source) ?? SILENT_STEREO_METER;
  }

  /** Forgets the highest peak of a meter, for example to watch for new overloads. */
  resetMaxPeak(source: MeterSource): void {
    const meter = this.getMeter(source);

    if (meter.maxPeak > 0) {
      this.setMeter(source, { ...meter, maxPeak: 0 });
    }
  }

  private start(): void {
    if (this.frame === null) {
      this.previousTime = null;
      this.frame = requestAnimationFrame(this.animate);
    }
  }

  private animate = (time: number): void => {
    const elapsedSeconds = this.previousTime === null ? 0 : Math.max(0, (time - this.previousTime) / 1000);
    const trackIds = new Set(this.store.getState().project.tracks.map(track => track.id));
    let isAtRest = this.advanceMeter(MASTER_METER, this.engine.getMasterPeaks(), elapsedSeconds);

    for (const trackId of trackIds) {
      isAtRest = this.advanceMeter(trackId, this.engine.getTrackPeaks(trackId), elapsedSeconds) && isAtRest;
    }

    for (const source of this.meters.keys()) {
      if (source !== MASTER_METER && !trackIds.has(source)) {
        this.meters.delete(source);
      }
    }

    this.previousTime = time;
    this.frame = this.engine.getTransportState().isPlaying || !isAtRest ? requestAnimationFrame(this.animate) : null;
  };

  /** @returns Whether the meter is at rest after the frame. */
  private advanceMeter(source: MeterSource, peaks: StereoPeaks, elapsedSeconds: number): boolean {
    const previousMeter = this.getMeter(source);
    const meter = advanceStereoMeter(previousMeter, peaks, elapsedSeconds);
    const isAtRest = isStereoMeterAtRest(meter);

    // Silent tracks would otherwise update their meters with the same values on every frame of the playback.
    if (!isAtRest || !isStereoMeterAtRest(previousMeter) || meter.maxPeak !== previousMeter.maxPeak) {
      this.setMeter(source, meter);
    }

    return isAtRest;
  }

  private setMeter(source: MeterSource, meter: StereoMeter): void {
    this.meters.set(source, meter);

    for (const listener of this.listeners.get(source) ?? []) {
      listener(meter);
    }
  }
}
