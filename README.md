# sonic-kit

TypeScript toolkit for non-destructive audio editing and filtering, with an interactive browser playground to try every operation and a browser-based multitrack DAW.

[![Live Playground](https://img.shields.io/badge/Live-Playground-blue)](https://robinundersigned.github.io/Sonic-Kit/playground/)
[![Live DAW](https://img.shields.io/badge/Live-DAW-blue)](https://robinundersigned.github.io/Sonic-Kit/daw/)

The repository is a pnpm monorepo:

| Path | Package | Purpose |
|------|---------|---------|
| [`packages/audio-core`](packages/audio-core/README.md) | `@sonic-kit/audio-core` | DSP library with editing operations, biquad filters, EQs and browser adapters |
| [`packages/audio-ui`](packages/audio-ui/README.md) | `@sonic-kit/audio-ui` | React controls and frequency response charts shared by both apps |
| [`apps/playground`](apps/playground/README.md) | `playground` | React demo app to load audio, tweak parameters, render and compare results |
| [`apps/daw`](apps/daw/README.md) | `daw` | Browser-based multitrack DAW with audio import, waveform timeline, synchronized playback, real-time effect chains and a mixer |

## Features

- Immutable, non-destructive processing with `AudioProject`
- Editing operations: trim, gain, fade in/out, normalize, reverse
- Biquad filter: `lowpass`, `highpass`, `peaking`, `lowshelf`, `highshelf`, `notch`
- Three-band EQ for quick tone shaping
- Eight-band parametric EQ with a free type, frequency, gain and Q per band, plus band configuration presets
- Streaming filter chain for real-time processing with click-free parameter changes
- Multi-level waveform peaks for fast waveform displays at every zoom level
- Browser adapters for `File` <-> `AudioData` <-> `AudioBuffer`
- Playground with real-time filter and EQ changes during playback, worker-based rendering and interactive frequency response charts
- DAW with multiple tracks, waveforms, a zoomable timeline, synchronized playback, a real-time effect chain per track and a mixer with volume, pan, mute, solo and level meters

## Requirements

- Node.js `^20.19.0`, `^22.13.0` or `>=24`, the versions supported by Vite, Vitest and ESLint
- pnpm 9: the exact version is pinned in the `packageManager` field of `package.json`, run `corepack enable` once to use it automatically

## Local Setup

From the project root:

```zsh
pnpm install
pnpm --filter @sonic-kit/audio-core build
pnpm playground
```

Start the DAW with `pnpm daw` instead. Then open the Vite URL shown in your terminal. The apps are served under their GitHub Pages paths, `/Sonic-Kit/playground/` and `/Sonic-Kit/daw/`.

The apps import `@sonic-kit/audio-core` from its build output in `packages/audio-core/dist`, which is not committed. Build the core before the first start and after every change to it. While working on the core, keep the build running in watch mode in a second terminal:

```zsh
pnpm --filter @sonic-kit/audio-core run build --watch
```

## Commands

Run all commands from the project root.

| Command | Description |
|---------|-------------|
| `pnpm playground` | Start the playground dev server |
| `pnpm --filter @sonic-kit/audio-core test` | Run the core tests in watch mode |
| `pnpm --filter @sonic-kit/audio-core run test --run` | Run the core tests once |
| `pnpm --filter @sonic-kit/audio-core build` | Build the core to `packages/audio-core/dist` |
| `pnpm --filter @sonic-kit/audio-ui run test --run` | Run the UI package tests once |
| `pnpm --filter @sonic-kit/audio-ui lint` | Lint the UI package |
| `pnpm --filter @sonic-kit/audio-ui typecheck` | Type-check the UI package |
| `pnpm --filter playground lint` | Lint the playground |
| `pnpm --filter playground build` | Type-check and build the playground to `apps/playground/dist` |
| `pnpm --filter playground preview` | Serve the playground build locally |
| `pnpm daw` | Start the DAW dev server |
| `pnpm --filter daw run test --run` | Run the DAW tests once |
| `pnpm --filter daw lint` | Lint the DAW |
| `pnpm --filter daw build` | Type-check and build the DAW to `apps/daw/dist` |
| `pnpm --filter daw preview` | Serve the DAW build locally |

## Deployment

The workflow `.github/workflows/deploy.yml` publishes both apps to GitHub Pages on every push to `main`, or when it is started manually:

| App | URL |
|-----|-----|
| Playground | https://robinundersigned.github.io/Sonic-Kit/playground/ |
| DAW | https://robinundersigned.github.io/Sonic-Kit/daw/ |

The workflow builds the core and both apps, copies `apps/playground/dist` and `apps/daw/dist` to `deploy/playground` and `deploy/daw`, and uploads `deploy` as the Pages artifact. `https://robinundersigned.github.io/Sonic-Kit/` itself has no page.

Both apps are static single-page apps without a backend, and their assets are referenced from the Pages paths. When the paths change, update [`base`](https://vite.dev/config/shared-options.html#base) in `apps/playground/vite.config.ts` and `apps/daw/vite.config.ts` together with the workflow. Check a build locally with `pnpm --filter playground preview` or `pnpm --filter daw preview` first.

`@sonic-kit/audio-core` is not published to a registry. It is consumed as a workspace dependency (`workspace:*`) and ships ES modules with type declarations from `dist`. `@sonic-kit/audio-ui` is consumed the same way, but from its TypeScript sources, so it needs no build.

## Architecture Decisions

The decisions below are summarized. [`docs/architecture-decisions.md`](docs/architecture-decisions.md) records all of them as ADRs with context, rationale, alternatives and consequences, plus open points.

- **Platform-independent core:** All processing works on plain `AudioData` objects with sample rate, channel count, length, duration and one `Float32Array` per channel. Browser APIs are only used in the adapters, so the DSP code runs and is tested in Node without a browser.
- **Immutable, non-destructive pipeline:** Every `AudioProject` operation returns a new project that records the operation. `render()` applies the recorded operations to the untouched source audio, so changing a parameter never processes already processed audio again.
- **Shared DSP math for audio and charts:** `createBiquadCoefficients`, `getBiquadMagnitudeDb` and `getEightBandEqResponseDb` are used for rendering, for the real-time effects and for the response charts, so the charts show exactly what you hear.
- **Analog-matched biquads:** The biquad coefficients are fitted to the analog filter shapes (Vicanek, "Matched Second Order Digital Filters") instead of using the bilinear transform, which compresses the response towards Nyquist. Slopes and bandwidths therefore stay the same when a filter moves to high frequencies. See [Filter Design](packages/audio-core/README.md#filter-design).
- **Real-time effects in an AudioWorklet:** The filter, the three-band EQ and the eight-band EQ run during playback in `apps/playground/src/worklets/filter-chain.worklet.ts`, using the core `StreamingFilterChain`. The main thread calculates the coefficients and sends them to the worklet on every control change, so changes are audible while a control is dragged. New coefficients are reached within 20 ms to avoid clicks. AudioWorklets require a secure context, so the apps must be opened via `localhost` or HTTPS. The DAW runs a chain of these effects per track in `apps/daw/src/worklets/effect-chain.worklet.ts`, see [DAW Architecture](apps/daw/README.md#architecture).
- **Offline rendering in a Web Worker:** Trim, gain, fades, normalize and reverse change the whole buffer. The playground renders them in `apps/playground/src/workers/render.worker.ts` to keep the UI responsive, and swaps the playing buffer at the current position. The overall processing order is trim → gain → fade in/out → normalize → reverse in the worker, then filter → three-band EQ → eight-band EQ in the worklet.
- **DAW state outside React:** The DAW keeps the arrangement as a serializable project in a Zustand store. Decoding, playback and waveform analysis run in plain classes that subscribe to the store, so React only renders and re-renders never interrupt playback. See [DAW Architecture](apps/daw/README.md#architecture).
- **Waveforms from multi-level peaks:** The DAW computes the waveform peaks of every file once in a Web Worker with `computeWaveformPeaks`. The timeline only draws the visible canvas tiles and reads each pixel column from the coarsest peak level that is fine enough, so long files stay fast at every zoom level.
- **Core consumed through its build output:** The apps use the core like any external consumer, through the package exports in `dist`. This keeps the public API and its type declarations tested in practice, but requires building the core first.
- **Shared UI as source package:** Controls and response charts of both apps live in `packages/audio-ui`. The apps compile its TypeScript sources directly, so changes need no build step, and Tailwind scans them via `@source` in the CSS entry of each app.

## Tech Stack

- TypeScript and Vitest
- React 19, Vite and Tailwind CSS
- Zustand in the DAW
- pnpm workspaces
