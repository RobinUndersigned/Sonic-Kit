import { clampNumber } from "@sonic-kit/audio-ui";
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { DEFAULT_VOLUME, MAX_VOLUME } from "../project/track-mixer";
import { FADER_THUMB_HEIGHT } from "./mixer-layout";
import { formatLevelDb, gainToDb, getLevelGain, getLevelPosition } from "./mixer-scales";

type VolumeFaderProps = {
  /** Accessible name. */
  label: string;
  /** Linear gain from 0 to {@link MAX_VOLUME}. */
  volume: number;
  onChange: (volume: number) => void;
};

const FINE_FACTOR = 0.1;
const KEY_MOVES = new Map([
  ["ArrowUp", 0.01],
  ["ArrowRight", 0.01],
  ["ArrowDown", -0.01],
  ["ArrowLeft", -0.01],
  ["PageUp", 0.1],
  ["PageDown", -0.1],
]);

/**
 * Vertical volume fader on the level scale. Dragging moves it from its current position, with Shift in fine steps,
 * and a double click returns it to 0 dB.
 */
export function VolumeFader({ label, volume, onChange }: VolumeFaderProps) {
  const dragRef = useRef<{ pointerY: number; position: number } | null>(null);
  const position = getLevelPosition(volume);

  function change(nextVolume: number) {
    if (nextVolume !== volume) {
      onChange(nextVolume);
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerY: event.clientY, position };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;

    if (!drag) {
      return;
    }

    const travel = Math.max(1, event.currentTarget.clientHeight - FADER_THUMB_HEIGHT);
    const move = ((drag.pointerY - event.clientY) / travel) * (event.shiftKey ? FINE_FACTOR : 1);

    drag.position = clampNumber(drag.position + move, 0, 1);
    drag.pointerY = event.clientY;
    change(getLevelGain(drag.position));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const move = KEY_MOVES.get(event.key);

    if (move !== undefined) {
      change(getLevelGain(position + move * (event.shiftKey ? FINE_FACTOR : 1)));
    } else if (event.key === "Home") {
      change(0);
    } else if (event.key === "End") {
      change(MAX_VOLUME);
    } else {
      return;
    }

    // Also keeps the transport shortcuts from handling Home.
    event.preventDefault();
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={MAX_VOLUME}
      aria-valuenow={volume}
      aria-valuetext={formatLevelDb(gainToDb(volume))}
      title="Drag to change the volume, double click for 0 dB"
      className="relative h-full w-5 shrink-0 cursor-ns-resize touch-none rounded outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onLostPointerCapture={() => {
        dragRef.current = null;
      }}
      onDoubleClick={() => change(DEFAULT_VOLUME)}
      onKeyDown={handleKeyDown}
    >
      <div
        className="absolute left-1/2 w-1 -translate-x-1/2 rounded-full bg-slate-700"
        style={{ top: FADER_THUMB_HEIGHT / 2, bottom: FADER_THUMB_HEIGHT / 2 }}
        aria-hidden
      />
      <div
        className="absolute inset-x-0 flex items-center justify-center rounded-sm border border-slate-300 bg-slate-200 shadow-md shadow-black/40"
        style={{
          height: FADER_THUMB_HEIGHT,
          bottom: `calc(${position} * (100% - ${FADER_THUMB_HEIGHT}px))`,
        }}
        aria-hidden
      >
        <div className="h-px w-3 bg-slate-500" />
      </div>
    </div>
  );
}
