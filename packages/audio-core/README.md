# @sonic-kit/audio-core

Lightweight TypeScript audio toolkit for non-destructive buffer operations, filters, and simple DSP pipelines.

## Features

- Immutable workflow with `AudioProject`
- Classic editing operations: trim, gain, fade, reverse, normalize
- Biquad Filter: `lowpass`, `highpass`, `peaking`, `lowshelf`, `highshelf`, `notch`, with analog-matched coefficients (see [Filter Design](#filter-design))
- Three-band EQ for quick tone shaping
- Eight-band parametric EQ with a free type, frequency, gain and Q per band, plus band configuration presets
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

## Exported API (Excerpt)

- `AudioProject`
- `createAudioData`, `cloneEmptyAudioData`
- `audioDataFromFile`, `audioDataFromAudioBuffer`, `audioBufferFromAudioData`
- `createBiquadCoefficients`, `clampFrequency`, `BiquadCoefficients`
- `getBiquadMagnitudeDb`, `filterTypeUsesGain`, `filterTypeUsesQ`
- `getEightBandEqResponseDb`, `EIGHT_BAND_EQ_BAND_COUNT`, `EIGHT_BAND_EQ_PRESETS`, `DEFAULT_EIGHT_BAND_EQ_BANDS`
- `EightBandEqBand`, `EightBandEqOptions`, `EightBandEqPreset`

## Scripts

```zsh
pnpm --filter @sonic-kit/audio-core test
pnpm --filter @sonic-kit/audio-core build
```

## Development

- Source: `packages/audio-core/src`
- Entry: `packages/audio-core/src/index.ts`
- Tests: `packages/audio-core/src/*.test.ts`

