import { formatFrequency, formatGainDb, formatQ } from "@sonic-kit/audio-ui";
import { Knob } from "../components/Knob";
import type { KnobRange } from "../components/knob-scale";
import type { ThreeBandEqEffect } from "../project/project-types";
import { DEFAULT_THREE_BAND_EQ_SETTINGS } from "./effect-catalog";
import type { EffectEditorProps } from "./effect-editor";
import { EffectResponseChart } from "./EffectResponseChart";

const GAIN_RANGE: KnobRange = { min: -18, max: 18, step: 0.1, scale: "linear" };
const LOW_FREQUENCY_RANGE: KnobRange = { min: 40, max: 600, step: 1, scale: "logarithmic" };
const MID_FREQUENCY_RANGE: KnobRange = { min: 200, max: 6_000, step: 1, scale: "logarithmic" };
const HIGH_FREQUENCY_RANGE: KnobRange = { min: 1_200, max: 18_000, step: 1, scale: "logarithmic" };
const MID_Q_RANGE: KnobRange = { min: 0.2, max: 6, step: 0.01, scale: "logarithmic" };

/** Gains in the first row, the frequencies of the same bands below them. */
export function ThreeBandEqEditor({ effect, sampleRate, onChange }: EffectEditorProps<ThreeBandEqEffect>) {
  function update(changes: Partial<ThreeBandEqEffect>) {
    onChange({ ...effect, ...changes });
  }

  return (
    <div className="flex gap-3">
      <EffectResponseChart effect={effect} sampleRate={sampleRate} />
      <div className="grid grid-cols-4 content-start gap-x-1 gap-y-2">
        <Knob
          label="Low"
          range={GAIN_RANGE}
          value={effect.lowGainDb}
          defaultValue={DEFAULT_THREE_BAND_EQ_SETTINGS.lowGainDb}
          formatter={formatGainDb}
          onChange={lowGainDb => update({ lowGainDb })}
        />
        <Knob
          label="Mid"
          range={GAIN_RANGE}
          value={effect.midGainDb}
          defaultValue={DEFAULT_THREE_BAND_EQ_SETTINGS.midGainDb}
          formatter={formatGainDb}
          onChange={midGainDb => update({ midGainDb })}
        />
        <Knob
          label="High"
          range={GAIN_RANGE}
          value={effect.highGainDb}
          defaultValue={DEFAULT_THREE_BAND_EQ_SETTINGS.highGainDb}
          formatter={formatGainDb}
          onChange={highGainDb => update({ highGainDb })}
        />
        <Knob
          label="Output"
          range={GAIN_RANGE}
          value={effect.outputGainDb}
          defaultValue={DEFAULT_THREE_BAND_EQ_SETTINGS.outputGainDb}
          formatter={formatGainDb}
          onChange={outputGainDb => update({ outputGainDb })}
        />
        <Knob
          label="Low freq"
          range={LOW_FREQUENCY_RANGE}
          value={effect.lowFrequency}
          defaultValue={DEFAULT_THREE_BAND_EQ_SETTINGS.lowFrequency}
          formatter={formatFrequency}
          onChange={lowFrequency => update({ lowFrequency })}
        />
        <Knob
          label="Mid freq"
          range={MID_FREQUENCY_RANGE}
          value={effect.midFrequency}
          defaultValue={DEFAULT_THREE_BAND_EQ_SETTINGS.midFrequency}
          formatter={formatFrequency}
          onChange={midFrequency => update({ midFrequency })}
        />
        <Knob
          label="High freq"
          range={HIGH_FREQUENCY_RANGE}
          value={effect.highFrequency}
          defaultValue={DEFAULT_THREE_BAND_EQ_SETTINGS.highFrequency}
          formatter={formatFrequency}
          onChange={highFrequency => update({ highFrequency })}
        />
        <Knob
          label="Mid Q"
          range={MID_Q_RANGE}
          value={effect.midQ}
          defaultValue={DEFAULT_THREE_BAND_EQ_SETTINGS.midQ}
          formatter={formatQ}
          onChange={midQ => update({ midQ })}
        />
      </div>
    </div>
  );
}
