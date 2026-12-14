import type { WaveformPeaks } from "@sonic-kit/audio-core";
import { memo, useLayoutEffect, useRef } from "react";
import { useWaveformPeaks } from "../daw-hooks";
import type { Clip } from "../project/project-types";
import { drawWaveform } from "./draw-waveform";
import { TILE_WIDTH } from "./tile-range";
import { CLIP_HEIGHT, CLIP_INSET, TRACK_HEADER_WIDTH } from "./timeline-layout";
import { useVisibleTiles } from "./timeline-view-store";

type ClipViewProps = {
  clip: Clip;
  name: string;
  pixelsPerSecond: number;
};

export const ClipView = memo(function ClipView({ clip, name, pixelsPerSecond }: ClipViewProps) {
  const peaks = useWaveformPeaks(clip.assetId);
  const left = clip.start * pixelsPerSecond;
  const width = clip.duration * pixelsPerSecond;

  return (
    <div
      className="absolute overflow-clip rounded-md bg-cyan-400/10 outline-1 -outline-offset-1 outline-cyan-300/40"
      style={{ left, width, top: CLIP_INSET, height: CLIP_HEIGHT }}
    >
      {peaks && <WaveformTiles clip={clip} peaks={peaks} left={left} width={width} pixelsPerSecond={pixelsPerSecond} />}
      {/* Sticks next to the track headers, so that the name stays visible while the clip start is scrolled away. */}
      <div
        className="sticky w-fit max-w-full truncate rounded-br-md bg-slate-950/60 px-2 py-0.5 text-xs text-cyan-50"
        style={{ left: TRACK_HEADER_WIDTH }}
      >
        {peaks ? name : `${name} · analyzing…`}
      </div>
    </div>
  );
});

type WaveformTilesProps = {
  clip: Clip;
  peaks: WaveformPeaks;
  /** Position of the clip in the lanes in pixels. */
  left: number;
  width: number;
  pixelsPerSecond: number;
};

function WaveformTiles({ clip, peaks, left, width, pixelsPerSecond }: WaveformTilesProps) {
  const { first, end } = useVisibleTiles(left, width);
  const tiles = [];

  for (let index = first; index < end; index++) {
    const tileLeft = index * TILE_WIDTH;

    tiles.push(
      <WaveformTile
        key={index}
        peaks={peaks}
        left={tileLeft}
        width={Math.min(TILE_WIDTH, width - tileLeft)}
        startTime={clip.offset + tileLeft / pixelsPerSecond}
        pixelsPerSecond={pixelsPerSecond}
      />,
    );
  }

  return <>{tiles}</>;
}

type WaveformTileProps = {
  peaks: WaveformPeaks;
  /** Position of the tile in the clip in pixels. */
  left: number;
  width: number;
  /** Asset time at the left edge of the tile in seconds. */
  startTime: number;
  pixelsPerSecond: number;
};

const WaveformTile = memo(function WaveformTile({ peaks, left, width, startTime, pixelsPerSecond }: WaveformTileProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    if (canvasRef.current) {
      drawWaveform(canvasRef.current, peaks, { startTime, pixelsPerSecond, width, height: CLIP_HEIGHT });
    }
  }, [peaks, startTime, pixelsPerSecond, width]);

  return <canvas ref={canvasRef} className="absolute top-0" style={{ left, width, height: CLIP_HEIGHT }} />;
});
