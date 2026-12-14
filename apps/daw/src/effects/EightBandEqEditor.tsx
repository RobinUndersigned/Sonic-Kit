import {
  DEFAULT_EIGHT_BAND_EQ_BANDS,
  EIGHT_BAND_EQ_PRESETS,
  filterTypeUsesGain,
  filterTypeUsesQ,
} from "@sonic-kit/audio-core";
import {
  describeEqBand,
  EqResponseChart,
  findMatchingEqPreset,
  formatFrequency,
  formatGainDb,
  formatQ,
  getEqBandColor,
  type EqBandSettings,
} from "@sonic-kit/audio-ui";
import { useState } from "react";
import { Knob } from "../components/Knob";
import { SelectControl } from "../components/SelectControl";
import type { EightBandEqEffect } from "../project/project-types";
import { DEFAULT_EIGHT_BAND_EQ_SETTINGS } from "./effect-catalog";
import {
  FILTER_TYPE_OPTIONS,
  FREQUENCY_KNOB_RANGE,
  GAIN_KNOB_RANGE,
  Q_KNOB_RANGE,
  type EffectEditorProps,
} from "./effect-editor";

const CUSTOM_PRESET = "custom";
const PRESET_OPTIONS = [
  { value: CUSTOM_PRESET, label: "Custom", disabled: true },
  ...EIGHT_BAND_EQ_PRESETS.map(preset => ({ value: preset.id, label: preset.label })),
];

/** Response chart with draggable band nodes next to the settings of the selected band. */
export function EightBandEqEditor({ effect, sampleRate, onChange }: EffectEditorProps<EightBandEqEffect>) {
  const [selectedBandIndex, setSelectedBandIndex] = useState(0);
  const selectedBand = effect.bands[selectedBandIndex];
  const selectedBandColor = getEqBandColor(selectedBandIndex);
  const preset = findMatchingEqPreset(effect.bands, effect.outputGainDb);

  function updateBand(index: number, changes: Partial<EqBandSettings>) {
    onChange({ ...effect, bands: effect.bands.with(index, { ...effect.bands[index], ...changes }) });
  }

  function applyPreset(presetId: string) {
    const nextPreset = EIGHT_BAND_EQ_PRESETS.find(eqPreset => eqPreset.id === presetId);

    if (nextPreset) {
      onChange({ ...effect, bands: nextPreset.bands, outputGainDb: nextPreset.outputGainDb });
    }
  }

  return (
    <div className="flex gap-3">
      {/* Edits stay possible while the effect is bypassed, the card dims the chart instead. */}
      <EqResponseChart
        enabled
        bands={effect.bands}
        outputGainDb={effect.outputGainDb}
        sampleRate={sampleRate}
        selectedBandIndex={selectedBandIndex}
        onSelectBand={setSelectedBandIndex}
        onBandChange={updateBand}
        width={340}
        height={140}
        className="h-[140px] w-[340px] touch-none select-none"
      />
      {/* Sized by its widest row, so the drop-down lists always fit their longest option. */}
      <div className="flex flex-col gap-2">
        <div role="group" aria-label="Bands" className="grid grid-cols-8 gap-1">
          {effect.bands.map((band, index) => (
            <button
              key={index}
              type="button"
              aria-pressed={index === selectedBandIndex}
              aria-label={`Band ${index + 1}`}
              title={`${describeEqBand(band)}${band.enabled ? "" : " (off)"}`}
              className={`rounded-md border py-0.5 text-xs font-bold transition ${
                index === selectedBandIndex ? "bg-white/15" : "border-transparent bg-white/5 hover:bg-white/10"
              } ${band.enabled ? "" : "opacity-40"}`}
              style={{
                color: getEqBandColor(index),
                borderColor: index === selectedBandIndex ? getEqBandColor(index) : undefined,
              }}
              onClick={() => setSelectedBandIndex(index)}
            >
              {index + 1}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <button
            type="button"
            aria-pressed={selectedBand.enabled}
            aria-label={`Band ${selectedBandIndex + 1} on`}
            className={`w-9 rounded-md py-1 text-xs font-semibold transition ${
              selectedBand.enabled ? "bg-cyan-400 text-slate-950" : "bg-white/10 text-slate-300 hover:bg-white/20"
            }`}
            onClick={() => updateBand(selectedBandIndex, { enabled: !selectedBand.enabled })}
          >
            {selectedBand.enabled ? "On" : "Off"}
          </button>
          <SelectControl
            label={`Band ${selectedBandIndex + 1} type`}
            value={selectedBand.type}
            options={FILTER_TYPE_OPTIONS}
            onChange={type => updateBand(selectedBandIndex, { type })}
          />
          <SelectControl
            label="Preset"
            value={preset?.id ?? CUSTOM_PRESET}
            options={PRESET_OPTIONS}
            onChange={applyPreset}
          />
        </div>
        <div className="flex justify-between">
          <Knob
            label="Freq"
            range={FREQUENCY_KNOB_RANGE}
            value={selectedBand.frequency}
            defaultValue={DEFAULT_EIGHT_BAND_EQ_BANDS[selectedBandIndex].frequency}
            formatter={formatFrequency}
            color={selectedBandColor}
            onChange={frequency => updateBand(selectedBandIndex, { frequency })}
          />
          <Knob
            label="Gain"
            range={GAIN_KNOB_RANGE}
            value={selectedBand.gainDb}
            defaultValue={DEFAULT_EIGHT_BAND_EQ_BANDS[selectedBandIndex].gainDb}
            formatter={formatGainDb}
            color={selectedBandColor}
            disabled={!filterTypeUsesGain(selectedBand.type)}
            onChange={gainDb => updateBand(selectedBandIndex, { gainDb })}
          />
          <Knob
            label="Q"
            range={Q_KNOB_RANGE}
            value={selectedBand.q}
            defaultValue={DEFAULT_EIGHT_BAND_EQ_BANDS[selectedBandIndex].q}
            formatter={formatQ}
            color={selectedBandColor}
            disabled={!filterTypeUsesQ(selectedBand.type)}
            onChange={q => updateBand(selectedBandIndex, { q })}
          />
          <Knob
            label="Output"
            range={GAIN_KNOB_RANGE}
            value={effect.outputGainDb}
            defaultValue={DEFAULT_EIGHT_BAND_EQ_SETTINGS.outputGainDb}
            formatter={formatGainDb}
            onChange={outputGainDb => onChange({ ...effect, outputGainDb })}
          />
        </div>
      </div>
    </div>
  );
}
