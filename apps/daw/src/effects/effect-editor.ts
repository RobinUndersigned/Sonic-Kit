import type { FilterType } from "@sonic-kit/audio-core";
import { EQ_BAND_TYPES, EQ_FREQUENCY_RANGE, EQ_GAIN_RANGE, EQ_Q_RANGE, getEqBandTypeLabel } from "@sonic-kit/audio-ui";
import type { KnobRange } from "../components/knob-scale";
import type { Effect } from "../project/project-types";

/** Props of the editor of an effect type. */
export type EffectEditorProps<T extends Effect> = {
  effect: T;
  /** Sample rate in Hz of the audio output, for the response charts. */
  sampleRate: number;
  /** Receives the effect with the changed settings. */
  onChange: (effect: T) => void;
};

export const FREQUENCY_KNOB_RANGE: KnobRange = { ...EQ_FREQUENCY_RANGE, scale: "logarithmic" };
export const GAIN_KNOB_RANGE: KnobRange = { ...EQ_GAIN_RANGE, scale: "linear" };
export const Q_KNOB_RANGE: KnobRange = { ...EQ_Q_RANGE, scale: "logarithmic" };

/** Filter types with the labels of the eight-band EQ, so all effects use the same names. */
export const FILTER_TYPE_OPTIONS: readonly { value: FilterType; label: string }[] = EQ_BAND_TYPES.map(type => ({
  value: type,
  label: getEqBandTypeLabel(type),
}));
