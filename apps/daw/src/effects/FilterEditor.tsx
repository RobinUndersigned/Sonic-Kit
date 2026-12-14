import { filterTypeUsesGain, filterTypeUsesQ } from "@sonic-kit/audio-core";
import { formatFrequency, formatGainDb, formatQ } from "@sonic-kit/audio-ui";
import { Knob } from "../components/Knob";
import { SelectControl } from "../components/SelectControl";
import type { FilterEffect } from "../project/project-types";
import { DEFAULT_FILTER_SETTINGS } from "./effect-catalog";
import {
  FILTER_TYPE_OPTIONS,
  FREQUENCY_KNOB_RANGE,
  GAIN_KNOB_RANGE,
  Q_KNOB_RANGE,
  type EffectEditorProps,
} from "./effect-editor";
import { EffectResponseChart } from "./EffectResponseChart";

export function FilterEditor({ effect, sampleRate, onChange }: EffectEditorProps<FilterEffect>) {
  function update(changes: Partial<FilterEffect>) {
    onChange({ ...effect, ...changes });
  }

  return (
    <div className="flex gap-3">
      <EffectResponseChart effect={effect} sampleRate={sampleRate} />
      <div className="flex flex-col gap-3">
        <SelectControl
          label="Type"
          value={effect.filterType}
          options={FILTER_TYPE_OPTIONS}
          onChange={filterType => update({ filterType })}
        />
        <div className="flex gap-1">
          <Knob
            label="Freq"
            range={FREQUENCY_KNOB_RANGE}
            value={effect.frequency}
            defaultValue={DEFAULT_FILTER_SETTINGS.frequency}
            formatter={formatFrequency}
            onChange={frequency => update({ frequency })}
          />
          <Knob
            label="Q"
            range={Q_KNOB_RANGE}
            value={effect.q}
            defaultValue={DEFAULT_FILTER_SETTINGS.q}
            formatter={formatQ}
            disabled={!filterTypeUsesQ(effect.filterType)}
            onChange={q => update({ q })}
          />
          <Knob
            label="Gain"
            range={GAIN_KNOB_RANGE}
            value={effect.gainDb}
            defaultValue={DEFAULT_FILTER_SETTINGS.gainDb}
            formatter={formatGainDb}
            disabled={!filterTypeUsesGain(effect.filterType)}
            onChange={gainDb => update({ gainDb })}
          />
        </div>
      </div>
    </div>
  );
}
