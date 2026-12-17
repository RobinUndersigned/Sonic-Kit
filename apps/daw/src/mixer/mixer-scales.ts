import { clampNumber } from "@sonic-kit/audio-ui";
import type { KnobRange } from "../components/knob-scale";
import { MAX_VOLUME } from "../project/track-mixer";

/** The pan knob shows the position in percent, from -100 (left) to 100 (right). */
export const PAN_KNOB_RANGE: KnobRange = { min: -100, max: 100, step: 1, scale: "linear" };
/** Levels in dB that can be typed as a volume. Lower volumes are only reachable with the fader. */
export const VOLUME_DB_RANGE = { min: -70, max: 6, step: 0.1 };

/** Levels in dB that faders and meters label. */
const SCALE_MARK_LEVELS_DB = [6, 0, -6, -12, -24, -48, Number.NEGATIVE_INFINITY];
const METER_COLORS = { safe: "#10b981", loud: "#facc15", hot: "#f97316", clipping: "#f43f5e" };
const SILENCE_LABEL = "-∞";

/** Label at a height of the level scale. */
export type LevelScaleMark = {
  label: string;
  /** Height from 0 (bottom) to 1 (top). */
  position: number;
};

/** @returns Level in dB, -Infinity for silence. */
export function gainToDb(gain: number): number {
  return 20 * Math.log10(gain);
}

/** @returns Linear gain, 0 for -Infinity dB. */
export function dbToGain(levelDb: number): number {
  return 10 ** (levelDb / 20);
}

/**
 * Returns the height of a gain on the level scale that faders and meters share, so the labels next to a fader also
 * match its meter. The cubic scale gives the upper decibels most of the travel, like a mixing console: 0 dB is at
 * about 79 %, -12 dB at 50 % and -48 dB at 12.5 %.
 *
 * @returns Height from 0 (silence) to 1 ({@link MAX_VOLUME}). Higher gains return 1.
 */
export function getLevelPosition(gain: number): number {
  return Math.cbrt(clampNumber(gain, 0, MAX_VOLUME) / MAX_VOLUME);
}

/**
 * Returns the gain at a height of the level scale.
 *
 * @param position Height from 0 (silence) to 1 ({@link MAX_VOLUME}). Heights outside are limited to this range.
 */
export function getLevelGain(position: number): number {
  return MAX_VOLUME * clampNumber(position, 0, 1) ** 3;
}

/** @returns Labels of the level scale from the top to the bottom. */
export function getLevelScaleMarks(): LevelScaleMark[] {
  return SCALE_MARK_LEVELS_DB.map(levelDb => ({
    label: Number.isFinite(levelDb) ? `${levelDb > 0 ? "+" : ""}${levelDb}` : SILENCE_LABEL,
    position: getLevelPosition(dbToGain(levelDb)),
  }));
}

/**
 * Returns the background of a meter from the bottom to the top: green up to -18 dB, then yellow towards -6 dB and
 * orange at 0 dB. Levels above 0 dB clip when the signal leaves the browser, so they turn red without a transition.
 */
export function createMeterGradient(): string {
  const unityPosition = getLevelPosition(1);
  const stops: [string, number][] = [
    [METER_COLORS.safe, 0],
    [METER_COLORS.safe, getLevelPosition(dbToGain(-18))],
    [METER_COLORS.loud, getLevelPosition(dbToGain(-6))],
    [METER_COLORS.hot, unityPosition],
    [METER_COLORS.clipping, unityPosition],
    [METER_COLORS.clipping, 1],
  ];

  return `linear-gradient(to top, ${stops.map(([color, position]) => `${color} ${toPercent(position)}`).join(", ")})`;
}

/** Formats a level, e.g. "-6.0 dB", "+2.5 dB" or "-∞ dB" for silence. */
export function formatLevelDb(levelDb: number): string {
  return `${formatSignedDb(levelDb)} dB`;
}

/** Formats the level of a peak without the unit for narrow displays, e.g. "-3.2", "+0.4" or "-∞" for silence. */
export function formatPeakDb(peak: number): string {
  return formatSignedDb(gainToDb(peak));
}

/** Formats a pan position in percent, e.g. "L 50", "C" or "R 100". */
export function formatPan(panPercent: number): string {
  const roundedPercent = Math.round(panPercent);

  if (roundedPercent === 0) {
    return "C";
  }

  return `${roundedPercent < 0 ? "L" : "R"} ${Math.abs(roundedPercent)}`;
}

/** Rounds to 0.1 dB with a sign for positive levels, without showing levels just below 0 dB as "-0.0". */
function formatSignedDb(levelDb: number): string {
  if (!Number.isFinite(levelDb)) {
    return SILENCE_LABEL;
  }

  const roundedDb = Number(levelDb.toFixed(1));

  return `${roundedDb > 0 ? "+" : ""}${(roundedDb === 0 ? 0 : roundedDb).toFixed(1)}`;
}

function toPercent(position: number): string {
  return `${Number((position * 100).toFixed(2))}%`;
}
