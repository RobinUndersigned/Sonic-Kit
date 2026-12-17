import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TransportState } from "../audio/audio-engine";
import { SILENT_PEAKS, type StereoPeaks } from "../audio/peak-meter";
import { EMPTY_PROJECT } from "../project/project";
import { createProjectStore, type ProjectStore } from "../project/project-store";
import type { Track, TrackId } from "../project/project-types";
import { LevelMeterLoop, MASTER_METER, type MeterSource } from "./level-meter-loop";
import { SILENT_STEREO_METER, type StereoMeter } from "./meter-ballistics";

const DRUMS_TRACK: Track = {
  id: "track-drums",
  name: "Drums",
  clips: [],
  effects: [],
  volume: 1,
  pan: 0,
  muted: false,
  soloed: false,
};
const BASS_TRACK: Track = { ...DRUMS_TRACK, id: "track-bass", name: "Bass", volume: 0.8 };

/** Plays fixed peaks for the tracks and the master. */
class FakeEngine {
  peaks = new Map<MeterSource, StereoPeaks>();
  private state: TransportState = { isPlaying: false, position: 0 };
  private readonly listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  };

  getTransportState = (): TransportState => this.state;

  getTrackPeaks = (trackId: TrackId): StereoPeaks => this.peaks.get(trackId) ?? SILENT_PEAKS;

  getMasterPeaks = (): StereoPeaks => this.peaks.get(MASTER_METER) ?? SILENT_PEAKS;

  setPlaying(isPlaying: boolean): void {
    this.state = { ...this.state, isPlaying };
    this.listeners.forEach(listener => listener());
  }
}

describe("level-meter-loop", () => {
  let pendingFrames: Map<number, FrameRequestCallback>;
  let engine: FakeEngine;
  let store: ProjectStore;
  let loop: LevelMeterLoop;

  function runFrame(time: number): void {
    const callbacks = [...pendingFrames.values()];

    pendingFrames.clear();
    callbacks.forEach(callback => callback(time));
  }

  function collectMeters(source: MeterSource): StereoMeter[] {
    const meters: StereoMeter[] = [];

    loop.subscribe(source, meter => meters.push(meter));

    return meters;
  }

  beforeEach(() => {
    let nextFrameId = 1;

    pendingFrames = new Map();
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      pendingFrames.set(nextFrameId, callback);

      return nextFrameId++;
    });
    engine = new FakeEngine();
    store = createProjectStore();
    store.setState({ project: { ...EMPTY_PROJECT, tracks: [DRUMS_TRACK, BASS_TRACK] } });
    loop = new LevelMeterLoop(engine, store);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts a single loop when the playback starts", () => {
    expect(pendingFrames.size).toBe(0);

    engine.setPlaying(true);
    engine.setPlaying(true);

    expect(pendingFrames.size).toBe(1);
  });

  it("shows the peaks of the tracks and the master during playback", () => {
    engine.peaks.set("track-drums", [0.5, 0.45]);
    engine.peaks.set(MASTER_METER, [0.6, 0.55]);
    const drumsMeters = collectMeters("track-drums");
    const masterMeters = collectMeters(MASTER_METER);

    engine.setPlaying(true);
    runFrame(1_000);

    expect(drumsMeters).toEqual([
      SILENT_STEREO_METER,
      {
        left: { level: 0.5, peakHold: 0.5, holdTime: 1 },
        right: { level: 0.45, peakHold: 0.45, holdTime: 1 },
        maxPeak: 0.5,
      },
    ]);
    expect(masterMeters.at(-1)?.maxPeak).toBe(0.6);
    expect(pendingFrames.size).toBe(1);
  });

  it("lets the meters fall after the playback and stops once they are silent", () => {
    engine.peaks.set("track-drums", [0.5, 0.45]);
    engine.setPlaying(true);
    runFrame(1_000);
    engine.peaks.clear();
    engine.setPlaying(false);

    runFrame(1_500);

    expect(loop.getMeter("track-drums").left.level).toBeCloseTo(0.158114, 6);
    expect(pendingFrames.size).toBe(1);

    runFrame(11_500);

    expect(loop.getMeter("track-drums")).toEqual({ ...SILENT_STEREO_METER, maxPeak: 0.5 });
    expect(pendingFrames.size).toBe(0);
  });

  it("does not notify about silent tracks on every frame", () => {
    const bassMeters = collectMeters("track-bass");

    engine.setPlaying(true);
    runFrame(1_000);
    runFrame(1_016);

    expect(bassMeters).toEqual([SILENT_STEREO_METER]);
  });

  it("starts new listeners with the current meter", () => {
    engine.peaks.set("track-bass", [0.3, 0.3]);
    engine.setPlaying(true);
    runFrame(1_000);

    expect(collectMeters("track-bass")).toEqual([loop.getMeter("track-bass")]);
    expect(loop.getMeter("track-bass").left.level).toBe(0.3);
  });

  it("stops notifying removed listeners", () => {
    const drumsMeters: StereoMeter[] = [];
    const unsubscribe = loop.subscribe("track-drums", meter => drumsMeters.push(meter));

    unsubscribe();
    engine.peaks.set("track-drums", [0.5, 0.45]);
    engine.setPlaying(true);
    runFrame(1_000);

    expect(drumsMeters).toEqual([SILENT_STEREO_METER]);
  });

  it("resets the highest peak of a meter and keeps its levels", () => {
    engine.peaks.set(MASTER_METER, [1.12, 0.9]);
    engine.setPlaying(true);
    runFrame(1_000);
    const masterMeters = collectMeters(MASTER_METER);

    loop.resetMaxPeak(MASTER_METER);

    expect(masterMeters).toHaveLength(2);
    expect(masterMeters[1]).toEqual({ ...masterMeters[0], maxPeak: 0 });
  });

  it("forgets the meters of removed tracks", () => {
    engine.peaks.set("track-bass", [0.3, 0.3]);
    engine.setPlaying(true);
    runFrame(1_000);
    store.setState({ project: { ...EMPTY_PROJECT, tracks: [DRUMS_TRACK] } });

    runFrame(1_016);

    expect(loop.getMeter("track-bass")).toBe(SILENT_STEREO_METER);
  });
});
