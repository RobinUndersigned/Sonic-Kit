import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { filterTypeUsesGain, getEightBandEqResponseDb } from "@sonic-kit/audio-core";
import { ResponseChartGrid } from "./ResponseChartGrid.tsx";
import {
  createResponseChartFrame,
  dbToUnclampedY,
  dbToY,
  frequencyToX,
  getChartFrequency,
  RESPONSE_CHART_MIN_FREQUENCY,
  RESPONSE_CHART_PLOT_RADIUS,
  xToFrequency,
  yToDb,
  type ResponseChartFrame,
} from "./response-chart";
import {
  describeEqBand,
  getEqBandColor,
  limitEqFrequency,
  limitEqGainDb,
  type EqBandSettings,
} from "./eight-band-eq-ui";
import { clampNumber } from "../utils/scale-math";

type EqResponseChartProps = {
  enabled: boolean;
  bands: readonly EqBandSettings[];
  outputGainDb: number;
  sampleRate: number;
  selectedBandIndex: number;
  onSelectBand: (index: number) => void;
  onBandChange: (index: number, changes: Partial<EqBandSettings>) => void;
};

type BandNode = {
  index: number;
  band: EqBandSettings;
  color: string;
  x: number;
  y: number;
};

const CHART_WIDTH = 720;
const CHART_HEIGHT = 260;
const CURVE_SAMPLES = 256;
const NODE_RADIUS = 9;
const TOTAL_CURVE_COLOR = "#c4b5fd";
const BYPASSED_CURVE_COLOR = "#64748b";
const NODE_LABEL_COLOR = "#020617";
const DISABLED_NODE_FILL = "#0f172a";
const SEMITONE_FACTOR = Math.pow(2, 1 / 12);
const KEYBOARD_GAIN_STEP_DB = 0.5;

/**
 * Frequency response of the eight-band EQ with draggable band nodes.
 * Dragging moves the frequency horizontally and, for bells and shelves, the gain vertically.
 */
export function EqResponseChart({
  enabled,
  bands,
  outputGainDb,
  sampleRate,
  selectedBandIndex,
  onSelectBand,
  onBandChange,
}: EqResponseChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const plotClipPathId = `eq-response-plot-${useId().replace(/[^\w-]/g, "")}`;
  const [draggedBandIndex, setDraggedBandIndex] = useState<number | null>(null);

  const frame = createResponseChartFrame(CHART_WIDTH, CHART_HEIGHT, sampleRate);
  const frequencies = getCurveFrequencies(frame, bands);
  const zeroDbY = dbToY(frame, 0);

  const totalResponse = frequencies.map(frequency =>
    enabled ? getEightBandEqResponseDb({ bands, outputGainDb }, frequency, frame.sampleRate) : 0,
  );
  const bandCurves = enabled
    ? bands.flatMap((band, index) =>
        band.enabled
          ? [{
              index,
              color: getEqBandColor(index),
              usesGain: filterTypeUsesGain(band.type),
              response: frequencies.map(frequency =>
                getEightBandEqResponseDb({ bands: [band] }, frequency, frame.sampleRate),
              ),
            }]
          : [],
      )
    : [];
  const orderedBandCurves = [
    ...bandCurves.filter(curve => curve.index !== selectedBandIndex),
    ...bandCurves.filter(curve => curve.index === selectedBandIndex),
  ];

  const nodes: BandNode[] = bands.map((band, index) => ({
    index,
    band,
    color: getEqBandColor(index),
    x: frequencyToX(
      frame,
      clampNumber(band.frequency, RESPONSE_CHART_MIN_FREQUENCY, frame.maxFrequency),
    ),
    y: dbToY(frame, filterTypeUsesGain(band.type) ? band.gainDb : 0),
  }));
  const selectedNode = nodes[selectedBandIndex];
  const selectedBand = bands[selectedBandIndex];

  function handleNodePointerDown(event: PointerEvent<SVGGElement>, index: number) {
    if (!enabled || event.button !== 0) return;

    onSelectBand(index);
    svgRef.current?.setPointerCapture(event.pointerId);
    setDraggedBandIndex(index);
  }

  function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
    if (draggedBandIndex === null) return;

    const point = toChartPoint(event.currentTarget, event.clientX, event.clientY);
    if (!point) return;

    const band = bands[draggedBandIndex];
    const frequency = limitEqFrequency(xToFrequency(frame, point.x));

    onBandChange(
      draggedBandIndex,
      filterTypeUsesGain(band.type)
        ? { frequency, gainDb: limitEqGainDb(yToDb(frame, point.y)) }
        : { frequency },
    );
  }

  function handlePointerEnd(event: PointerEvent<SVGSVGElement>) {
    if (draggedBandIndex === null) return;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDraggedBandIndex(null);
  }

  function handleNodeKeyDown(event: KeyboardEvent<SVGGElement>, index: number) {
    if (!enabled) return;

    const band = bands[index];
    const usesGain = filterTypeUsesGain(band.type);

    switch (event.key) {
      case "Enter":
      case " ":
        onSelectBand(index);
        break;
      case "ArrowLeft":
        onBandChange(index, { frequency: limitEqFrequency(band.frequency / SEMITONE_FACTOR) });
        break;
      case "ArrowRight":
        onBandChange(index, { frequency: limitEqFrequency(band.frequency * SEMITONE_FACTOR) });
        break;
      case "ArrowUp":
        if (!usesGain) return;
        onBandChange(index, { gainDb: limitEqGainDb(band.gainDb + KEYBOARD_GAIN_STEP_DB) });
        break;
      case "ArrowDown":
        if (!usesGain) return;
        onBandChange(index, { gainDb: limitEqGainDb(band.gainDb - KEYBOARD_GAIN_STEP_DB) });
        break;
      default:
        return;
    }

    event.preventDefault();
  }

  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
        <span>EQ response</span>
        {selectedBand && (
          <span className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: getEqBandColor(selectedBandIndex) }}
            />
            Band {selectedBandIndex + 1} - {describeEqBand(selectedBand)}
            {selectedBand.enabled ? "" : " (off)"}
          </span>
        )}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${frame.width} ${frame.height}`}
        className="h-56 w-full touch-none select-none"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <defs>
          <clipPath id={plotClipPathId}>
            <rect
              x={frame.padding}
              y={frame.padding}
              width={frame.innerWidth}
              height={frame.innerHeight}
              rx={RESPONSE_CHART_PLOT_RADIUS}
            />
          </clipPath>
        </defs>

        <ResponseChartGrid frame={frame} />

        <g clipPath={`url(#${plotClipPathId})`} className="pointer-events-none">
          {orderedBandCurves.map(curve => {
            const isSelected = curve.index === selectedBandIndex;

            return (
              <g key={curve.index}>
                {/* Cut and notch bands attenuate towards -inf dB, so a fill would cover their whole stop band. */}
                {isSelected && curve.usesGain && (
                  <path
                    d={toAreaPath(frame, frequencies, curve.response, zeroDbY)}
                    fill={curve.color}
                    fillOpacity={0.14}
                  />
                )}
                <path
                  d={toLinePath(frame, frequencies, curve.response)}
                  fill="none"
                  stroke={curve.color}
                  strokeOpacity={isSelected ? 0.95 : 0.45}
                  strokeWidth={isSelected ? 2 : 1}
                />
              </g>
            );
          })}

          <path
            d={toLinePath(frame, frequencies, totalResponse)}
            fill="none"
            stroke={enabled ? TOTAL_CURVE_COLOR : BYPASSED_CURVE_COLOR}
            strokeWidth={2.5}
          />
        </g>

        {nodes.map(node => (
          <g
            key={node.index}
            role="button"
            tabIndex={enabled ? 0 : -1}
            aria-label={`Band ${node.index + 1}: ${describeEqBand(node.band)}${node.band.enabled ? "" : " (off)"}. Drag or use the arrow keys to adjust.`}
            className={draggedBandIndex === node.index ? "cursor-grabbing" : "cursor-grab"}
            onPointerDown={event => handleNodePointerDown(event, node.index)}
            onFocus={() => onSelectBand(node.index)}
            onKeyDown={event => handleNodeKeyDown(event, node.index)}
          >
            <BandNodeShape node={node} />
          </g>
        ))}

        {selectedNode && (
          <g className="pointer-events-none">
            <circle
              cx={selectedNode.x}
              cy={selectedNode.y}
              r={NODE_RADIUS + 4}
              fill="none"
              stroke="#ffffff"
              strokeWidth={2}
            />
            <BandNodeShape node={selectedNode} />
          </g>
        )}
      </svg>
    </div>
  );
}

function BandNodeShape({ node }: { node: BandNode }) {
  const { band, color, x, y } = node;

  return (
    <>
      <circle
        cx={x}
        cy={y}
        r={NODE_RADIUS}
        fill={band.enabled ? color : DISABLED_NODE_FILL}
        stroke={band.enabled ? NODE_LABEL_COLOR : color}
        strokeWidth={band.enabled ? 1.5 : 2}
        strokeDasharray={band.enabled ? undefined : "3 2"}
      />
      <text
        x={x}
        y={y}
        textAnchor="middle"
        dominantBaseline="central"
        fill={band.enabled ? NODE_LABEL_COLOR : color}
        className="pointer-events-none text-[10px] font-bold"
      >
        {node.index + 1}
      </text>
    </>
  );
}

/**
 * Logarithmically spaced chart frequencies plus the band frequencies, so narrow notches and peaks reach their full depth.
 */
function getCurveFrequencies(frame: ResponseChartFrame, bands: readonly EqBandSettings[]): number[] {
  const gridFrequencies = Array.from({ length: CURVE_SAMPLES }, (_, index) =>
    getChartFrequency(frame, index / (CURVE_SAMPLES - 1)),
  );
  const bandFrequencies = bands
    .filter(
      band =>
        band.enabled &&
        band.frequency > RESPONSE_CHART_MIN_FREQUENCY &&
        band.frequency < frame.maxFrequency,
    )
    .map(band => band.frequency);

  return [...gridFrequencies, ...bandFrequencies].sort((first, second) => first - second);
}

function toLinePath(
  frame: ResponseChartFrame,
  frequencies: readonly number[],
  responseDb: readonly number[],
): string {
  return frequencies
    .map((frequency, index) => {
      const x = frequencyToX(frame, frequency).toFixed(2);
      const y = dbToUnclampedY(frame, responseDb[index]).toFixed(2);

      return `${index === 0 ? "M" : "L"}${x},${y}`;
    })
    .join(" ");
}

function toAreaPath(
  frame: ResponseChartFrame,
  frequencies: readonly number[],
  responseDb: readonly number[],
  baselineY: number,
): string {
  const firstX = frequencyToX(frame, frequencies[0]).toFixed(2);
  const lastX = frequencyToX(frame, frequencies[frequencies.length - 1]).toFixed(2);
  const y = baselineY.toFixed(2);

  return `${toLinePath(frame, frequencies, responseDb)} L${lastX},${y} L${firstX},${y} Z`;
}

function toChartPoint(svg: SVGSVGElement, clientX: number, clientY: number): DOMPoint | null {
  const matrix = svg.getScreenCTM();

  return matrix ? new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse()) : null;
}
