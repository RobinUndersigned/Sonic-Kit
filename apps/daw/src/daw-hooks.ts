import type { WaveformPeaks } from "@sonic-kit/audio-core";
import { createContext, useContext, useLayoutEffect, useSyncExternalStore } from "react";
import { useStore } from "zustand";
import type { EffectsStatus, TransportState } from "./audio/audio-engine";
import type { Daw } from "./daw";
import type { MeterListener, MeterSource } from "./mixer/level-meter-loop";
import type { AssetId, Project } from "./project/project-types";

export const DawContext = createContext<Daw | null>(null);

export function useDaw(): Daw {
  const daw = useContext(DawContext);

  if (!daw) {
    throw new Error("useDaw must be used inside a DawContext provider.");
  }

  return daw;
}

export function useProject(): Project {
  return useStore(useDaw().store, state => state.project);
}

export function useTransportState(): TransportState {
  const { engine } = useDaw();

  return useSyncExternalStore(engine.subscribe, engine.getTransportState);
}

export function useEffectsStatus(): EffectsStatus {
  const { engine } = useDaw();

  return useSyncExternalStore(engine.subscribe, engine.getEffectsStatus);
}

/** @returns Peaks of the asset, or `null` while they are computed. */
export function useWaveformPeaks(assetId: AssetId): WaveformPeaks | null {
  const { assets } = useDaw();

  return useSyncExternalStore(assets.subscribe, () => assets.getPeaks(assetId));
}

/**
 * Calls `update` with the transport position after every transport change and on every animation frame during
 * playback. Components use it to move the playhead without re-rendering on every frame.
 *
 * @param update Memoized callback, a new callback runs the update again.
 */
export function usePlaybackPosition(update: (position: number) => void): void {
  const { engine } = useDaw();
  const transport = useTransportState();

  useLayoutEffect(() => {
    update(engine.getPosition());

    if (!transport.isPlaying) {
      return;
    }

    let frame = requestAnimationFrame(function animate() {
      update(engine.getPosition());
      frame = requestAnimationFrame(animate);
    });

    return () => cancelAnimationFrame(frame);
  }, [engine, transport, update]);
}

/**
 * Calls `update` with the meter of a track or the master right away and then with every change. Meters use it to
 * update the DOM on every animation frame without re-rendering.
 *
 * @param update Memoized callback, a new callback subscribes again.
 */
export function useLevelMeter(source: MeterSource, update: MeterListener): void {
  const { meters } = useDaw();

  useLayoutEffect(() => meters.subscribe(source, update), [meters, source, update]);
}
