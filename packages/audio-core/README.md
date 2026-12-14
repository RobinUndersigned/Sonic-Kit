# @sonic-kit/audio-core

Lightweight TypeScript audio toolkit for non-destructive buffer operations, filters, and simple DSP pipelines.

## Features

- Immutable workflow with `AudioProject`
- Classic editing operations: trim, gain, fade, reverse, normalize
- Biquad Filter: `lowpass`, `highpass`, `peaking`, `lowshelf`, `highshelf`, `notch`, with analog-matched coefficients (see [Filter Design](#filter-design))
- Three-band EQ for quick tone shaping
- Eight-band parametric EQ with a free type, frequency, gain and Q per band, plus band configuration presets
- Streaming filter chain for real-time processing, for example in an `AudioWorkletProcessor`, with click-free parameter changes (see [Real-Time Processing](#real-time-processing))
- Multi-level waveform peaks for waveform displays at every zoom level (see [Waveform Peaks](#waveform-peaks))
- Browser adapters for `File` <-> `AudioData` <-> `AudioBuffer`
- Shared DSP math APIs for rendering and visualization

## Installation

In this monorepo, the package is used as a workspace dependency:

```zsh
pnpm --filter @sonic-kit/audio-core build
```

## Quick Start

```ts
import { AudioProject } from "@sonic-kit/audio-core";

const project = AudioProject
  .fromAudioData(inputAudio)
  .trim({ start: 0.5, end: 8.0 })
  .gain(-3)
  .fadeIn(0.2)
  .fadeOut(0.4)
  .filter({
    type: "lowpass",
    frequency: 8000,
    sampleRate: inputAudio.sampleRate,
    q: 0.707,
  })
  .normalize(-1);

const result = project.render();
console.log(result.duration);
```

## Filter Design

`createBiquadCoefficients` creates the filter shapes of the Audio EQ Cookbook, but fits the coefficients to the analog filter after Martin Vicanek, ["Matched Second Order Digital Filters"](https://vicanek.de/articles/BiquadFits.pdf) (2016), instead of using the bilinear transform. The bilinear transform compresses the response towards the Nyquist frequency, so a lowpass would get steeper and a bell narrower the higher its frequency. The matched coefficients keep the slopes and bandwidths of the analog filter up to Nyquist:

- `lowpass`, `highpass` and `peaking` match the analog response at the cutoff or center frequency.
- `lowshelf` and `highshelf` match the analog shelf at DC, at Nyquist and at the center frequency, or at 75 % of Nyquist for higher center frequencies.
- `notch` removes the center frequency completely.
- Cuts of `peaking`, `lowshelf` and `highshelf` are the exact inverse of the boost with the same absolute gain.

The filter, the three-band EQ and the eight-band EQ all use these coefficients.

## Eight-Band Parametric EQ

`eightBandEq` processes up to eight biquad bands in order, using the sample rate of the audio.

```ts
import { AudioProject } from "@sonic-kit/audio-core";

const result = AudioProject
  .fromAudioData(inputAudio)
  .eightBandEq({
    bands: [
      { type: "highpass", frequency: 80, q: 0.707 },
      { type: "notch", frequency: 50, q: 10 },
      { type: "peaking", frequency: 300, gainDb: -3, q: 1.2 },
      { type: "peaking", frequency: 3000, gainDb: 2.5, q: 1 },
      { type: "highshelf", frequency: 10000, gainDb: 2 },
      { type: "lowpass", frequency: 18000, enabled: false },
    ],
    outputGainDb: -1,
  })
  .render();
```

- `gainDb` is used by `peaking`, `lowshelf` and `highshelf`; `q` is used by all types except the shelves, which have a fixed slope. Use `filterTypeUsesGain` and `filterTypeUsesQ` to check a type.
- Disabled bands and gain bands at 0 dB are skipped.
- Frequencies above the Nyquist frequency are clamped like in `filter`.
- More than eight bands, non-positive frequencies or Q values, and non-finite gains throw a `RangeError`, also for disabled bands.

### Band Configurations

`EIGHT_BAND_EQ_PRESETS` contains ready-made band layouts: `standard`, `octave-bells`, `vocal-presence`, `bass-boost`, `telephone` and `hum-removal`. `DEFAULT_EIGHT_BAND_EQ_BANDS` is the neutral `standard` layout.

```ts
import { EIGHT_BAND_EQ_PRESETS } from "@sonic-kit/audio-core";

const preset = EIGHT_BAND_EQ_PRESETS.find(candidate => candidate.id === "vocal-presence");

const withPreset = preset
  ? project.eightBandEq({ bands: preset.bands, outputGainDb: preset.outputGainDb })
  : project;
```

### Frequency Response

`getEightBandEqResponseDb(options, frequency, sampleRate)` returns the combined response in dB, including the output gain. It uses the same coefficients as the rendering, so charts match the processed audio.

## Real-Time Processing

The buffer operations process a complete buffer at once. To change filters while audio is playing, `StreamingFilterChain` processes audio block by block, for example in an `AudioWorkletProcessor`, and keeps the filter state of every channel between the blocks:

```ts
import {
  createBiquadCoefficients,
  createThreeBandEqCoefficients,
  IDENTITY_BIQUAD,
  StreamingFilterChain,
  THREE_BAND_EQ_BAND_COUNT,
} from "@sonic-kit/audio-core";

const chain = new StreamingFilterChain({
  stageCount: 1 + THREE_BAND_EQ_BAND_COUNT,
  transitionLength: Math.round(sampleRate * 0.02),
});

chain.setChain(
  [
    highpassEnabled ? createBiquadCoefficients({ type: "highpass", frequency: 80, sampleRate }) : IDENTITY_BIQUAD,
    ...createThreeBandEqCoefficients({ lowGainDb: 3, midGainDb: 0, highGainDb: -2 }, sampleRate),
  ],
  -1,
);

// For every block, for example in AudioWorkletProcessor.process(inputs, outputs):
chain.process(inputs[0], outputs[0]);
```

- `setChain` moves linearly from the current coefficients and output gain to the new ones within `transitionLength` samples (20 ms in the example), so changes during playback do not click. With `0`, changes apply immediately.
- The number of stages is fixed, and the chain starts transparent. Use `IDENTITY_BIQUAD` for stages that are switched off, so the other stages keep their filter state. Gain filters at 0 dB are transparent as well.
- `createThreeBandEqCoefficients` returns the three stages of `threeBandEq` without its output gain; pass the output gain to `setChain`.
- With the same coefficients, the output equals the offline operations such as `threeBandEq` and `eightBandEq`.
- Chains with the wrong number of stages or with non-finite values throw a `RangeError` and keep the previous chain.

## Waveform Peaks

Drawing a waveform from the samples gets slow for long files: a zoomed-out view of a few minutes of audio has millions of samples per screen. `computeWaveformPeaks` summarizes the audio once. Every peak holds the lowest and the highest sample of a range of frames across all channels. The most detailed level summarizes `framesPerPeak` frames per peak (32 by default), every further level twice as many, down to a single peak.

`readWaveformColumns` then reads the lowest and the highest sample for consecutive columns, for example the pixel columns of a waveform display. It uses the coarsest level whose peaks are not wider than a column, so every zoom level costs about the same:

```ts
import { computeWaveformPeaks, readWaveformColumns } from "@sonic-kit/audio-core";

const peaks = computeWaveformPeaks(audio, { framesPerPeak: 16 });

// 800 columns from second 2 on, at 100 pixels per second.
const framesPerColumn = peaks.sampleRate / 100;
const { min, max } = readWaveformColumns(peaks, 2 * peaks.sampleRate, framesPerColumn, 800);

for (let column = 0; column < min.length; column++) {
  if (Number.isNaN(min[column])) continue;

  // Draw a vertical line from max[column] to min[column].
}
```

- The start frame and the frames per column may be fractional, so columns can follow every zoom level and scroll position. The column borders are rounded outward to whole peaks of the selected level.
- Columns outside the audio are `NaN`, also for a negative start frame.
- Every level has its own `Float32Array`s, so a Web Worker can compute the peaks and transfer them to the main thread without copying.
- Frames per peak that are not a positive integer, a non-finite start frame, frames per column that are not a positive finite number and column counts that are not a non-negative integer throw a `RangeError`.

## Exported API (Excerpt)

- `AudioProject`
- `createAudioData`, `cloneEmptyAudioData`
- `audioDataFromFile`, `audioDataFromAudioBuffer`, `audioBufferFromAudioData`
- `createBiquadCoefficients`, `clampFrequency`, `BiquadCoefficients`, `IDENTITY_BIQUAD`
- `getBiquadMagnitudeDb`, `filterTypeUsesGain`, `filterTypeUsesQ`
- `createThreeBandEqCoefficients`, `THREE_BAND_EQ_BAND_COUNT`, `ThreeBandEqOptions`
- `getEightBandEqResponseDb`, `EIGHT_BAND_EQ_BAND_COUNT`, `EIGHT_BAND_EQ_PRESETS`, `DEFAULT_EIGHT_BAND_EQ_BANDS`
- `EightBandEqBand`, `EightBandEqOptions`, `EightBandEqPreset`
- `StreamingFilterChain`, `StreamingFilterChainOptions`
- `computeWaveformPeaks`, `readWaveformColumns`, `WaveformPeaks`, `WaveformPeakLevel`, `WaveformPeaksOptions`, `WaveformColumns`

## Scripts

```zsh
pnpm --filter @sonic-kit/audio-core test
pnpm --filter @sonic-kit/audio-core build
```

## Development

- Source: `packages/audio-core/src`
- Entry: `packages/audio-core/src/index.ts`
- Tests: `packages/audio-core/src/*.test.ts`

