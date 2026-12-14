import { useEffect, useRef, useState } from "react";
import {
  audioBufferFromAudioData,
  audioDataFromFile,
  DEFAULT_EIGHT_BAND_EQ_BANDS,
  type AudioData,
  type EightBandEqPreset,
} from "@sonic-kit/audio-core";
import { EightBandEqPanel } from "./components/EightBandEqPanel.tsx";
import type { EqBandSettings } from "./components/eight-band-eq-ui";
import { FilterResponseChart } from "./components/FilterResponseChart.tsx";
import { SliderControl } from "./components/SliderControl.tsx";
import type {
  RenderWorkerResponse,
  WorkerOperationSettings,
} from "./workers/render-worker-types";

type FilterUiType = "lowpass" | "highpass" | "peaking" | "lowshelf" | "highshelf";
type PlaybackTarget = "source" | "rendered" | null;

const SETTINGS_APPLY_DEBOUNCE_MS = 120;

type OperationSettings = {
  trimStart: number;
  trimEnd: number;
  gainDb: number;
  fadeIn: number;
  fadeOut: number;
  normalizePeakDb: number;
  reverse: boolean;
  filterEnabled: boolean;
  filterType: FilterUiType;
  filterFrequency: number;
  filterQ: number;
  filterGainDb: number;
  eqEnabled: boolean;
  lowGainDb: number;
  midGainDb: number;
  highGainDb: number;
  outputGainDb: number;
  lowFrequency: number;
  midFrequency: number;
  highFrequency: number;
  midQ: number;
  eightBandEqEnabled: boolean;
  eightBandEqBands: readonly EqBandSettings[];
  eightBandEqOutputGainDb: number;
};

const initialSettings: OperationSettings = {
  trimStart: 0,
  trimEnd: 0,
  gainDb: 0,
  fadeIn: 0,
  fadeOut: 0,
  normalizePeakDb: -1,
  reverse: false,
  filterEnabled: false,
  filterType: "lowpass",
  filterFrequency: 1200,
  filterQ: 0.71,
  filterGainDb: 0,
  eqEnabled: false,
  lowGainDb: 0,
  midGainDb: 0,
  highGainDb: 0,
  outputGainDb: 0,
  lowFrequency: 200,
  midFrequency: 1000,
  highFrequency: 6000,
  midQ: 1,
  eightBandEqEnabled: false,
  eightBandEqBands: DEFAULT_EIGHT_BAND_EQ_BANDS,
  eightBandEqOutputGainDb: 0,
};

const FILTER_TYPES: FilterUiType[] = [
  "lowpass",
  "highpass",
  "peaking",
  "lowshelf",
  "highshelf",
];

export default function App() {
  const audioContextRef = useRef<AudioContext | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playbackStartTimeRef = useRef(0);
  const isPlayingRef = useRef(false);
  const playbackTargetRef = useRef<PlaybackTarget>(null);
  const renderJobRef = useRef(0);
  const renderWorkerRef = useRef<Worker | null>(null);

  const [sourceAudio, setSourceAudio] = useState<AudioData | null>(null);
  const [draftSettings, setDraftSettings] = useState(initialSettings);
  const [appliedSettings, setAppliedSettings] = useState(initialSettings);
  const [renderedAudio, setRenderedAudio] = useState<AudioData | null>(null);
  const [status, setStatus] = useState("Load an audio file to start.");
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackTarget, setPlaybackTarget] = useState<PlaybackTarget>(null);

  const hasPendingSettings = draftSettings !== appliedSettings;

  useEffect(() => {
    isPlayingRef.current = isPlaying;
    playbackTargetRef.current = playbackTarget;
  }, [isPlaying, playbackTarget]);

  useEffect(() => {
    const worker = new Worker(new URL("./workers/render.worker.ts", import.meta.url), {
      type: "module",
    });

    renderWorkerRef.current = worker;
    worker.onmessage = (event: MessageEvent<RenderWorkerResponse>) => {
      const payload = event.data;
      if (payload.requestId !== renderJobRef.current) return;

      if ("error" in payload) {
        setStatus(`Render worker error: ${payload.error}`);
        return;
      }

      setRenderedAudio(payload.audio);
    };

    return () => {
      worker.terminate();
      renderWorkerRef.current = null;
    };
  }, []);

  useEffect(() => {
    return () => {
      const source = activeSourceRef.current;
      if (source) {
        source.onended = null;
        try {
          source.stop();
        } catch {
          // ignore when node already stopped
        }
        source.disconnect();
      }
    };
  }, []);

  useEffect(() => {
    if (!sourceAudio) return;

    const timeoutId = window.setTimeout(() => {
      setAppliedSettings(draftSettings);
    }, SETTINGS_APPLY_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [draftSettings, sourceAudio]);

  useEffect(() => {
    if (!sourceAudio) return;
    if (!renderWorkerRef.current) return;

    const currentJob = ++renderJobRef.current;

    renderWorkerRef.current.postMessage({
      requestId: currentJob,
      audio: sourceAudio,
      settings: appliedSettings as WorkerOperationSettings,
    });
  }, [sourceAudio, appliedSettings]);

  useEffect(() => {
    if (!renderedAudio) return;
    if (!isPlayingRef.current || playbackTargetRef.current !== "rendered") return;

    const context = audioContextRef.current ?? new AudioContext();
    audioContextRef.current = context;
    const elapsed = context.currentTime - playbackStartTimeRef.current;

    if (elapsed >= renderedAudio.duration) {
      const activeSource = activeSourceRef.current;
      if (activeSource) {
        activeSource.onended = null;
        try {
          activeSource.stop();
        } catch {
          // ignore when node already stopped
        }
        activeSource.disconnect();
        activeSourceRef.current = null;
      }

      setIsPlaying(false);
      setPlaybackTarget(null);
      setStatus("Playback stopped.");
      return;
    }

    const activeSource = activeSourceRef.current;
    if (activeSource) {
      activeSource.onended = null;
      try {
        activeSource.stop();
      } catch {
        // ignore when node already stopped
      }
      activeSource.disconnect();
      activeSourceRef.current = null;
    }

    if (context.state === "suspended") {
      void context.resume();
    }

    const source = context.createBufferSource();
    const buffer = audioBufferFromAudioData(context, renderedAudio);
    const maxOffset = Math.max(0, renderedAudio.duration - 1 / renderedAudio.sampleRate);
    const safeOffset = Math.min(Math.max(0, elapsed), maxOffset);

    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => {
      if (activeSourceRef.current !== source) return;

      activeSourceRef.current = null;
      setIsPlaying(false);
      setPlaybackTarget(null);
      setStatus("Playback finished.");
    };
    source.start(0, safeOffset);

    activeSourceRef.current = source;
    playbackStartTimeRef.current = context.currentTime - safeOffset;
    setIsPlaying(true);
    setPlaybackTarget("rendered");
    setStatus("Live update applied.");
  }, [renderedAudio]);

  function updateSetting<Key extends keyof OperationSettings>(
    key: Key,
    value: OperationSettings[Key],
  ) {
    setDraftSettings(previous => ({
      ...previous,
      [key]: value,
    }));
  }

  function resetCoreOptions() {
    const defaultTrimEnd = sourceAudio?.duration ?? initialSettings.trimEnd;

    setDraftSettings(previous => ({
      ...previous,
      trimStart: initialSettings.trimStart,
      trimEnd: defaultTrimEnd,
      gainDb: initialSettings.gainDb,
      fadeIn: initialSettings.fadeIn,
      fadeOut: initialSettings.fadeOut,
      normalizePeakDb: initialSettings.normalizePeakDb,
      reverse: initialSettings.reverse,
    }));
  }

  function resetFilterOptions() {
    setDraftSettings(previous => ({
      ...previous,
      filterEnabled: initialSettings.filterEnabled,
      filterType: initialSettings.filterType,
      filterFrequency: initialSettings.filterFrequency,
      filterQ: initialSettings.filterQ,
      filterGainDb: initialSettings.filterGainDb,
    }));
  }

  function resetEqOptions() {
    setDraftSettings(previous => ({
      ...previous,
      eqEnabled: initialSettings.eqEnabled,
      lowGainDb: initialSettings.lowGainDb,
      midGainDb: initialSettings.midGainDb,
      highGainDb: initialSettings.highGainDb,
      outputGainDb: initialSettings.outputGainDb,
      lowFrequency: initialSettings.lowFrequency,
      midFrequency: initialSettings.midFrequency,
      highFrequency: initialSettings.highFrequency,
      midQ: initialSettings.midQ,
    }));
  }

  function resetEightBandEqOptions() {
    setDraftSettings(previous => ({
      ...previous,
      eightBandEqEnabled: initialSettings.eightBandEqEnabled,
      eightBandEqBands: initialSettings.eightBandEqBands,
      eightBandEqOutputGainDb: initialSettings.eightBandEqOutputGainDb,
    }));
  }

  function updateEightBandEqBand(index: number, changes: Partial<EqBandSettings>) {
    setDraftSettings(previous => ({
      ...previous,
      eightBandEqBands: previous.eightBandEqBands.map((band, bandIndex) =>
        bandIndex === index ? { ...band, ...changes } : band,
      ),
    }));
  }

  function applyEightBandEqPreset(preset: EightBandEqPreset) {
    setDraftSettings(previous => ({
      ...previous,
      eightBandEqBands: preset.bands,
      eightBandEqOutputGainDb: preset.outputGainDb,
    }));
  }

  function resetAllOptions() {
    const defaultTrimEnd = sourceAudio?.duration ?? initialSettings.trimEnd;

    setDraftSettings({
      ...initialSettings,
      trimEnd: defaultTrimEnd,
    });
  }

  async function handleFileChange(file: File | null) {
    if (!file) return;

    setStatus("Decoding audio file...");

    try {
      const audio = await audioDataFromFile(file);
      const nextSettings = {
        ...initialSettings,
        trimEnd: audio.duration,
      };

      setSourceAudio(audio);
      setDraftSettings(nextSettings);
      setAppliedSettings(nextSettings);
      setRenderedAudio(audio);

      stopPlayback(false);
      setStatus(`Loaded ${file.name}. Live preview is ready.`);
    } catch (error) {
      console.error(error);
      setStatus("Could not decode audio file.");
    }
  }

  function stopPlayback(updateStatus = true) {
    const activeSource = activeSourceRef.current;
    if (activeSource) {
      activeSource.onended = null;
      try {
        activeSource.stop();
      } catch {
        // ignore when node already stopped
      }
      activeSource.disconnect();
      activeSourceRef.current = null;
    }

    setIsPlaying(false);
    setPlaybackTarget(null);

    if (updateStatus) {
      setStatus("Playback stopped.");
    }
  }

  function getAudioContext(): AudioContext {
    audioContextRef.current ??= new AudioContext();
    return audioContextRef.current;
  }

  function startPlayback(
    audio: AudioData,
    target: Exclude<PlaybackTarget, null>,
    offsetSeconds = 0,
    customStatus?: string,
  ) {
    if (audio.length === 0 || audio.duration <= 0) return;

    stopPlayback(false);

    const context = getAudioContext();
    if (context.state === "suspended") {
      void context.resume();
    }

    const source = context.createBufferSource();
    const buffer = audioBufferFromAudioData(context, audio);
    const maxOffset = Math.max(0, audio.duration - 1 / audio.sampleRate);
    const safeOffset = Math.min(Math.max(0, offsetSeconds), maxOffset);

    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => {
      if (activeSourceRef.current !== source) return;

      activeSourceRef.current = null;
      setIsPlaying(false);
      setPlaybackTarget(null);
      setStatus("Playback finished.");
    };
    source.start(0, safeOffset);

    activeSourceRef.current = source;
    playbackStartTimeRef.current = context.currentTime - safeOffset;
    setIsPlaying(true);
    setPlaybackTarget(target);
    setStatus(customStatus ?? `Playing ${target} track.`);
  }

  function play(audio: AudioData | null, target: Exclude<PlaybackTarget, null>) {
    if (!audio) return;
    startPlayback(audio, target);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <section className="rounded-3xl border border-white/10 bg-slate-900/60 p-6 shadow-2xl shadow-black/30 backdrop-blur md:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">
          sonic-kit playground
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white md:text-5xl">
          Live Audio Pipeline Lab
        </h1>
        <p className="mt-4 max-w-3xl text-sm text-slate-300 md:text-base">
          One active track at a time, stop at any moment, and hear effect changes on the rendered
          track while it is playing.
        </p>

        <div className="mt-6 grid gap-3 md:grid-cols-[1fr_auto_auto_auto] md:items-end">
          <label className="block text-sm font-medium text-slate-200">
            Audio file
            <input
              className="mt-2 block w-full cursor-pointer rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-sm text-slate-200 file:mr-4 file:rounded-lg file:border-0 file:bg-cyan-500 file:px-3 file:py-2 file:font-semibold file:text-slate-950"
              type="file"
              accept="audio/*"
              onChange={(event) => handleFileChange(event.currentTarget.files?.[0] ?? null)}
            />
          </label>

          <button
            className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-40"
            disabled={!sourceAudio}
            onClick={() => play(sourceAudio, "source")}
          >
            Play source
          </button>

          <button
            className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-40"
            disabled={!renderedAudio}
            onClick={() => play(renderedAudio, "rendered")}
          >
            Play rendered (live)
          </button>

          <button
            className="rounded-xl border border-rose-300/40 bg-rose-400/10 px-4 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-400/20 disabled:opacity-40"
            disabled={!isPlaying}
            onClick={() => stopPlayback()}
          >
            Stop
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-300">{status}</p>
      </section>

      {sourceAudio && renderedAudio && (
        <>
          <section className="mt-6 grid gap-4 md:grid-cols-2">
            <article className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
              <h2 className="text-lg font-semibold text-white">Source</h2>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-300">
                  <dt>Duration</dt>
                  <dd>{sourceAudio.duration.toFixed(2)}s</dd>
                </div>
                <div className="flex justify-between text-slate-300">
                  <dt>Sample rate</dt>
                  <dd>{sourceAudio.sampleRate} Hz</dd>
                </div>
                <div className="flex justify-between text-slate-300">
                  <dt>Channels</dt>
                  <dd>{sourceAudio.numberOfChannels}</dd>
                </div>
                <div className="flex justify-between text-slate-300">
                  <dt>Samples</dt>
                  <dd>{sourceAudio.length}</dd>
                </div>
              </dl>
            </article>

            <article className="rounded-2xl border border-cyan-300/20 bg-slate-900/70 p-5">
              <h2 className="text-lg font-semibold text-white">Rendered Preview</h2>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-300">
                  <dt>Duration</dt>
                  <dd>{renderedAudio.duration.toFixed(2)}s</dd>
                </div>
                <div className="flex justify-between text-slate-300">
                  <dt>Sample rate</dt>
                  <dd>{renderedAudio.sampleRate} Hz</dd>
                </div>
                <div className="flex justify-between text-slate-300">
                  <dt>Channels</dt>
                  <dd>{renderedAudio.numberOfChannels}</dd>
                </div>
                <div className="flex justify-between text-slate-300">
                  <dt>Samples</dt>
                  <dd>{renderedAudio.length}</dd>
                </div>
              </dl>
              <p className="mt-4 text-xs text-cyan-200">
                Active player: {isPlaying ? playbackTarget ?? "none" : "none"}
              </p>
            </article>
          </section>

          <section className="mt-6 space-y-6 rounded-3xl border border-white/10 bg-slate-900/60 p-6">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-semibold text-white">Core Operations</h2>
                <button
                  type="button"
                  className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                  onClick={resetCoreOptions}
                >
                  Reset core
                </button>
                <button
                  type="button"
                  className="rounded-lg border border-rose-300/40 bg-rose-400/10 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-400/20"
                  onClick={resetAllOptions}
                >
                  Reset all
                </button>
              </div>
              <p className="mt-1 text-sm text-slate-300">All changes update the rendered preview live.</p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <SliderControl
                label="Trim start"
                min={0}
                max={sourceAudio.duration}
                step={0.01}
                value={draftSettings.trimStart}
                valueFormatter={value => `${value.toFixed(2)}s`}
                onChange={value => updateSetting("trimStart", value)}
              />
              <SliderControl
                label="Trim end"
                min={0}
                max={sourceAudio.duration}
                step={0.01}
                value={draftSettings.trimEnd}
                valueFormatter={value => `${value.toFixed(2)}s`}
                onChange={value => updateSetting("trimEnd", value)}
              />
              <SliderControl
                label="Gain"
                min={-24}
                max={24}
                step={1}
                value={draftSettings.gainDb}
                valueFormatter={value => `${value.toFixed(0)} dB`}
                onChange={value => updateSetting("gainDb", value)}
              />
              <SliderControl
                label="Normalize peak"
                min={-12}
                max={0}
                step={1}
                value={draftSettings.normalizePeakDb}
                valueFormatter={value => `${value.toFixed(0)} dBFS`}
                onChange={value => updateSetting("normalizePeakDb", value)}
              />
              <SliderControl
                label="Fade in"
                min={0}
                max={5}
                step={0.1}
                value={draftSettings.fadeIn}
                valueFormatter={value => `${value.toFixed(2)}s`}
                onChange={value => updateSetting("fadeIn", value)}
              />
              <SliderControl
                label="Fade out"
                min={0}
                max={5}
                step={0.1}
                value={draftSettings.fadeOut}
                valueFormatter={value => `${value.toFixed(2)}s`}
                onChange={value => updateSetting("fadeOut", value)}
              />
            </div>

            <label className="inline-flex items-center gap-3 rounded-xl border border-white/15 bg-slate-950/60 px-4 py-3 text-sm font-medium text-slate-200">
              <input
                type="checkbox"
                checked={draftSettings.reverse}
                onChange={event => updateSetting("reverse", event.currentTarget.checked)}
              />
              Reverse output
            </label>

            <div className="space-y-4 rounded-2xl border border-white/10 bg-slate-950/40 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-base font-semibold text-white">Filter</h3>
                <button
                  type="button"
                  className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                  onClick={resetFilterOptions}
                >
                  Reset filter
                </button>
                <button
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                    draftSettings.filterEnabled
                      ? "bg-cyan-400 text-slate-950"
                      : "bg-white/10 text-slate-200 hover:bg-white/20"
                  }`}
                  onClick={() => updateSetting("filterEnabled", !draftSettings.filterEnabled)}
                >
                  {draftSettings.filterEnabled ? "On" : "Off"}
                </button>
              </div>

              <div className={`space-y-4 ${draftSettings.filterEnabled ? "" : "pointer-events-none opacity-50"}`}>
                <FilterResponseChart
                  enabled={draftSettings.filterEnabled}
                  type={draftSettings.filterType}
                  frequency={draftSettings.filterFrequency}
                  q={draftSettings.filterQ}
                  gainDb={draftSettings.filterGainDb}
                  sampleRate={sourceAudio.sampleRate}
                />

                <div className="flex flex-wrap gap-2">
                  {FILTER_TYPES.map(type => (
                    <button
                      key={type}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition ${
                        draftSettings.filterType === type
                          ? "bg-indigo-400 text-slate-950"
                          : "bg-white/10 text-slate-200 hover:bg-white/20"
                      }`}
                      onClick={() => updateSetting("filterType", type)}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <SliderControl
                    label="Frequency"
                    min={40}
                    max={18000}
                    step={10}
                    value={draftSettings.filterFrequency}
                    valueFormatter={value => `${value.toFixed(0)} Hz`}
                    editableValue
                    onChange={value => updateSetting("filterFrequency", value)}
                  />
                  <SliderControl
                    label="Q"
                    min={0.1}
                    max={10}
                    step={0.01}
                    value={draftSettings.filterQ}
                    valueFormatter={value => value.toFixed(2)}
                    editableValue
                    onChange={value => updateSetting("filterQ", value)}
                  />
                  <SliderControl
                    label="Gain"
                    min={-24}
                    max={24}
                    step={0.1}
                    value={draftSettings.filterGainDb}
                    valueFormatter={value => `${value.toFixed(1)} dB`}
                    editableValue
                    onChange={value => updateSetting("filterGainDb", value)}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 rounded-2xl border border-white/10 bg-slate-950/40 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-base font-semibold text-white">Three-band EQ</h3>
                <button
                  type="button"
                  className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                  onClick={resetEqOptions}
                >
                  Reset EQ
                </button>
                <button
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                    draftSettings.eqEnabled
                      ? "bg-emerald-400 text-slate-950"
                      : "bg-white/10 text-slate-200 hover:bg-white/20"
                  }`}
                  onClick={() => updateSetting("eqEnabled", !draftSettings.eqEnabled)}
                >
                  {draftSettings.eqEnabled ? "On" : "Off"}
                </button>
              </div>

              <div className={`grid gap-4 md:grid-cols-2 ${draftSettings.eqEnabled ? "" : "pointer-events-none opacity-50"}`}>
                <SliderControl
                  label="Low gain"
                  min={-18}
                  max={18}
                  step={0.1}
                  value={draftSettings.lowGainDb}
                  valueFormatter={value => `${value.toFixed(1)} dB`}
                  editableValue
                  onChange={value => updateSetting("lowGainDb", value)}
                />
                <SliderControl
                  label="Mid gain"
                  min={-18}
                  max={18}
                  step={0.1}
                  value={draftSettings.midGainDb}
                  valueFormatter={value => `${value.toFixed(1)} dB`}
                  editableValue
                  onChange={value => updateSetting("midGainDb", value)}
                />
                <SliderControl
                  label="High gain"
                  min={-18}
                  max={18}
                  step={0.1}
                  value={draftSettings.highGainDb}
                  valueFormatter={value => `${value.toFixed(1)} dB`}
                  editableValue
                  onChange={value => updateSetting("highGainDb", value)}
                />
                <SliderControl
                  label="Output gain"
                  min={-18}
                  max={18}
                  step={0.1}
                  value={draftSettings.outputGainDb}
                  valueFormatter={value => `${value.toFixed(1)} dB`}
                  editableValue
                  onChange={value => updateSetting("outputGainDb", value)}
                />
                <SliderControl
                  label="Low frequency"
                  min={40}
                  max={600}
                  step={1}
                  value={draftSettings.lowFrequency}
                  valueFormatter={value => `${value.toFixed(0)} Hz`}
                  editableValue
                  onChange={value => updateSetting("lowFrequency", value)}
                />
                <SliderControl
                  label="Mid frequency"
                  min={200}
                  max={6000}
                  step={1}
                  value={draftSettings.midFrequency}
                  valueFormatter={value => `${value.toFixed(0)} Hz`}
                  editableValue
                  onChange={value => updateSetting("midFrequency", value)}
                />
                <SliderControl
                  label="High frequency"
                  min={1200}
                  max={18000}
                  step={1}
                  value={draftSettings.highFrequency}
                  valueFormatter={value => `${value.toFixed(0)} Hz`}
                  editableValue
                  onChange={value => updateSetting("highFrequency", value)}
                />
                <SliderControl
                  label="Mid Q"
                  min={0.2}
                  max={6}
                  step={0.01}
                  value={draftSettings.midQ}
                  valueFormatter={value => value.toFixed(2)}
                  editableValue
                  onChange={value => updateSetting("midQ", value)}
                />
              </div>
            </div>

            <EightBandEqPanel
              enabled={draftSettings.eightBandEqEnabled}
              bands={draftSettings.eightBandEqBands}
              outputGainDb={draftSettings.eightBandEqOutputGainDb}
              sampleRate={sourceAudio.sampleRate}
              onEnabledChange={enabled => updateSetting("eightBandEqEnabled", enabled)}
              onBandChange={updateEightBandEqBand}
              onOutputGainDbChange={value => updateSetting("eightBandEqOutputGainDb", value)}
              onPresetApply={applyEightBandEqPreset}
              onReset={resetEightBandEqOptions}
            />
          </section>
        </>
      )}

      <div className="pointer-events-none fixed right-4 top-4 z-50 md:right-6 md:top-6">
        <div
          className={`rounded-full border px-3 py-1 text-xs font-medium shadow-lg backdrop-blur transition-colors ${
            hasPendingSettings
              ? "border-amber-300/40 bg-amber-400/15 text-amber-100"
              : "border-white/15 bg-slate-900/60 text-slate-300"
          }`}
        >
          {hasPendingSettings ? "Applying changes..." : "Live preview ready"}
        </div>
      </div>
    </main>
  );
}


