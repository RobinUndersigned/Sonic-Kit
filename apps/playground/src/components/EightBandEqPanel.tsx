import { useState } from "react";
import {
  EIGHT_BAND_EQ_PRESETS,
  filterTypeUsesGain,
  filterTypeUsesQ,
  type EightBandEqPreset,
} from "@sonic-kit/audio-core";
import { EqResponseChart } from "./EqResponseChart.tsx";
import { SliderControl } from "./SliderControl.tsx";
import {
  EQ_BAND_TYPES,
  EQ_FREQUENCY_RANGE,
  EQ_GAIN_RANGE,
  EQ_Q_RANGE,
  findMatchingEqPreset,
  formatFrequency,
  formatGainDb,
  formatQ,
  getEqBandColor,
  getEqBandTypeLabel,
  type EqBandSettings,
} from "./eight-band-eq-ui";

type EightBandEqPanelProps = {
  enabled: boolean;
  bands: readonly EqBandSettings[];
  outputGainDb: number;
  sampleRate: number;
  onEnabledChange: (enabled: boolean) => void;
  onBandChange: (index: number, changes: Partial<EqBandSettings>) => void;
  onOutputGainDbChange: (outputGainDb: number) => void;
  onPresetApply: (preset: EightBandEqPreset) => void;
  onReset: () => void;
};

const ACTIVE_BUTTON_CLASS = "bg-violet-400 text-slate-950";
const INACTIVE_BUTTON_CLASS = "bg-white/10 text-slate-200 hover:bg-white/20";

export function EightBandEqPanel({
  enabled,
  bands,
  outputGainDb,
  sampleRate,
  onEnabledChange,
  onBandChange,
  onOutputGainDbChange,
  onPresetApply,
  onReset,
}: EightBandEqPanelProps) {
  const [selectedBandIndex, setSelectedBandIndex] = useState(0);

  const selectedBand = bands[selectedBandIndex];
  const usesGain = filterTypeUsesGain(selectedBand.type);
  const usesQ = filterTypeUsesQ(selectedBand.type);
  const activePreset = findMatchingEqPreset(bands, outputGainDb);

  function updateSelectedBand(changes: Partial<EqBandSettings>) {
    onBandChange(selectedBandIndex, changes);
  }

  return (
    <div className="space-y-4 rounded-2xl border border-white/10 bg-slate-950/40 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-base font-semibold text-white">Eight-band parametric EQ</h3>
        <button
          type="button"
          className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          onClick={onReset}
        >
          Reset EQ
        </button>
        <button
          type="button"
          className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
            enabled ? ACTIVE_BUTTON_CLASS : INACTIVE_BUTTON_CLASS
          }`}
          onClick={() => onEnabledChange(!enabled)}
        >
          {enabled ? "On" : "Off"}
        </button>
      </div>

      <div className={`space-y-4 ${enabled ? "" : "pointer-events-none opacity-50"}`}>
        <EqResponseChart
          enabled={enabled}
          bands={bands}
          outputGainDb={outputGainDb}
          sampleRate={sampleRate}
          selectedBandIndex={selectedBandIndex}
          onSelectBand={setSelectedBandIndex}
          onBandChange={onBandChange}
        />
        <p className="text-xs text-slate-400">
          Drag a band node to change its frequency and, for bells and shelves, its gain. Focused
          nodes also move with the arrow keys.
        </p>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Band configuration
          </p>
          <div className="flex flex-wrap gap-2">
            {EIGHT_BAND_EQ_PRESETS.map(preset => (
              <button
                key={preset.id}
                type="button"
                title={preset.description}
                aria-pressed={activePreset?.id === preset.id}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activePreset?.id === preset.id ? ACTIVE_BUTTON_CLASS : INACTIVE_BUTTON_CLASS
                }`}
                onClick={() => onPresetApply(preset)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-400">
            {activePreset?.description ?? "Custom configuration. Select a preset to load its band layout."}
          </p>
        </div>

        <div className="grid grid-cols-4 gap-2 md:grid-cols-8">
          {bands.map((band, index) => (
            <button
              key={index}
              type="button"
              aria-pressed={index === selectedBandIndex}
              className={`rounded-xl border px-2 py-2 text-left text-xs transition ${
                index === selectedBandIndex
                  ? "border-white/60 bg-white/10"
                  : "border-white/10 bg-slate-950/40 hover:bg-white/5"
              } ${band.enabled ? "" : "opacity-60"}`}
              onClick={() => setSelectedBandIndex(index)}
            >
              <span className="flex items-center gap-1.5 font-semibold text-white">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: getEqBandColor(index) }}
                />
                {index + 1} {getEqBandTypeLabel(band.type)}
              </span>
              <span className="mt-1 block text-slate-300">{formatFrequency(band.frequency)}</span>
              <span className="block text-slate-400">{getBandSummary(band)}</span>
            </button>
          ))}
        </div>

        <div className="space-y-4 rounded-xl border border-white/10 bg-slate-900/50 p-3">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: getEqBandColor(selectedBandIndex) }}
            />
            <h4 className="text-sm font-semibold text-white">Band {selectedBandIndex + 1}</h4>
            <button
              type="button"
              aria-label={`Band ${selectedBandIndex + 1} ${selectedBand.enabled ? "on" : "off"}`}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                selectedBand.enabled ? ACTIVE_BUTTON_CLASS : INACTIVE_BUTTON_CLASS
              }`}
              onClick={() => updateSelectedBand({ enabled: !selectedBand.enabled })}
            >
              {selectedBand.enabled ? "On" : "Off"}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {EQ_BAND_TYPES.map(type => (
              <button
                key={type}
                type="button"
                aria-pressed={selectedBand.type === type}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition ${
                  selectedBand.type === type ? ACTIVE_BUTTON_CLASS : INACTIVE_BUTTON_CLASS
                }`}
                onClick={() => updateSelectedBand({ type })}
              >
                {getEqBandTypeLabel(type)}
              </button>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <SliderControl
              label="Frequency"
              min={EQ_FREQUENCY_RANGE.min}
              max={EQ_FREQUENCY_RANGE.max}
              step={EQ_FREQUENCY_RANGE.step}
              scale="logarithmic"
              value={selectedBand.frequency}
              valueFormatter={formatFrequency}
              editableValue
              onChange={frequency => updateSelectedBand({ frequency })}
            />
            <SliderControl
              label="Gain"
              min={EQ_GAIN_RANGE.min}
              max={EQ_GAIN_RANGE.max}
              step={EQ_GAIN_RANGE.step}
              value={selectedBand.gainDb}
              valueFormatter={usesGain ? formatGainDb : formatUnusedParameter}
              editableValue
              disabled={!usesGain}
              onChange={gainDb => updateSelectedBand({ gainDb })}
            />
            <SliderControl
              label="Q"
              min={EQ_Q_RANGE.min}
              max={EQ_Q_RANGE.max}
              step={EQ_Q_RANGE.step}
              scale="logarithmic"
              value={selectedBand.q}
              valueFormatter={usesQ ? formatQ : formatUnusedParameter}
              editableValue
              disabled={!usesQ}
              onChange={q => updateSelectedBand({ q })}
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <SliderControl
            label="Output gain"
            min={EQ_GAIN_RANGE.min}
            max={EQ_GAIN_RANGE.max}
            step={EQ_GAIN_RANGE.step}
            value={outputGainDb}
            valueFormatter={formatGainDb}
            editableValue
            onChange={onOutputGainDbChange}
          />
        </div>
      </div>
    </div>
  );
}

function getBandSummary(band: EqBandSettings): string {
  if (!band.enabled) {
    return "Off";
  }

  return filterTypeUsesGain(band.type) ? formatGainDb(band.gainDb) : `Q ${formatQ(band.q)}`;
}

function formatUnusedParameter(): string {
  return "not used";
}
