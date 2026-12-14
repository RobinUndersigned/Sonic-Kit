import { formatTime } from "./format-time";
import { getRulerScale, getRulerTicks } from "./ruler-scale";

const LABEL_COLOR = "#cbd5e1";
const TICK_COLOR = "#64748b";
const BASELINE_COLOR = "rgba(255, 255, 255, 0.1)";
const LABEL_FONT = "11px ui-sans-serif, system-ui, sans-serif";
const LABEL_OFFSET_X = 4;
const LABEL_OFFSET_Y = 5;
// Labels reach from their tick into the following tile, which therefore also draws the labels of earlier ticks.
const MAX_LABEL_WIDTH = 64;
// Share of the ruler height covered by unlabeled ticks.
const SHORT_TICK_RATIO = 0.25;

export type RulerTileGeometry = {
  /** Time at the left edge of the tile in seconds. */
  startTime: number;
  pixelsPerSecond: number;
  /** Size of the tile in CSS pixels. */
  width: number;
  height: number;
};

/** Draws the ticks and time labels of a ruler tile. */
export function drawRuler(canvas: HTMLCanvasElement, geometry: RulerTileGeometry): void {
  const { startTime, pixelsPerSecond, width, height } = geometry;
  const pixelRatio = window.devicePixelRatio || 1;

  canvas.width = Math.max(1, Math.round(width * pixelRatio));
  canvas.height = Math.max(1, Math.round(height * pixelRatio));

  const context = canvas.getContext("2d");

  if (!context) {
    return;
  }

  const scale = getRulerScale(pixelsPerSecond);
  const ticks = getRulerTicks(scale, startTime - MAX_LABEL_WIDTH / pixelsPerSecond, startTime + width / pixelsPerSecond);
  const lineWidth = 1 / pixelRatio;

  context.scale(pixelRatio, pixelRatio);
  context.fillStyle = BASELINE_COLOR;
  context.fillRect(0, height - lineWidth, width, lineWidth);
  context.font = LABEL_FONT;
  context.textBaseline = "top";

  for (const tick of ticks) {
    // Ticks are snapped to device pixels to stay sharp.
    const x = Math.round((tick.time - startTime) * pixelsPerSecond * pixelRatio) / pixelRatio;
    const tickHeight = tick.isLabeled ? height : height * SHORT_TICK_RATIO;

    context.fillStyle = TICK_COLOR;
    context.fillRect(x, height - tickHeight, lineWidth, tickHeight);

    if (tick.isLabeled) {
      context.fillStyle = LABEL_COLOR;
      context.fillText(formatTime(tick.time, scale.fractionDigits), x + LABEL_OFFSET_X, LABEL_OFFSET_Y);
    }
  }
}
