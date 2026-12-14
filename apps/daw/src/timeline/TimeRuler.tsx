import { memo, useLayoutEffect, useRef, type PointerEvent, type Ref } from "react";
import { drawRuler } from "./draw-ruler";
import { TILE_WIDTH } from "./tile-range";
import { RULER_HEIGHT } from "./timeline-layout";
import { useTimelineView, useVisibleTiles } from "./timeline-view-store";

type TimeRulerProps = {
  /** Width of the lanes in pixels. */
  width: number;
  onSeek: (time: number) => void;
  /** Receives the playhead marker, which the timeline moves during playback. */
  playheadRef: Ref<HTMLDivElement>;
};

/** Time scale above the lanes. Clicking or dragging moves the playhead. */
export function TimeRuler({ width, onSeek, playheadRef }: TimeRulerProps) {
  const pixelsPerSecond = useTimelineView(view => view.pixelsPerSecond);
  const { first, end } = useVisibleTiles(0, width);
  const tiles = [];

  for (let index = first; index < end; index++) {
    const left = index * TILE_WIDTH;

    tiles.push(
      <RulerTile key={index} left={left} width={Math.min(TILE_WIDTH, width - left)} pixelsPerSecond={pixelsPerSecond} />,
    );
  }

  function seekToPointer(event: PointerEvent<HTMLDivElement>) {
    onSeek((event.clientX - event.currentTarget.getBoundingClientRect().left) / pixelsPerSecond);
  }

  return (
    <div
      className="relative shrink-0 cursor-pointer touch-none select-none"
      style={{ width }}
      onPointerDown={event => {
        if (event.button !== 0) {
          return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);
        seekToPointer(event);
      }}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          seekToPointer(event);
        }
      }}
    >
      {tiles}
      <div ref={playheadRef} className="pointer-events-none absolute inset-y-0 left-0 z-10">
        <div className="absolute inset-y-0 w-px bg-amber-300" />
        <div className="absolute top-0 -left-[5px] size-0 border-x-[5px] border-t-8 border-x-transparent border-t-amber-300" />
      </div>
    </div>
  );
}

type RulerTileProps = {
  /** Position of the tile in the lanes in pixels. */
  left: number;
  width: number;
  pixelsPerSecond: number;
};

const RulerTile = memo(function RulerTile({ left, width, pixelsPerSecond }: RulerTileProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    if (canvasRef.current) {
      drawRuler(canvasRef.current, { startTime: left / pixelsPerSecond, pixelsPerSecond, width, height: RULER_HEIGHT });
    }
  }, [left, pixelsPerSecond, width]);

  return <canvas ref={canvasRef} className="absolute top-0" style={{ left, width, height: RULER_HEIGHT }} />;
});
