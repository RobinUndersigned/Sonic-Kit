import { readWaveformColumns, type WaveformPeaks } from "@sonic-kit/audio-core";

const WAVEFORM_COLOR = "rgba(103, 232, 249, 0.85)";

export type WaveformTileGeometry = {
  /** Asset time at the left edge of the tile in seconds. */
  startTime: number;
  pixelsPerSecond: number;
  /** Size of the tile in CSS pixels. */
  width: number;
  height: number;
};

/** Draws the waveform section of a tile with one column per device pixel. */
export function drawWaveform(canvas: HTMLCanvasElement, peaks: WaveformPeaks, geometry: WaveformTileGeometry): void {
  const pixelRatio = window.devicePixelRatio || 1;

  canvas.width = Math.max(1, Math.round(geometry.width * pixelRatio));
  canvas.height = Math.max(1, Math.round(geometry.height * pixelRatio));

  const context = canvas.getContext("2d");

  if (!context) {
    return;
  }

  const framesPerColumn = peaks.sampleRate / (geometry.pixelsPerSecond * pixelRatio);
  const { min, max } = readWaveformColumns(peaks, geometry.startTime * peaks.sampleRate, framesPerColumn, canvas.width);
  const middle = canvas.height / 2;

  context.fillStyle = WAVEFORM_COLOR;
  context.beginPath();

  for (let column = 0; column < canvas.width; column++) {
    if (Number.isNaN(min[column])) {
      continue;
    }

    // Samples beyond full scale are drawn at the tile edge.
    const top = middle * (1 - Math.min(1, max[column]));
    const bottom = middle * (1 - Math.max(-1, min[column]));

    // Silence remains visible as a line of one device pixel.
    context.rect(column, top, 1, Math.max(1, bottom - top));
  }

  context.fill();
}
