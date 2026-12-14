# sonic-kit

TypeScript toolkit for non-destructive audio editing and filtering, with an interactive browser playground to try every operation.

[![Live Demo](https://img.shields.io/badge/Live-Demo-blue)](https://robinundersigned.github.io/Sonic-Kit/)

The repository is a pnpm monorepo:

| Path | Package | Purpose |
|------|---------|---------|
| [`packages/audio-core`](packages/audio-core/README.md) | `@sonic-kit/audio-core` | DSP library with editing operations, biquad filters, EQs and browser adapters |
| [`apps/playground`](apps/playground/README.md) | `playground` | React demo app to load audio, tweak parameters, render and compare results |

## Features

- Immutable, non-destructive processing with `AudioProject`
- Editing operations: trim, gain, fade in/out, normalize, reverse
- Biquad filter: `lowpass`, `highpass`, `peaking`, `lowshelf`, `highshelf`, `notch`
- Three-band EQ for quick tone shaping
- Eight-band parametric EQ with a free type, frequency, gain and Q per band, plus band configuration presets
- Streaming filter chain for real-time processing with click-free parameter changes
- Browser adapters for `File` <-> `AudioData` <-> `AudioBuffer`
- Playground with real-time filter and EQ changes during playback, worker-based rendering and interactive frequency response charts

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

Then open the Vite URL shown in your terminal.

The playground imports `@sonic-kit/audio-core` from its build output in `packages/audio-core/dist`, which is not committed. Build the core before the first start and after every change to it. While working on the core, keep the build running in watch mode in a second terminal:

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
| `pnpm --filter playground lint` | Lint the playground |
| `pnpm --filter playground build` | Type-check and build the playground to `apps/playground/dist` |
| `pnpm --filter playground preview` | Serve the playground build locally |

## Deployment

There is no deployment pipeline yet. The playground is a static single-page app without a backend, so it can be served by any static host:

```zsh
pnpm install --frozen-lockfile
pnpm --filter @sonic-kit/audio-core build
pnpm --filter playground build
```

Upload the contents of `apps/playground/dist`. Check the build locally with `pnpm --filter playground preview` first. Assets are referenced from the domain root; if the app is served from a subpath, set [`base`](https://vite.dev/config/shared-options.html#base) in `apps/playground/vite.config.ts`.

`@sonic-kit/audio-core` is not published to a registry. It is consumed as a workspace dependency (`workspace:*`) and ships ES modules with type declarations from `dist`.

## Architecture Decisions

- **Platform-independent core:** All processing works on plain `AudioData` objects with sample rate, channel count, length, duration and one `Float32Array` per channel. Browser APIs are only used in the adapters, so the DSP code runs and is tested in Node without a browser.
- **Immutable, non-destructive pipeline:** Every `AudioProject` operation returns a new project that records the operation. `render()` applies the recorded operations to the untouched source audio, so changing a parameter never processes already processed audio again.
- **Shared DSP math for audio and charts:** `createBiquadCoefficients`, `getBiquadMagnitudeDb` and `getEightBandEqResponseDb` are used for rendering, for the real-time effects and for the response charts, so the charts show exactly what you hear.
- **Analog-matched biquads:** The biquad coefficients are fitted to the analog filter shapes (Vicanek, "Matched Second Order Digital Filters") instead of using the bilinear transform, which compresses the response towards Nyquist. Slopes and bandwidths therefore stay the same when a filter moves to high frequencies. See [Filter Design](packages/audio-core/README.md#filter-design).
- **Real-time effects in an AudioWorklet:** The filter, the three-band EQ and the eight-band EQ run during playback in `apps/playground/src/worklets/filter-chain.worklet.ts`, using the core `StreamingFilterChain`. The main thread calculates the coefficients and sends them to the worklet on every control change, so changes are audible while a control is dragged. New coefficients are reached within 20 ms to avoid clicks. AudioWorklets require a secure context, so the playground must be opened via `localhost` or HTTPS.
- **Offline rendering in a Web Worker:** Trim, gain, fades, normalize and reverse change the whole buffer. The playground renders them in `apps/playground/src/workers/render.worker.ts` to keep the UI responsive, and swaps the playing buffer at the current position. The overall processing order is trim → gain → fade in/out → normalize → reverse in the worker, then filter → three-band EQ → eight-band EQ in the worklet.
- **Core consumed through its build output:** The playground uses the core like any external consumer, through the package exports in `dist`. This keeps the public API and its type declarations tested in practice, but requires building the core first.

## Tech Stack

- TypeScript and Vitest
- React 19, Vite and Tailwind CSS
- pnpm workspaces
