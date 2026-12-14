import type { AudioData } from "./types";

const DEFAULT_FRAMES_PER_PEAK = 32;
// Every level summarizes this many peaks of the previous level.
const LEVEL_FACTOR = 2;

export type WaveformPeakLevel = {
  /** Number of sample frames summarized by one peak. The last peak may cover fewer frames. */
  framesPerPeak: number;
  /** Lowest sample of every peak across all channels. */
  min: Float32Array<ArrayBuffer>;
  /** Highest sample of every peak across all channels. */
  max: Float32Array<ArrayBuffer>;
};

export type WaveformPeaks = {
  sampleRate: number;
  /** Number of sample frames of the analyzed audio. */
  length: number;
  /** Levels from the most detailed one down to a single peak, each with twice the frames per peak. */
  levels: [WaveformPeakLevel, ...WaveformPeakLevel[]];
};

export type WaveformPeaksOptions = {
  /** Frames per peak of the most detailed level. Defaults to 32. */
  framesPerPeak?: number;
};

export type WaveformColumns = {
  /** Lowest sample per column, `NaN` for columns outside the audio. */
  min: Float32Array<ArrayBuffer>;
  /** Highest sample per column, `NaN` for columns outside the audio. */
  max: Float32Array<ArrayBuffer>;
};

/**
 * Summarizes audio for waveform displays: every peak holds the lowest and the highest sample of a range of frames,
 * across all channels. Coarser levels let displays read a zoomed-out waveform without visiting every sample.
 *
 * @param audio Audio to summarize.
 * @param options Frames per peak of the most detailed level.
 * @returns Peaks of all levels. Empty audio has a single level without peaks.
 * @throws RangeError If the frames per peak are not a positive integer.
 */
export function computeWaveformPeaks(audio: AudioData, options: WaveformPeaksOptions = {}): WaveformPeaks {
  const framesPerPeak = options.framesPerPeak ?? DEFAULT_FRAMES_PER_PEAK;

  if (!Number.isInteger(framesPerPeak) || framesPerPeak <= 0) {
    throw new RangeError(`Frames per peak must be a positive integer, but was ${framesPerPeak}.`);
  }

  const levels: WaveformPeaks["levels"] = [createDetailedLevel(audio, framesPerPeak)];
  let coarsestLevel = levels[0];

  while (coarsestLevel.min.length > 1) {
    coarsestLevel = createCoarserLevel(coarsestLevel);
    levels.push(coarsestLevel);
  }

  return { sampleRate: audio.sampleRate, length: audio.length, levels };
}

/**
 * Reads the lowest and the highest sample for consecutive columns, for example the pixel columns of a waveform
 * display. Column `i` covers the frames from `startFrame + i * framesPerColumn` up to the start of the next column.
 * The values come from the coarsest level whose peaks are not wider than a column, with the column borders rounded
 * outward to whole peaks of that level.
 *
 * @param peaks Peaks created by {@link computeWaveformPeaks}.
 * @param startFrame Start of the first column in frames, may be fractional or negative.
 * @param framesPerColumn Width of a column in frames, may be fractional.
 * @param columnCount Number of columns to read.
 * @returns Lowest and highest sample per column.
 * @throws RangeError If the start frame is not finite, the frames per column are not a positive finite number or the
 * column count is not a non-negative integer.
 */
export function readWaveformColumns(
  peaks: WaveformPeaks,
  startFrame: number,
  framesPerColumn: number,
  columnCount: number,
): WaveformColumns {
  validateColumnParameters(startFrame, framesPerColumn, columnCount);

  const level = selectLevel(peaks.levels, framesPerColumn);
  const min = new Float32Array(columnCount).fill(Number.NaN);
  const max = new Float32Array(columnCount).fill(Number.NaN);

  for (let column = 0; column < columnCount; column++) {
    const columnStart = Math.max(0, startFrame + column * framesPerColumn);
    const columnEnd = Math.min(peaks.length, startFrame + (column + 1) * framesPerColumn);

    if (columnEnd <= columnStart) continue;

    const firstPeak = Math.floor(columnStart / level.framesPerPeak);
    const endPeak = Math.max(firstPeak + 1, Math.ceil(columnEnd / level.framesPerPeak));
    let columnMin = level.min[firstPeak];
    let columnMax = level.max[firstPeak];

    for (let peak = firstPeak + 1; peak < endPeak; peak++) {
      columnMin = Math.min(columnMin, level.min[peak]);
      columnMax = Math.max(columnMax, level.max[peak]);
    }

    min[column] = columnMin;
    max[column] = columnMax;
  }

  return { min, max };
}

function createDetailedLevel(audio: AudioData, framesPerPeak: number): WaveformPeakLevel {
  const peakCount = Math.ceil(audio.length / framesPerPeak);
  const min = new Float32Array(peakCount);
  const max = new Float32Array(peakCount);

  if (audio.channelData.length === 0) {
    return { framesPerPeak, min, max };
  }

  min.fill(Number.POSITIVE_INFINITY);
  max.fill(Number.NEGATIVE_INFINITY);

  for (const channel of audio.channelData) {
    for (let peak = 0; peak < peakCount; peak++) {
      const end = Math.min((peak + 1) * framesPerPeak, audio.length);
      let peakMin = min[peak];
      let peakMax = max[peak];

      for (let frame = peak * framesPerPeak; frame < end; frame++) {
        const sample = channel[frame];

        if (sample < peakMin) peakMin = sample;
        if (sample > peakMax) peakMax = sample;
      }

      min[peak] = peakMin;
      max[peak] = peakMax;
    }
  }

  return { framesPerPeak, min, max };
}

function createCoarserLevel(level: WaveformPeakLevel): WaveformPeakLevel {
  const peakCount = Math.ceil(level.min.length / LEVEL_FACTOR);
  const min = new Float32Array(peakCount);
  const max = new Float32Array(peakCount);

  for (let peak = 0; peak < peakCount; peak++) {
    const firstSourcePeak = peak * LEVEL_FACTOR;
    const endSourcePeak = Math.min(firstSourcePeak + LEVEL_FACTOR, level.min.length);
    let peakMin = level.min[firstSourcePeak];
    let peakMax = level.max[firstSourcePeak];

    for (let sourcePeak = firstSourcePeak + 1; sourcePeak < endSourcePeak; sourcePeak++) {
      peakMin = Math.min(peakMin, level.min[sourcePeak]);
      peakMax = Math.max(peakMax, level.max[sourcePeak]);
    }

    min[peak] = peakMin;
    max[peak] = peakMax;
  }

  return { framesPerPeak: level.framesPerPeak * LEVEL_FACTOR, min, max };
}

function selectLevel(levels: WaveformPeaks["levels"], framesPerColumn: number): WaveformPeakLevel {
  let selectedLevel = levels[0];

  for (const level of levels) {
    if (level.framesPerPeak > framesPerColumn) break;
    selectedLevel = level;
  }

  return selectedLevel;
}

function validateColumnParameters(startFrame: number, framesPerColumn: number, columnCount: number): void {
  if (!Number.isFinite(startFrame)) {
    throw new RangeError(`Start frame must be a finite number, but was ${startFrame}.`);
  }

  if (!Number.isFinite(framesPerColumn) || framesPerColumn <= 0) {
    throw new RangeError(`Frames per column must be a positive finite number, but was ${framesPerColumn}.`);
  }

  if (!Number.isInteger(columnCount) || columnCount < 0) {
    throw new RangeError(`Column count must be a non-negative integer, but was ${columnCount}.`);
  }
}
