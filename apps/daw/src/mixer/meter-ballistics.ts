import type { StereoPeaks } from "../audio/peak-meter";

/** What a meter shows for one channel. */
export type MeterChannel = {
  /** Linear gain. It follows rising peaks at once and falls slowly, so short peaks stay readable. */
  level: number;
  /** Highest recent level as linear gain, shown as a line above the level. */
  peakHold: number;
  /** Seconds until the peak hold falls back to the level. */
  holdTime: number;
};

/** What a stereo meter shows. */
export type StereoMeter = {
  left: MeterChannel;
  right: MeterChannel;
  /** Highest peak since the last reset as linear gain. */
  maxPeak: number;
};

/** Falling speed of the level, like the peak meters of common DAWs. */
const DECAY_DB_PER_SECOND = 20;
const PEAK_HOLD_SECONDS = 1;
/** Levels below -100 dB count as silence, so a falling meter comes to rest. */
const SILENCE_THRESHOLD = 1e-5;
/** The browser limits the output to this gain, so higher peaks clip. */
const FULL_SCALE = 1;

const SILENT_METER_CHANNEL: MeterChannel = { level: 0, peakHold: 0, holdTime: 0 };

export const SILENT_STEREO_METER: StereoMeter = {
  left: SILENT_METER_CHANNEL,
  right: SILENT_METER_CHANNEL,
  maxPeak: 0,
};

/**
 * Advances a meter by one frame. The level jumps up to new peaks and otherwise falls by 20 dB per second. The peak
 * hold keeps the highest level for one second and then falls back to the level.
 *
 * @param peaks Peaks of the signal since the previous frame.
 * @param elapsedSeconds Time since the previous frame.
 */
export function advanceStereoMeter(meter: StereoMeter, peaks: StereoPeaks, elapsedSeconds: number): StereoMeter {
  const [leftPeak, rightPeak] = peaks;

  return {
    left: advanceMeterChannel(meter.left, leftPeak, elapsedSeconds),
    right: advanceMeterChannel(meter.right, rightPeak, elapsedSeconds),
    maxPeak: Math.max(meter.maxPeak, leftPeak, rightPeak),
  };
}

/** @returns Whether the meter shows silence, so further frames without a signal would not change it. */
export function isStereoMeterAtRest(meter: StereoMeter): boolean {
  return [meter.left, meter.right].every(channel => channel.level === 0 && channel.peakHold === 0);
}

/** @returns Whether a peak since the last reset was above full scale and clipped at the output. */
export function hasStereoMeterClipped(meter: StereoMeter): boolean {
  return meter.maxPeak > FULL_SCALE;
}

function advanceMeterChannel(channel: MeterChannel, peak: number, elapsedSeconds: number): MeterChannel {
  const fallenLevel = channel.level * 10 ** ((-DECAY_DB_PER_SECOND * elapsedSeconds) / 20);
  const highestLevel = Math.max(peak, fallenLevel);
  const level = highestLevel < SILENCE_THRESHOLD ? 0 : highestLevel;

  if (level > channel.peakHold) {
    return { level, peakHold: level, holdTime: PEAK_HOLD_SECONDS };
  }

  const holdTime = Math.max(0, channel.holdTime - elapsedSeconds);

  return { level, peakHold: holdTime > 0 ? channel.peakHold : level, holdTime };
}
