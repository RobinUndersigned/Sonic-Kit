import {
  EIGHT_BAND_EQ_PRESETS,
  filterTypeUsesGain,
  filterTypeUsesQ,
  type EightBandEqBand,
  type EightBandEqPreset,
  type FilterType,
} from "@sonic-kit/audio-core";
import { clampNumber, roundToStep } from "../utils/scale-math";

export type EqBandSettings = Required<EightBandEqBand>;

export const EQ_FREQUENCY_RANGE = { min: 20, max: 20_000, step: 1 };
export const EQ_GAIN_RANGE = { min: -24, max: 24, step: 0.1 };
export const EQ_Q_RANGE = { min: 0.1, max: 20, step: 0.01 };

/** Band types in the order of their typical position in the spectrum. */
export const EQ_BAND_TYPES: readonly FilterType[] = [
  "highpass",
  "lowshelf",
  "peaking",
  "notch",
  "highshelf",
  "lowpass",
];

const EQ_BAND_TYPE_LABELS: Record<FilterType, string> = {
  highpass: "Low cut",
  lowshelf: "Low shelf",
  peaking: "Bell",
  notch: "Notch",
  highshelf: "High shelf",
  lowpass: "High cut",
};

const EQ_BAND_COLORS = [
  "#fb7185",
  "#fb923c",
  "#fbbf24",
  "#a3e635",
  "#34d399",
  "#22d3ee",
  "#818cf8",
  "#e879f9",
];

export function getEqBandColor(index: number): string {
  return EQ_BAND_COLORS[index % EQ_BAND_COLORS.length];
}

export function getEqBandTypeLabel(type: FilterType): string {
  return EQ_BAND_TYPE_LABELS[type];
}

export function formatFrequency(frequency: number): string {
  if (frequency >= 10_000) {
    return `${(frequency / 1000).toFixed(1)} kHz`;
  }

  if (frequency >= 1_000) {
    return `${(frequency / 1000).toFixed(2)} kHz`;
  }

  return `${Math.round(frequency)} Hz`;
}

export function formatGainDb(gainDb: number): string {
  const rounded = Number(gainDb.toFixed(1));

  return `${rounded > 0 ? "+" : ""}${(rounded === 0 ? 0 : rounded).toFixed(1)} dB`;
}

export function formatQ(q: number): string {
  return q.toFixed(2);
}

/**
 * Summarizes the parameters that affect the band, e.g. "Bell, 1.20 kHz, +3.0 dB, Q 1.00".
 */
export function describeEqBand(band: EqBandSettings): string {
  const parts = [getEqBandTypeLabel(band.type), formatFrequency(band.frequency)];

  if (filterTypeUsesGain(band.type)) {
    parts.push(formatGainDb(band.gainDb));
  }

  if (filterTypeUsesQ(band.type)) {
    parts.push(`Q ${formatQ(band.q)}`);
  }

  return parts.join(", ");
}

export function limitEqFrequency(frequency: number): number {
  return clampNumber(
    roundToStep(frequency, EQ_FREQUENCY_RANGE.step),
    EQ_FREQUENCY_RANGE.min,
    EQ_FREQUENCY_RANGE.max,
  );
}

export function limitEqGainDb(gainDb: number): number {
  return clampNumber(roundToStep(gainDb, EQ_GAIN_RANGE.step), EQ_GAIN_RANGE.min, EQ_GAIN_RANGE.max);
}

/**
 * Returns the preset whose bands and output gain equal the given configuration.
 */
export function findMatchingEqPreset(
  bands: readonly EqBandSettings[],
  outputGainDb: number,
): EightBandEqPreset | undefined {
  return EIGHT_BAND_EQ_PRESETS.find(
    preset =>
      preset.outputGainDb === outputGainDb &&
      preset.bands.length === bands.length &&
      preset.bands.every((band, index) => isSameBand(band, bands[index])),
  );
}

function isSameBand(first: EqBandSettings, second: EqBandSettings): boolean {
  return (
    first.type === second.type &&
    first.frequency === second.frequency &&
    first.gainDb === second.gainDb &&
    first.q === second.q &&
    first.enabled === second.enabled
  );
}
