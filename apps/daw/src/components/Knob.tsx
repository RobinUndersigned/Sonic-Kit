import { clampNumber, EditableValue } from "@sonic-kit/audio-ui";
import { useId, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { getKnobPosition, getKnobValue, turnKnob, type KnobRange } from "./knob-scale";

type KnobProps = {
  label: string;
  value: number;
  range: KnobRange;
  /** Value that a double click on the knob restores. */
  defaultValue: number;
  formatter: (value: number) => string;
  disabled?: boolean;
  /** Color of the value arc. */
  color?: string;
  onChange: (value: number) => void;
};

const SIZE = 40;
const CENTER = SIZE / 2;
const ARC_RADIUS = 17;
const START_ANGLE = -135;
const SWEEP_ANGLE = 270;
// Vertical pointer movement in pixels that turns the knob over its whole travel.
const DRAG_DISTANCE = 160;
const FINE_FACTOR = 0.1;
const KEY_TURNS = new Map([
  ["ArrowUp", 0.01],
  ["ArrowRight", 0.01],
  ["ArrowDown", -0.01],
  ["ArrowLeft", -0.01],
  ["PageUp", 0.1],
  ["PageDown", -0.1],
]);
const DEFAULT_COLOR = "#67e8f9";

/**
 * Rotary control. Dragging up or down turns it, with Shift in fine steps, and a double click restores the default
 * value. The value below the knob can be typed after a double click.
 */
export function Knob({
  label,
  value,
  range,
  defaultValue,
  formatter,
  disabled = false,
  color = DEFAULT_COLOR,
  onChange,
}: KnobProps) {
  const labelId = useId();
  const dragRef = useRef<{ pointerY: number; position: number } | null>(null);
  const position = getKnobPosition(value, range);
  // Ranges around 0, like gains, show their value as a deviation from 0.
  const originPosition = range.min < 0 && range.max > 0 ? getKnobPosition(0, range) : 0;
  const angle = toAngle(position);
  const needleStart = getPoint(angle, 4);
  const needleEnd = getPoint(angle, 11);

  function change(nextValue: number) {
    if (nextValue !== value) {
      onChange(nextValue);
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (disabled || event.button !== 0) {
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

    // Accumulates the unrounded position, so the rounding to the step does not swallow slow drags.
    const turn = ((drag.pointerY - event.clientY) / DRAG_DISTANCE) * (event.shiftKey ? FINE_FACTOR : 1);

    drag.position = clampNumber(drag.position + turn, 0, 1);
    drag.pointerY = event.clientY;
    change(getKnobValue(drag.position, range));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) {
      return;
    }

    const turn = KEY_TURNS.get(event.key);

    if (turn !== undefined) {
      change(turnKnob(value, turn * (event.shiftKey ? FINE_FACTOR : 1), range));
    } else if (event.key === "Home") {
      change(range.min);
    } else if (event.key === "End") {
      change(range.max);
    } else {
      return;
    }

    // Also keeps the transport shortcuts from handling Home.
    event.preventDefault();
  }

  return (
    <div className={`flex w-16 flex-col items-center gap-1 ${disabled ? "opacity-40" : ""}`}>
      <span id={labelId} className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </span>
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-labelledby={labelId}
        aria-valuemin={range.min}
        aria-valuemax={range.max}
        aria-valuenow={value}
        aria-valuetext={formatter(value)}
        aria-disabled={disabled}
        className={`size-10 touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
          disabled ? "" : "cursor-ns-resize"
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onLostPointerCapture={() => {
          dragRef.current = null;
        }}
        onDoubleClick={() => !disabled && change(defaultValue)}
        onKeyDown={handleKeyDown}
      >
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-full" aria-hidden>
          <path
            d={createArcPath(START_ANGLE, START_ANGLE + SWEEP_ANGLE)}
            fill="none"
            className="stroke-slate-700"
            strokeWidth={3}
            strokeLinecap="round"
          />
          {position !== originPosition && (
            <path
              d={createArcPath(toAngle(originPosition), angle)}
              fill="none"
              stroke={color}
              strokeWidth={3}
              strokeLinecap="round"
            />
          )}
          <circle cx={CENTER} cy={CENTER} r={12} className="fill-slate-800 stroke-slate-600" />
          <line
            x1={needleStart.x}
            y1={needleStart.y}
            x2={needleEnd.x}
            y2={needleEnd.y}
            className="stroke-slate-100"
            strokeWidth={2}
            strokeLinecap="round"
          />
        </svg>
      </div>
      {disabled ? (
        <span className="whitespace-nowrap px-2 py-1 text-xs text-slate-400">{formatter(value)}</span>
      ) : (
        <EditableValue
          value={value}
          min={range.min}
          max={range.max}
          step={range.step}
          formatter={formatter}
          onCommit={change}
        />
      )}
    </div>
  );
}

/** Angle in degrees, clockwise from the top. */
function toAngle(position: number): number {
  return START_ANGLE + position * SWEEP_ANGLE;
}

function getPoint(angle: number, radius: number): { x: number; y: number } {
  const radians = (angle * Math.PI) / 180;

  return { x: CENTER + radius * Math.sin(radians), y: CENTER - radius * Math.cos(radians) };
}

function createArcPath(firstAngle: number, secondAngle: number): string {
  const startAngle = Math.min(firstAngle, secondAngle);
  const endAngle = Math.max(firstAngle, secondAngle);
  const start = getPoint(startAngle, ARC_RADIUS);
  const end = getPoint(endAngle, ARC_RADIUS);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  return `M${start.x.toFixed(2)},${start.y.toFixed(2)} A${ARC_RADIUS},${ARC_RADIUS} 0 ${largeArc} 1 ${end.x.toFixed(2)},${end.y.toFixed(2)}`;
}
