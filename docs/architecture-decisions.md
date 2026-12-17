# Architecture Decisions

This document records the architecture decisions made in Sonic Kit up to commit `26b11d6` (17 December 2026). Each decision comes with its context, rationale, alternatives and consequences.

## Reading Notes

- **Sources:** The project keeps no formal ADRs. The entries are reconstructed from the "Architecture Decisions" and "Architecture" sections of the READMEs, from code comments, from the code and from the git history (11 commits from 14 to 17 December 2026, all by the same author on `main`). READMEs, code and comments are in English, so quotes from them are reproduced verbatim.
- **Rationale:** Without a suffix, it is stated in the repository as is (README, code comment or commit). **(inferred)** means it was concluded from code and context and should be confirmed by the author.
- **Alternatives:** **Replaced (documented)** was actually part of the project and was superseded, as can be read in the git history. **Conceivable** was not implemented and comes from the analysis. Its advantages and disadvantages are assessments, not measurements.
- **Status:** *Accepted* applies today. *Revised* means the decision was changed over the course of the project. The entry then describes the current state and names the earlier one.
- **Verified** means the statement was checked at `26b11d6` with a command (type check, build, code search).
- **Structure:** The 28 entries (A to F) are followed by "Open Points" (undecided questions and known limitations), "Observations" (findings from the analysis, none of which were changed) and "Recording New Decisions".

## System Overview

```mermaid
flowchart LR
  PG["apps/playground<br/>Offline rendering and real-time effects"]
  DAW["apps/daw<br/>Arrangement, effect chains, mixer"]
  UI["packages/audio-ui<br/>Controls and charts (TS sources)"]
  CORE["packages/audio-core<br/>DSP without browser dependency (dist)"]
  PG --> UI
  DAW --> UI
  PG --> CORE
  DAW --> CORE
  UI --> CORE
```

## Recurring Themes

1. **One math for everything.** Offline rendering, real-time processing and frequency-response charts all calculate with the same core functions (ADR-06, 09, 10, 11).
2. **Computation off the UI thread.** Effects run in the AudioWorklet, whole buffers and waveform analyses in Web Workers, and only visible tiles are drawn (ADR-13, 14, 15, 24).
3. **No clicks.** Every change during playback is smoothed: effects glide within 20 ms, faders and pan with a 10 ms time constant, and starts, stops and reorderings fade out and in over 5 ms (ADR-11, 19, 20, 21).
4. **Immutable data with stable references.** Operations and project changes create new objects, and unchanged parts keep their identity. This lets the engine and the worklet detect what changed with a simple comparison (ADR-08, 16, 17, 20).
5. **State and audio outside React.** React only renders. Store, engine, asset library and meters are plain classes, and the hot paths write directly to the DOM (ADR-17, 18, 25).
6. **No infrastructure.** Static apps, everything runs locally in the browser (ADR-04, 07).

## Overview

| ID | Decision | Status | Since |
|----|----------|--------|-------|
| [ADR-01](#adr-01) | Monorepo with pnpm workspaces | Accepted | `e1213e8` |
| [ADR-02](#adr-02) | Core consumed through its build output (`dist`) | Accepted | `e1213e8` |
| [ADR-03](#adr-03) | `audio-ui` as a TypeScript source package without a build | Accepted | `1c47906` |
| [ADR-04](#adr-04) | Two static apps without a backend on GitHub Pages | Accepted | `3906b70`, `3fb8a0a` |
| [ADR-05](#adr-05) | Technology stack and compiler options | Accepted | `e1213e8`, `3fb8a0a` |
| [ADR-06](#adr-06) | Platform-independent core on a plain `AudioData` type | Accepted | `e1213e8` |
| [ADR-07](#adr-07) | Decoding with the browser's `decodeAudioData` | Accepted | `e1213e8`, `3fb8a0a` |
| [ADR-08](#adr-08) | Immutable, non-destructive pipeline (`AudioProject`) | Accepted | `e1213e8` |
| [ADR-09](#adr-09) | Analog-matched biquads (Vicanek) instead of cookbook coefficients | Revised | `5ed75cb` |
| [ADR-10](#adr-10) | Shared DSP math for hearing and seeing | Accepted | `e1213e8`, `76cd875`, `d365933`, `1c47906` |
| [ADR-11](#adr-11) | Streaming filter chain with a fixed number of stages | Accepted | `76cd875` |
| [ADR-12](#adr-12) | Multi-level waveform peaks in the core | Accepted | `3fb8a0a` |
| [ADR-13](#adr-13) | Real-time effects in the AudioWorklet | Revised | `d365933`, `1c47906` |
| [ADR-14](#adr-14) | Whole-buffer operations in a Web Worker (playground) | Revised | `e1213e8`, `d365933` |
| [ADR-15](#adr-15) | Waveform analysis in a Web Worker (DAW) | Accepted | `3fb8a0a` |
| [ADR-16](#adr-16) | Project model as serializable plain data, samples kept outside | Accepted | `3fb8a0a` |
| [ADR-17](#adr-17) | Zustand vanilla store with pure update functions | Accepted | `3fb8a0a` |
| [ADR-18](#adr-18) | Audio outside React, `Daw` as composition root | Accepted | `3fb8a0a` |
| [ADR-19](#adr-19) | Audio graph and scheduling on the audio clock | Accepted | `3fb8a0a`, `1c47906`, `26b11d6` |
| [ADR-20](#adr-20) | Per-track effect chains with click-free changes | Accepted | `1c47906` |
| [ADR-21](#adr-21) | Mixer with linear gains, `StereoPannerNode` and smoothing | Accepted | `26b11d6` |
| [ADR-22](#adr-22) | Level meters with sample peaks, one animation loop and a cubic scale | Accepted | `26b11d6` |
| [ADR-23](#adr-23) | Latency compensation of the playback position | Accepted | `3fb8a0a` |
| [ADR-24](#adr-24) | Timeline of virtualized canvas tiles | Accepted | `3fb8a0a` |
| [ADR-25](#adr-25) | Separate view store and direct DOM updates | Accepted | `3fb8a0a`, `26b11d6` |
| [ADR-26](#adr-26) | Custom controls and native browser interactions | Accepted | `3fb8a0a`, `1c47906`, `26b11d6` |
| [ADR-27](#adr-27) | Test strategy: unit tests for pure logic, no test gate in CI | Accepted | `e1213e8` |
| [ADR-28](#adr-28) | Documentation in the repository, one README per package and app | Accepted | `e1213e8` |

## Chronology

| Date | Commit | Decisions |
|------|--------|-----------|
| 2026-12-14 | `e1213e8` Publish current state | Core and playground: monorepo, core through `dist`, `AudioData` and `AudioProject`, cookbook biquads, all operations and effects in the render worker, unit tests, READMEs (ADR-01, 02, 05 to 08, 10, 14, 27, 28) |
| 2026-12-14 | `5ed75cb` Switch Vincanek (sic) filter calculation | Switch from cookbook to analog-matched coefficients (ADR-09) |
| 2026-12-14 | `76cd875` Add identity biquad and three band eq coefficients | `StreamingFilterChain`, `IDENTITY_BIQUAD`, 3-band coefficients as a separate function (ADR-10, 11) |
| 2026-12-14 | `d365933` Add streaming filter chain for real time processing | Filters and EQs move from the render worker into an AudioWorklet (ADR-10, 13, 14) |
| 2026-12-14 | `3906b70` CI_ Deploy to github pages | Pages deployment of the playground at `/Sonic-Kit/` (ADR-04) |
| 2026-12-14 | `9cc82d5`, `095f66a`, `db15f46` | README maintenance |
| 2026-12-14 | `3fb8a0a` Add daw project and deployment workflow | DAW app with store, engine, asset library, peaks, timeline. Both apps under `/playground` and `/daw` (ADR-04, 05, 07, 12, 15 to 19, 23 to 26) |
| 2026-12-14 | `1c47906` Implement effects catalogue, effects panel, fx drag and drop, … | Effect chains in the worklet, effects catalogue, knobs, extraction of `audio-ui` (ADR-03, 10, 13, 19, 20, 26) |
| 2026-12-17 | `26b11d6` Add mixer panel, solo, mute, pan and faders | Mixer and level meters (ADR-19, 21, 22, 25, 26) |

---

## A. Repository, Build and Operations

<a id="adr-01"></a>

### ADR-01: Monorepo with pnpm workspaces

**Status:** Accepted · **Since:** `e1213e8` · **Evidence:** `pnpm-workspace.yaml` (`apps/*`, `packages/*`), root `package.json` (`packageManager` pinned to pnpm 9.14.4 with a hash), README ("The repository is a pnpm monorepo")

**Context.** The project consists of a library (`audio-core`), shared UI (`audio-ui`, since `1c47906`) and two apps (playground, DAW since `3fb8a0a`) that evolve together.

**Decision.** One repository with pnpm workspaces. Packages reference each other with `workspace:*`, and nothing is published to a registry. The root scripts `playground` and `daw` start the dev servers.

**Rationale (inferred).** A change to the core and its use in the apps go through a single commit and a single review. There is no publishing process and no version management between the packages. pnpm keeps the dependencies of each package strictly separate.

**Alternatives.**
- *Conceivable:* npm or Yarn workspaces. Functionally similar, but dependency resolution is less strict.
- *Conceivable:* Nx or Turborepo for a task graph and build cache. Worthwhile with more packages and long builds, but extra overhead with four packages.
- *Conceivable:* separate repositories with a published core. Clean versioning, but every change needs a release and a version bump.

**Consequences.** The build order (core before apps) has to be observed by hand or in CI (ADR-02). The root has no script that builds or tests everything, and the `test` script is a placeholder (ADR-27).

<a id="adr-02"></a>

### ADR-02: Core consumed through its build output (`dist`)

**Status:** Accepted · **Since:** `e1213e8` · **Evidence:** `packages/audio-core/package.json` (`main`, `types`, `exports` point to `dist`), README ("Core consumed through its build output")

**Context.** The core is plain TypeScript without a bundler. Apps and `audio-ui` need it at development time and at build time.

**Decision.** `exports` points to `./dist/index.js` and `./dist/index.d.ts`, and the core is built with `tsc -p tsconfig.json`. The apps use the core like an external consumer.

**Rationale.** "This keeps the public API and its type declarations tested in practice, but requires building the core first." Forgotten exports in `index.ts` or faulty declarations show up immediately, because the apps only see what the package exports.

**Alternatives.**
- *Conceivable:* Consume the sources directly (`exports` pointing to `src/index.ts`, as with `audio-ui`, ADR-03). No build and instant updates in the dev server, but the public API would never be checked as a package. In addition, the core does not fit the compiler options of the apps, see below.
- *Conceivable:* TypeScript project references (`tsc -b`). Incremental build without consuming `dist`, but a more complex configuration.
- *Conceivable:* A Vite alias to `src`. Hot reload, but it bypasses the `exports` of the package.
- *Implemented as a convenience:* a running `tsc --watch` for the core (README: "keep `pnpm --filter @sonic-kit/audio-core run build --watch` running").

**Consequences.**
- Every change to the core requires a build. CI builds the core first, and `audio-ui` also requires a built core (README of `audio-ui`).
- `tsc` also compiles the tests, so the 7 test files of the core end up in `dist` as `*.test.js` and `*.test.d.ts` (14 files) (see "Observations").
- **Verified:** If the core were consumed as source, it would fall under the stricter options of the apps. `tsc --noEmit --verbatimModuleSyntax --erasableSyntaxOnly` in the core reports 23 errors in the source files: 21× TS1484 (type imports without `type`) and 2× TS1294 (parameter properties in the constructor of `AudioProject`). The tests add 6 more TS1484 errors. Going through `dist` therefore also keeps the packages apart at the compiler level. This is a side effect and not documented as an intention.

<a id="adr-03"></a>

### ADR-03: `audio-ui` as a TypeScript source package without a build

**Status:** Accepted · **Since:** `1c47906` · **Evidence:** `packages/audio-ui/package.json` (`private`, `exports` pointing to `./src/index.ts`), `packages/audio-ui/README.md` ("Consumed as source"), `packages/audio-ui/tsconfig.json` (comment "the apps consume the TypeScript sources directly")

**Context.** The effects area of the DAW needed the same controls and EQ charts as the playground. They lived in `apps/playground/src/components` and `…/utils` and were moved to `packages/audio-ui/src` in `1c47906` (Git detects the files as renamed).

**Decision.** A private package whose `exports` point directly to the TypeScript sources. The apps compile it with their own Vite and TypeScript setup. Because Tailwind only finds class names inside the app directory, each app includes the sources in its CSS with `@source "../../../packages/audio-ui/src"`. `react` is a `peerDependency`, and the core is a regular dependency.

**Rationale.** "The package therefore has no build step, and changes show up in running dev servers immediately. It is only used inside the monorepo and is not published."

**Alternatives.**
- *Replaced (documented):* The controls stayed in the source tree of the playground. The DAW would have had to copy them or import them from the playground.
- *Conceivable:* Build the package (Vite library mode or tsup) and consume `dist`, as with the core. Publishable, but with a build and watch step, and the CSS would have to be shipped along.
- *Conceivable:* Copy the components into both apps. No package coupling, but the copies would drift apart.
- *Conceivable:* A component library with Storybook. Good isolation and documentation, but additional maintenance effort.

**Consequences.**
- There is no `build` script. The CI step "Build audio ui" therefore does nothing (see "Observations"). Type checking, lint and tests run through their own scripts.
- The package only works in this monorepo with Vite and Tailwind.
- The core is consumed here through `dist`, so the charts also need a built core.

<a id="adr-04"></a>

### ADR-04: Two static apps without a backend on GitHub Pages

**Status:** Accepted · **Since:** `3906b70` (playground), `3fb8a0a` (two apps) · **Evidence:** `.github/workflows/deploy.yml`, `apps/*/vite.config.ts` (`base`), root README ("Deployment")

**Context.** All processing runs in the browser, and no server is needed anywhere.

**Decision.** Playground and DAW are static single-page apps. A GitHub Actions workflow runs on every push to `main` or manually: `pnpm install --frozen-lockfile` with Node 24, build of core, playground and DAW (the "Build audio ui" step has no target, see "Observations"), copying of the two `dist` folders to `deploy/playground` and `deploy/daw`, and publishing of `deploy` as a Pages artifact. The Vite `base` is `/Sonic-Kit/playground` and `/Sonic-Kit/daw`, without a trailing slash (Vite adds it, verified). The root URL has no page. A `concurrency` group cancels older deployments that are still running.

**Rationale (inferred).** No operating costs and no server to maintain. HTTPS is included, and AudioWorklets need a secure context (ADR-13). Audio files never leave the machine.

**Alternatives.**
- *Replaced (documented):* In `3906b70`, only the playground was served at `/Sonic-Kit/` and `apps/playground/dist` was published directly. With the second app, `3fb8a0a` switched to sub-paths and a shared artifact folder.
- *Conceivable:* Netlify, Vercel or Cloudflare Pages. Preview deployments per pull request and custom HTTP headers are possible.
- *Conceivable:* A dedicated server or container. Only worthwhile if features such as saving or sharing need a backend.
- *Conceivable:* Two separate Pages repositories, one per app. Clear separation, but a duplicated pipeline.

**Consequences.**
- There is no server-side state. A project is lost on reload because neither `localStorage` nor IndexedDB is used (verified). Saving is on the roadmap.
- GitHub Pages does not allow custom HTTP headers. Cross-origin isolation and therefore `SharedArrayBuffer` are not available (inferred). The project does not use `SharedArrayBuffer` (verified) and exchanges data between threads by message (ADR-13, 15).
- Paths in `base` and in the workflow have to be changed together (README). Whether the pipeline runs were successful was not verified.
- The pipeline runs neither tests nor lint (ADR-27).

<a id="adr-05"></a>

### ADR-05: Technology stack and compiler options

**Status:** Accepted · **Since:** `e1213e8` (core, playground), `3fb8a0a` (DAW, Zustand) · **Evidence:** `package.json` and `tsconfig*.json` files, root README ("Tech Stack")

**Context.** Four packages in one repository need a common toolset for types, build, UI and tests. The DSP library should run without a browser and be testable (ADR-06).

**Decision.**
- **Language:** TypeScript 6 and ES modules (`"type": "module"`) in all packages. `strict` is set explicitly in the core and is active in apps and `audio-ui` through the TypeScript 6 default (verified).
- **Core:** Target ES2022 with `module: ESNext`, `moduleResolution: Bundler` and `declaration`. Only the browser adapter needs the DOM types.
- **Apps and `audio-ui`:** Target ES2023 with `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` and `noEmit`. The apps build with `tsc -b && vite build`: `tsc` only checks the types, and Vite produces the bundle.
- **Front end:** React 19, Vite 8 and Tailwind CSS 4. Zustand 5 only in the DAW (ADR-17).
- **Tooling:** Vitest 4 and ESLint 10 with `typescript-eslint`, `react-hooks` and `react-refresh` (apps and `audio-ui`).

**Rationale (inferred).** The compiler options of the apps match the Vite template. The types secure the large data models (operations union, project model, message protocol of the worklet). Vitest uses the Vite pipeline and runs without a browser.

**Alternatives (conceivable).**
- Svelte, Solid or Vue instead of React: less re-rendering overhead. The DAW bypasses React in the hot paths anyway (ADR-25).
- Webpack or plain esbuild instead of Vite, Jest instead of Vitest.
- CSS Modules or Vanilla Extract instead of Tailwind.
- State management: see ADR-17.
- Formatting and lint: Prettier is present as a dev dependency but not configured. Biome would be an all-in-one alternative.

**Consequences.** `erasableSyntaxOnly` forbids enums, namespaces and parameter properties in apps and `audio-ui`. The core does not have these options (see the check in ADR-02). `strict` is not set in the `tsconfig.app.json` files of the apps, it depends on the TypeScript 6 default.

---

## B. Core and DSP

<a id="adr-06"></a>

### ADR-06: Platform-independent core on a plain `AudioData` type

**Status:** Accepted · **Since:** `e1213e8` · **Evidence:** `packages/audio-core/src/types.ts`, `audio-data.ts`, `browser-audio-adapter.ts`, README ("Platform-independent core")

**Context.** The DSP logic (operations, filters, EQs, peaks) should be testable and reusable everywhere: in the main thread, in a Web Worker, in the AudioWorklet and in Node.

**Decision.** All algorithms work on `AudioData`: sample rate, channel count, length, duration and one `Float32Array<ArrayBuffer>` per channel. Browser APIs only appear in `browser-audio-adapter.ts` (`audioDataFromFile`, `audioDataFromAudioBuffer`, `audioBufferFromAudioData`). The core has no runtime dependencies.

**Rationale.** "Browser APIs are only used in the adapters, so the DSP code runs and is tested in Node without a browser." (Inferred) The same modules run in the worker and in the worklet scope, which have no DOM: the processor of the DAW uses `StreamingFilterChain` directly from the core.

**Alternatives (conceivable).**
- `AudioBuffer` as the data type. No custom type needed, but it is only available in the browser, not in workers and worklets, and not in Node without a polyfill.
- Processing only with native Web Audio nodes in an `OfflineAudioContext`. No custom DSP code, but not testable in Node, and normalizing, reversing and custom filter shapes cannot be expressed.
- A single interleaved `Float32Array`. One buffer, simpler transfer and WAV export, but more awkward for per-channel DSP.

**Consequences.**
- Every boundary to the browser copies data. `createAudioData` copies the channels, and the adapters copy in both directions. This keeps `AudioData` immutable, but costs memory and time. The DAW deliberately avoids the copy in the peak worker (ADR-15).
- The DAW hardly uses `AudioData`. It decodes on its own and works with `AudioBuffer` (ADR-18). From the core, it only needs DSP building blocks (ADR-08).

<a id="adr-07"></a>

### ADR-07: Decoding with the browser's `decodeAudioData`

**Status:** Accepted · **Since:** `e1213e8` (core adapter), `3fb8a0a` (DAW) · **Evidence:** `browser-audio-adapter.ts`, `apps/daw/src/audio/asset-library.ts`, DAW README ("decodes files with `decodeAudioData`")

**Context.** Audio files in arbitrary formats have to become PCM data without a backend.

**Decision.** The browser decodes. For this, the core adapter creates a short-lived `AudioContext` and closes it afterwards. The DAW decodes with the context of the session and keeps the `AudioBuffer`. Files that cannot be decoded are reported (`failedFileNames`), and the remaining ones are imported anyway.

**Rationale (inferred).** No codec code in the bundle, and all formats supported by the browser work immediately. Decoding runs in native code. The decoded buffer is available at the sample rate of the context, so no resampling of its own is needed.

**Alternatives (conceivable).**
- WASM decoder (for example ffmpeg.wasm): uniform formats across all browsers, but large bundles and more maintenance.
- Custom WAV parser: small, but only one format.
- WebCodecs `AudioDecoder`: streaming is possible, but more manual work per codec.

**Consequences.** Which formats work depends on the browser. The sample rate of a session is that of the `AudioContext`. Charts query it there (`Daw.getSampleRate`), and the call creates the context and therefore belongs behind a user gesture (ADR-18).

<a id="adr-08"></a>

### ADR-08: Immutable, non-destructive pipeline (`AudioProject`)

**Status:** Accepted · **Since:** `e1213e8` · **Evidence:** `packages/audio-core/src/audio-project.ts`, `types.ts` (`AudioOperation`), README ("Immutable, non-destructive pipeline")

**Context.** Parameters such as trim, gain, fades, normalize, filter and EQ are changed interactively. Repeated editing must not degrade the quality.

**Decision.** `AudioProject` has a private constructor and is created with `fromAudioData`. Every operation (`trim`, `gain`, `fadeIn`, `fadeOut`, `reverse`, `normalize`, `filter`, `threeBandEq`, `eightBandEq`) returns a new project that appends an entry of the discriminated union `AudioOperation`. `render()` applies the list to the untouched source material, and `getOperations()` makes it readable.

**Rationale.** "changing a parameter never processes already processed audio again." (Inferred) A list of immutable, simple records is well suited for comparing and saving.

**Alternatives (conceivable).**
- Modify the buffer in place. Memory-friendly, but destructive: no way back to the original and quality loss on repetition.
- Store every intermediate state. Undo is trivial, but memory grows with every step.
- Build a Web Audio node graph. Real-time capable, but normalize and reverse are not nodes (ADR-14).

**Consequences.**
- Every `render()` recomputes the whole chain. The playground therefore renders in a worker and debounces (ADR-14).
- Only the playground uses `AudioProject` (in `render.worker.ts`). The DAW works with the Web Audio graph and the DSP building blocks of the core (ADR-11, 19). For the planned WAV export, it is therefore open how the DAW renders offline (see "Open Points").

<a id="adr-09"></a>

### ADR-09: Analog-matched biquads (Vicanek) instead of cookbook coefficients

**Status:** Revised · **Since:** `5ed75cb` · **Evidence:** `packages/audio-core/src/dsp-math.ts`, `packages/audio-core/README.md` ("Filter Design"), root README ("Analog-matched biquads")

**Context.** The first version (`e1213e8`) computed the coefficients directly from the formulas of the Audio EQ Cookbook, i.e. with the bilinear transform. The commit "Switch Vincanek filter calculation" (sic) replaced it.

**Decision.** `createBiquadCoefficients` still returns the filter shapes of the cookbook (`lowpass`, `highpass`, `peaking`, `lowshelf`, `highshelf`, `notch`), but adapts the coefficients to the analog filter after Martin Vicanek ("Matched Second Order Digital Filters", 2016). Low-pass and high-pass filters and the bell match the analog response at the cutoff or center frequency. Shelving filters are matched at DC, Nyquist and the center frequency, and for high center frequencies at 75% of Nyquist (`MAX_SHELF_MATCH_OMEGA`, "where it stays well-conditioned"). Cuts of the bell and the shelves are the exact inverse of the boost with the same magnitude.

**Rationale.** The bilinear transform compresses the frequency response toward the Nyquist frequency: "a lowpass would get steeper and a bell narrower the higher its frequency." With matched coefficients, the slope steepness and bandwidth of the analog filter are preserved up to Nyquist. Thanks to the exact inverse, boost and cut cancel each other out.

**Alternatives.**
- *Replaced (documented):* Cookbook formulas with the bilinear transform. Simple and widespread, but the shape is distorted at high frequencies.
- *Conceivable:* Oversampling the EQ. The shape is kept, but it costs more CPU, additional filters and latency.
- *Conceivable:* Designs with a prescribed gain at Nyquist (for example after Orfanidis). A similar goal, different trade-offs.
- *Conceivable:* Native `BiquadFilterNode`. No custom DSP code, but cookbook behavior, and the math could not be shared with charts and offline rendering (ADR-10).

**Consequences.** `dsp-math.ts` is considerably more complex: the change touched 291 lines there (+207/−84) and added 94 lines of tests. Results deviate from standard biquads in the upper frequency range. Offline rendering, real time and charts follow automatically because they use the same function (ADR-10).

<a id="adr-10"></a>

### ADR-10: Shared DSP math for hearing and seeing

**Status:** Accepted · **Since:** `e1213e8` (offline, charts), `76cd875` (3-band coefficients), `d365933` (real time), `1c47906` (DAW) · **Evidence:** root README ("Shared DSP math for audio and charts"), `apps/daw/src/effects/effect-stages.ts` and `effect-response.ts`

**Context.** Frequency response charts should show exactly what you hear. At the same time, the same filter runs in three places: offline (`AudioProject`), in real time (`StreamingFilterChain`) and in the charts.

**Decision.** One source for all three. `createBiquadCoefficients` produces the coefficients, `getBiquadMagnitudeDb` and `getEightBandEqResponseDb` compute the magnitude response from the same coefficients, and `createThreeBandEqCoefficients` combines the three bands (from `76cd875` on, also used by the offline path). In the DAW, `getEffectStages` translates the effect settings into biquad stages. The audio path and `effect-response.ts` use the same stages.

**Rationale.** "so the charts show exactly what you hear" (README) and "The audio processing and the response charts both use them, so the charts show exactly what is heard" (`effect-stages.ts`). (Inferred) A single implementation cannot drift apart. The core test `matches the offline eight-band EQ when processed in render quanta` compares the offline and streaming paths.

**Alternatives (conceivable).**
- `BiquadFilterNode.getFrequencyResponse()` for the charts. Needs an `AudioContext` and follows the browser's math, not the project's own.
- A separate analytical approximation just for the charts. Simple, but with a risk of drift.
- Measure the output signal with an FFT or an `AnalyserNode`. Shows reality, but without a test signal it does not provide a stable reference curve.

**Consequences.** The effect model is tied to biquad stages with an output gain. New effect types such as compressor, delay or reverb need a different model (see "Open Points"). The coefficients are computed in the main thread and sent to the worklet as numbers (ADR-13, 20).

<a id="adr-11"></a>

### ADR-11: Streaming filter chain with a fixed number of stages

**Status:** Accepted · **Since:** `76cd875` · **Evidence:** `packages/audio-core/src/streaming-filter-chain.ts` and `.test.ts`, `packages/audio-core/README.md` ("Real-Time Processing")

**Context.** Changes during playback cannot be heard click-free and with low latency through offline rendering (ADR-13). The core needed a filter that works block by block and whose parameters can be changed without clicks.

**Decision.** `StreamingFilterChain` sends blocks through a fixed number of biquad stages and an output gain, and keeps the filter state per channel between blocks.
- **Fixed number of stages:** `setChain` only accepts chains with exactly `stageCount` stages. Disabled stages are `IDENTITY_BIQUAD`. Invalid chains and non-finite values are rejected.
- **Coefficient interpolation:** New coefficients and the new gain are reached linearly over `transitionLength` samples. After that, the chain jumps to the exact target values so that rounding errors do not accumulate.
- **Direct Form I:** The state consists of past input and output values (x1, x2, y1, y2).
- **Precision:** Coefficients and state are `Float64Array`, only input and output are `Float32Array`.

**Rationale (documented in comments).**
- The linear interpolation stays stable "because the stable region of `(a1, a2)` is convex".
- Direct Form I "keeps no coefficients in its state": the state consists only of the last two input and output values. (Inferred) A coefficient change can therefore not leave stale state values that cause jumps in the output.
- The fixed number of stages means that "the real-time processing can glide between all settings of an effect, including bypass, without resetting its filter states" (`effect-stages.ts`).
- The result matches offline processing, independent of the block length (tests with arbitrary block lengths, also during a transition).
- (Inferred) `Float64` limits the rounding errors of recursive filters at low frequencies.

**Alternatives (conceivable).**
- Transposed Direct Form II: fewer state values, but the states depend on the coefficients, and a change can produce jumps in the output.
- State variable filter: modulation-friendly, but a different parameterization. The matched biquads (ADR-09) and the charts (ADR-10) could not be mapped onto it 1:1.
- Smooth the parameters and recompute the coefficients for every sample: correct, but expensive with trigonometry per sample and band.
- Run the old and the new chain in parallel and crossfade: double the CPU during the transition, and the state is not carried over.
- Native `BiquadFilterNode`: smooths by itself, but without the project's own math.

**Consequences.**
- Every effect type has a constant number of stages: filter 1, 3-band EQ 3, 8-band EQ 8. A disabled band still occupies a stage.
- The chain also computes when bypassed. Only the silence detection of the DAW saves CPU (ADR-20).
- Offline (`applyBiquadFilter`, Float32 output) and streaming are separate loops. A test ensures that they agree.

<a id="adr-12"></a>

### ADR-12: Multi-level waveform peaks in the core

**Status:** Accepted · **Since:** `3fb8a0a` · **Evidence:** `packages/audio-core/src/waveform-peaks.ts`, `packages/audio-core/README.md` ("Waveform Peaks"), DAW README ("Virtualized canvas tiles")

**Context.** The timeline shows waveforms of long files at zoom levels from 0.5 to 1000 pixels per second.

**Decision.** `computeWaveformPeaks` builds a pyramid. The finest level combines `framesPerPeak` frames (default 32, the DAW uses 16) into one pair of the smallest and largest sample across all channels. Each coarser level combines two peaks of the previous one until a single peak remains. `readWaveformColumns` reads arbitrary columns from the coarsest level whose peaks are not wider than one column, and rounds the column edges outward to whole peaks.

**Rationale.** "so long files stay fast at every zoom level": zoomed-out views do not visit every sample.

**Alternatives (conceivable).**
- Walk through the samples directly on every draw. Simple, but the effort grows with the file length.
- A single fixed peak level. Cheap, but when zooming out many peaks land on one pixel, and when zooming in it is too coarse.
- Peaks per channel. A separate stereo display, but double the memory.
- Store peaks in files in advance. Not possible without a backend.

**Consequences.**
- The coarser levels together cost at most as much memory as the finest one (a factor of 2 per level).
- All channels are combined into one envelope, so differences between left and right are not visible.
- The levels are `Float32Array<ArrayBuffer>` and can be transferred between worker and main thread (ADR-15). The pure functions are tested in Node.

---

## C. Threading and Real Time

<a id="adr-13"></a>

### ADR-13: Real-time effects in the AudioWorklet

**Status:** Revised · **Since:** `d365933` (playground), `1c47906` (DAW) · **Evidence:** `apps/playground/src/audio/effect-chain.ts`, `apps/playground/src/worklets/filter-chain.worklet.ts`, `apps/daw/src/audio/effect-chain-node.ts`, `apps/daw/src/worklets/effect-chain.worklet.ts`, READMEs of root, playground and DAW

**Context.** In `e1213e8`, filters and EQs ran in the render worker like all other operations (ADR-14): every parameter change recomputed the whole buffer and swapped it. The commit `d365933` ("Add streaming filter chain for real time processing") moved the effects into an AudioWorklet and removed all filter and EQ fields from the render settings of the worker.

**Decision.** Filter, 3-band EQ and 8-band EQ run as an `AudioWorkletProcessor` in the audio thread and process the signal with `StreamingFilterChain` (ADR-11). The main thread computes the coefficients with the core (ADR-10) and sends them to the processor as a message. The processing order in the playground is: trim, gain, fades, normalize and reverse in the worker, then filter, 3-band EQ and 8-band EQ in the worklet. The playground has one chain with 12 stages (1 + 3 + 8) for the whole playback, the DAW one chain per track with an arbitrary effect list (ADR-20). The playground loads the module through a Vite import (`?worker&url`). The DAW loads it together with the `AudioContext`, and until it is ready, the tracks play without effects.

**Rationale.**
- Playground README: the effects run in the AudioWorklet, "so changes are audible while you drag a control".
- DAW README: the transitions last 20 ms, "short enough to follow a turned knob without audible lag".
- (Inferred) The audio thread computes in fixed blocks, independent of the load in the UI thread. Recomputing whole buffers for every knob step would not be sustainable with several tracks.

**Alternatives.**
- *Replaced (documented):* Recompute effects offline in the web worker and swap the buffer. This is a simple data flow, but every change needs a pass over the whole file and is only audible after rendering. For trim, gain, fades, normalize and reverse, this path remains in the playground (ADR-14).
- *Conceivable:* Native nodes (a `BiquadFilterNode` chain). No custom worklet code and no messages, but the browser's math replaces the project's own (ADR-09, 10), and chart and sound could drift apart.
- *Conceivable:* `ScriptProcessorNode`. Deprecated and runs in the main thread.
- *Conceivable:* DSP in WebAssembly in the worklet. Worthwhile for heavy DSP, not necessary for biquads (inferred).

**Consequences.**
- AudioWorklets only exist in secure contexts. Over HTTP with a host other than `localhost`, "the real-time effects cannot load and only the source can be played" (playground README). Both apps report this with an error message ("Open the … via localhost or HTTPS").
- The worklet scope has no DOM types. Both worklet files declare `AudioWorkletProcessor` and `registerProcessor` themselves ("The DOM library has no types for the AudioWorkletGlobalScope").
- Playground and DAW have two separate implementations of the chain (see "Observations").
- The effects are loaded asynchronously in the DAW. Loading has a status (`idle`, `loading`, `ready`, `failed`), and the effects panel shows "Loading effects…" or the error, respectively.

<a id="adr-14"></a>

### ADR-14: Whole-buffer operations in a web worker (playground)

**Status:** Revised (narrowed) · **Since:** `e1213e8`, narrowed in `d365933` · **Evidence:** `apps/playground/src/workers/render.worker.ts`, `render-worker-types.ts`, `App.tsx`, root README ("Offline rendering in a Web Worker"), playground README

**Context.** Operations such as trim, gain, fades, normalize and reverse change the whole buffer. Normalize needs the peak value of the whole file, and reverse and trim access arbitrary positions (inferred), so they cannot be streamed block by block.

**Decision.** The playground renders these operations with `AudioProject` (ADR-08) in a web worker. Changes are debounced by 120 ms (`RENDER_SETTINGS_APPLY_DEBOUNCE_MS`). Every request carries a `requestId`, and responses to outdated requests are discarded. The result replaces the playing buffer at the current playback position ("Live update applied."). Request and response go through `postMessage` without a transfer list, so the audio data is copied on every change.

**Rationale.** Playground README: "Worker-based rendering of trim, gain, fades, normalize and reverse for better UI responsiveness". Rendering keeps the interface usable while the computation runs.

**Alternatives.**
- *Replaced (documented):* Filters and EQs in the worker as well (state of `e1213e8`), see ADR-13.
- *Conceivable:* Render in the main thread. No message traffic, but the interface freezes with long files.
- *Conceivable:* `OfflineAudioContext`. Native speed, but normalize and reverse are not nodes, and the chain would no longer be the same as in `AudioProject` (ADR-08).
- *Conceivable:* Gain and fades as real-time automation of `GainNode`s. This saves the re-rendering, but breaks the uniform model.

**Consequences.** Changes to trim, gain, fades, normalize and reverse are only audible after debouncing and rendering. The DAW does not use this path. How it will edit clips in the future (roadmap 3) and export them (roadmap 4) is open (see "Open Points").

<a id="adr-15"></a>

### ADR-15: Waveform analysis in a web worker (DAW)

**Status:** Accepted · **Since:** `3fb8a0a` · **Evidence:** `apps/daw/src/workers/waveform-peaks.worker.ts`, `apps/daw/src/audio/asset-library.ts`, DAW README ("Asset library")

**Context.** For every imported file, the multi-level peaks (ADR-12) are computed, which takes a noticeable amount of time for long files.

**Decision.** `AssetLibrary` creates a single module worker on demand. It passes copies of the channel data to it (`slice()`, as a transfer), the worker computes `computeWaveformPeaks` with 16 frames per peak and transfers the peak buffers back. Until the peaks are ready, the clip shows "· analyzing…". Responses for assets that have been released in the meantime are discarded. An error in the worker is reported with `console.error`, and the clip then stays at "analyzing…".

**Rationale (from code comments).**
- 16 frames per peak: "The timeline zooms in to 1000 pixels per second. With a device pixel ratio of 3, a device pixel then covers 16 frames at 48 kHz, so the most detailed level is never coarser than a drawn column."
- Copy of the channels: "Copies, because transferring the channels of the buffer itself would detach them from the audio playback."
- `AudioData` is built directly in the worker: "Built directly instead of with createAudioData, which would copy the transferred channels."

**Alternatives.**
- *Conceivable:* Compute the peaks in the main thread. Simpler, but it blocks when importing long files (inferred).
- *Conceivable:* Transfer the channel data of the `AudioBuffer` instead of copying it. Saves memory and time, but detaches the `AudioBuffer` from playback. A new buffer would then have to be created.
- *Conceivable:* A worker pool. Faster with many files at once, but more administration.
- *Conceivable:* Deliver the peaks as files in advance. Not possible without a backend and with user files.

**Consequences.** On import, the channel data briefly exists twice in memory. The worker lives as long as the library. A running analysis is not aborted, its response is only discarded (inferred from the discarding of responses).

---

## D. DAW Architecture

<a id="adr-16"></a>

### ADR-16: Project model as serializable plain data, samples kept outside

**Status:** Accepted · **Since:** `3fb8a0a` · **Evidence:** `apps/daw/src/project/project-types.ts`, `project.ts`, DAW README ("Serializable project model")

**Context.** The DAW is meant to get undo, saving and export (roadmap 3 and 4). For this, the state must be small, copyable and free of browser objects.

**Decision.**
- `Project = { assets: Record<AssetId, AudioAsset>, tracks: Track[], master: { volume } }`. `AudioAsset` only has `id`, `name` and `duration`.
- `Clip = { id, assetId, start, offset, duration }`, all times in seconds.
- `Track = { id, name, clips, effects, volume, pan, muted, soloed }`. `Effect` is a discriminated union (`filter`, `three-band-eq`, `eight-band-eq`) with `id` and `enabled`.
- All types are `readonly`. IDs are random hex strings (`createRandomId`, 8 bytes from `crypto.getRandomValues`). `addAudioTracks` takes a `createId` function and can therefore be tested deterministically.
- `AudioBuffer` and peaks live in the `AssetLibrary` and are linked through the `assetId`. `removeTrack` removes assets that no track uses anymore.

**Rationale.** DAW README: "The samples are not part of the project, which keeps it small enough for undo, saving and export."

**Alternatives (conceivable).**
- Samples or `AudioBuffer` in the state. Access would be direct, but the project would not be serializable, and undo steps would become expensive.
- Time in samples or beats instead of seconds. Samples would be sample-accurate, beats tempo-synchronous (see tempo under open points). Seconds are independent of sample rate and tempo and the simplest unit for the current state (inferred).
- Normalized structure (clips and effects in their own tables with foreign keys). Better for global queries, more laborious for changes and serialization.
- Object model with classes and methods. Encapsulates logic, but is not trivially serializable and invites mutation.
- `crypto.randomUUID()` instead of custom hex IDs. A standard format, but longer.

**Consequences.** Every import creates new tracks (a limitation in the README). The project contains no reference to the source file, so a saved project will later need its own storage for the audio data (roadmap 4: IndexedDB).

<a id="adr-17"></a>

### ADR-17: Zustand vanilla store with pure update functions

**Status:** Accepted · **Since:** `3fb8a0a` · **Evidence:** `apps/daw/src/project/project-store.ts`, `project.ts`, `track-effects.ts`, `track-mixer.ts`, `daw-hooks.ts`, DAW README

**Context.** UI and audio engine must share the same project state, and the engine runs outside of React (ADR-18).

**Decision.** A store from `zustand/vanilla` (`createStore<ProjectState>()`) holds a single field `project`. Changes are pure functions `Project → Project` in `project.ts`, `track-effects.ts` and `track-mixer.ts`, and their result replaces the project in the store. It is never mutated. The functions
- validate their inputs (`RangeError`, for example for a negative start, an invalid position in the effect chain, volume or pan),
- return the same object when there is nothing to do (for example `removeTrack` of an unknown track or an unchanged volume),
- preserve the identity of all unchanged parts (tracks, clips, effects). The tests check this with `toBe`.

React reads through `useStore(store, selector)` (`useProject`), the engine through `store.subscribe`.

**Rationale.** DAW README: "Every change creates a new project object in a Zustand store, the single source of truth for the UI and the audio engine." (Inferred) Zustand needs no React, is small, and selectors limit re-renders. The stable references turn change detection into a `===` comparison: the engine only reschedules tracks whose `clips` array has changed, and only sends the effects whose object has changed to the worklet (ADR-19, 20).

**Alternatives (conceivable).**
- Redux Toolkit. Actions, devtools and time travel fit undo well, but bring more scaffolding.
- `useReducer` with context. The state would live in React and contradict ADR-18.
- Immer. Updates are written as mutations, and structural sharing is automatic. Solved by hand today and secured by tests.
- Jotai, Valtio or MobX. Fine-grained reactivity, but proxy and mutation models fit a plain-data project poorly.
- Command list (event sourcing). Very good for undo and collaboration, but more structure than needed so far.

**Consequences.** The update functions can be tested without React and audio (`project.test.ts`, `track-effects.test.ts`, `track-mixer.test.ts`). Undo can later build on project snapshots because unchanged parts are shared (inferred). A function that needlessly creates new objects triggers rescheduling or messages. Everything stays functionally correct, it would only show up in the load.

<a id="adr-18"></a>

### ADR-18: Audio outside of React, `Daw` as the composition root

**Status:** Accepted · **Since:** `3fb8a0a` · **Evidence:** `apps/daw/src/main.tsx`, `daw.ts`, `daw-hooks.ts`, `audio/create-lazy-audio-context.ts`

**Context.** Playback, decoding and analysis must not be tied to the lifecycle of React components. Browsers also only start audio after a user gesture.

**Decision.**
- `Daw` (`daw.ts`) is the composition root. It holds `store`, `assets` (`AssetLibrary`), `engine` (`AudioEngine`) and `meters` (`LevelMeterLoop`) and offers the use cases as methods. `removeTrack` removes the track and releases unused assets, `importAudioFiles` decodes with `Promise.allSettled`, imports the readable files and reports the others as `failedFileNames`.
- `main.tsx` creates exactly one instance outside of React and passes it on through `DawContext`.
- `daw-hooks.ts` binds state to React: `useSyncExternalStore` for transport, effect status and waveform peaks, `useProject` for the store.
- The `AudioContext` is created lazily (`createLazyAudioContext`) on the first import or the first playback.

**Rationale.**
- `main.tsx`: "Lives outside React, so that the audio session survives re-renders and the double effects of StrictMode."
- DAW README: "so re-renders never interrupt playback. The `AudioContext` is created on the first import or playback, because browsers only start audio output after a user gesture."

**Alternatives (conceivable).**
- Engine in a hook or context provider with `useRef` and `useEffect`. Fewer files, but the audio lifecycle would depend on components, and StrictMode would create instances twice.
- Module-global singletons. Simple, but not injectable and hard to test.
- A DI container. More effort without a gain for a single composition.
- A state machine (for example XState) for transport and import. Makes transitions explicit, but is an additional dependency.

**Consequences.** `Daw.getSampleRate()` creates the context on demand: "so call it only after a user gesture, for example once a track exists" (comment in `daw.ts`). `Daw`, `AudioEngine` and `AssetLibrary` have no tests because they need Web Audio, workers and `File` APIs (ADR-27).

<a id="adr-19"></a>

### ADR-19: Audio graph and scheduling on the audio clock

**Status:** Accepted · **Since:** `3fb8a0a` (skeleton), `1c47906` (effects), `26b11d6` (mixer) · **Evidence:** `apps/daw/src/audio/audio-engine.ts`, `clip-playback.ts`, DAW README ("Audio engine")

**Context.** Multiple tracks must start in sample-accurate sync, and changes during playback (project change, seek, removing a track) must neither crackle nor interrupt unchanged tracks.

**Decision.** The `AudioEngine` builds one channel per track:

```mermaid
flowchart LR
  subgraph Track["per track (TrackChannel)"]
    direction LR
    V["Clips<br/>AudioBufferSourceNode + GainNode"] --> IN["input<br/>GainNode"]
    IN --> FX["EffectChainNode<br/>(AudioWorklet)"]
    FX --> FD["fader<br/>GainNode"]
    FD --> PAN["StereoPannerNode"]
  end
  PAN --> MASTER["master<br/>GainNode"]
  PAN -.-> TM["PeakMeter<br/>of the track"]
  MASTER --> OUT["AudioContext.destination"]
  MASTER -.-> MM["PeakMeter<br/>master"]
```

Until the effect processor is loaded, `input` leads directly into the fader ("Until then, effects are bypassed."). After that, an `EffectChainNode` is wired in between for each track. It starts transparent and glides into the effects, so switching does not click even during playback.

Further specifics:

- Clips are `AudioBufferSourceNode`s scheduled on the audio clock. They start 50 ms in the future (`START_DELAY`) so that all tracks hit the same frame. `getClipPlayback(clip, position)` is a pure function that computes the delay, offset and duration of a clip relative to the position.
- Starts and stops in the middle of the audio get 5 ms fades (`FADE_TIME`). The beginning of a file gets no fade-in ("the beginning of a file keeps its attack"). If a fade-in is still running, the fade-out waits for its end, "so that the gain automation stays in chronological order".
- The graph is only created on demand (first project content or `play()`) so that the effects are loaded before the first playback.
- The engine subscribes to the store. On project changes, it only reschedules tracks whose `clips` array has a different reference. Volume, pan, mute, solo and effects need no rescheduling.
- Removed tracks leave the graph with a delay of 100 ms (`CHANNEL_RELEASE_DELAY_MS`) so that their clips can fade out.
- `checkEnd` detects the end of the project via `setTimeout`. `seek` during playback restarts, and `stop()` jumps to 0.

**Rationale.** DAW README: "The engine schedules the clips as `AudioBufferSourceNode`s on the audio clock, 50 ms ahead, so that all tracks start on the same frame. Starts and stops inside the audio get 5 ms fades against clicks. Project changes during playback only reschedule the changed tracks."

**Alternatives.**
- *Conceivable:* Mixer and scheduler in the AudioWorklet. Full control and the same code for real time and export, but all buffers would have to go into the worklet, and clip scheduling, fades and pan would have to be built from scratch.
- *Conceivable:* A scheduler with lookahead via `setInterval`. More flexible for loops and tempo changes, but more complex. For fixed clips, scheduling ahead of time is enough (inferred).
- *Conceivable:* Restart all tracks on every change. Simpler, but it audibly interrupts unchanged tracks.
- *Conceivable:* `MediaElementAudioSourceNode` or streaming. Less memory for long files, but without sample-accurate synchronization.

**Consequences.**
- Clips are scheduled in advance on the audio clock, whereas the end of the project is detected by the main thread via `setTimeout` (`checkEnd`). It can therefore deviate slightly from the audible end (inferred).
- The engine is coupled to Web Audio and cannot be tested in Node. Only the pure building blocks are tested (`clip-playback`, `effect-chain-messages`, `effect-chain-renderer`, `peak-meter`).
- For the WAV export (roadmap 4), the graph would have to be rebuilt in an `OfflineAudioContext` or the engine reworked so that it accepts an arbitrary context (see "Open Points").

<a id="adr-20"></a>

### ADR-20: Per-track effect chains with click-free changes

**Status:** Accepted · **Since:** `1c47906` · **Evidence:** `apps/daw/src/audio/effect-chain-node.ts`, `effect-chain-messages.ts`, `apps/daw/src/worklets/effect-chain-renderer.ts`, `effect-chain.worklet.ts`, `apps/daw/src/effects/effect-stages.ts`, DAW README ("Real-time effect chains", "Click-free changes")

**Context.** Each track needs a chain of filter and EQs that can be operated without clicks during playback: changing parameters, adding, removing, bypassing and reordering effects.

**Decision.**
- *Model:* The effects are stored in processing order as plain data in `Track.effects` (ADR-16). A bypassed effect keeps its position and settings.
- *Main thread to worklet:* `EffectChainNode` is an `AudioWorkletNode` with a fixed stereo configuration. `createEffectChainMessages(previous, next, sampleRate)` compares the effect lists. If the count, IDs and order stay the same, an `update-effect` is sent for every effect whose object has changed. Otherwise `set-chain` replaces the whole chain. There is also `dispose`.
- *Worklet:* `EffectChainRenderer` gives every effect its own `StreamingFilterChain` (ADR-11), "so changing one effect does not disturb the others". Added effects glide in from transparent, removed ones glide to transparent and are then discarded. When reordering, the track fades out for 5 ms, the chain switches in the silence, and a 5 ms fade-in follows. If all inputs are silent and all transitions have finished, the processing is skipped and silence is output.
- *Number of stages:* Each effect type has a fixed number of stages (`STAGE_COUNTS`: filter 1, 3-band EQ 3, 8-band EQ 8), independent of the settings.

**Rationale.**
- DAW README: "Effects glide to new settings within 20 ms, short enough to follow a turned knob without audible lag." and "Reordering would continue the filter states in another order and click, so the track fades out for 5 ms, the chain switches in silence and the track fades in again."
- DAW README: "Once a track is silent and its filter tails have decayed, the chain stops processing, which saves CPU and avoids slow subnormal numbers." The code says: "Processing silence would let the filter states decay into subnormal numbers, which are very slow on many CPUs. The states are frozen instead, they are inaudible anyway."
- `effect-chain-node.ts`: "A fixed stereo layout keeps the filter states of both channels while sources start and stop. Mono sources are mixed to both channels, as the destination would do."
- `effect-chain-renderer.ts`: "Direct Form I reads every input sample before it writes the output sample, so the units can process in place."

**Alternatives.**
- *Conceivable:* One `AudioWorkletNode` per effect. Simpler processors, but more nodes, and reordering via `connect` would also have to be smoothed.
- *Conceivable:* Native `BiquadFilterNode`s (see ADR-13).
- *Conceivable:* When reordering, run the old and the new chain in parallel and crossfade. No fade-out to silence, but double the computing load during the crossfade.
- *Conceivable:* Reset the states when reordering. That cuts off the decay of the filters and probably clicks (inferred). Continuing the states in the new order also clicks according to the README.
- *Conceivable:* Always send the whole chain. Simpler, but every knob movement would transfer the data of all effects.

**Consequences.**
- The message reduction only works if unchanged effects keep their object identity (ADR-17).
- Bypassed effects continue to run through the stages as an identity and cost CPU until the silence optimization kicks in.
- The effect model is tied to biquad stages with an output gain (ADR-10), new effect types need a different model.
- The worklet ignores updates for unknown effect IDs because an update and a removal can cross each other.
- `effect-chain-messages` and `EffectChainRenderer` are tested without Web Audio. The behavior of the `AudioWorkletNode` in the browser is not.

<a id="adr-21"></a>

### ADR-21: Mixer with linear gains, `StereoPannerNode` and smoothing

**Status:** Accepted · **Since:** `26b11d6` · **Evidence:** `apps/daw/src/project/track-mixer.ts`, `apps/daw/src/audio/audio-engine.ts`, `apps/daw/src/mixer/`, DAW README ("Mixer")

**Context.** Each track needs volume, pan, mute and solo, plus a master volume. The values should belong to the project and be changeable during playback without crackling.

**Decision.**
- *Model:* `volume`, `pan`, `muted` and `soloed` live in the track, `master.volume` in the project. The volume is a linear gain from 0 to `MAX_VOLUME = 2` (+6 dB), default 1 (0 dB). The pan ranges from −1 to +1. `track-mixer.ts` changes the values with pure functions and determines the audible tracks (`getAudibleTrackIds`).
- *Audio:* Fader and master are `GainNode`s, the pan is a `StereoPannerNode`. Mute and solo set the fader gain to 0. Several solos are possible, and a muted track stays silent even when soloed.
- *Smoothing:* Fader, pan and master glide via `setTargetAtTime` with the time constant `MIXER_SMOOTHING_TIME` = 10 ms.
- *Mono:* The fader plays mono files on both channels, like the effect chain.

**Rationale.**
- DAW README: "Volume, pan, mute and solo of every track and the master volume are part of the project, so they will be part of undo, saving and export."
- DAW README: "Fader and pan glide to new values with a time constant of 10 ms, which avoids zipper noise while a fader is dragged."
- (Inferred) Web Audio parameters are linear, so the linear gain is the natural model, and dB is only the display (`mixer-scales.ts`). The native panner saves custom DSP code. `setTargetAtTime` can be overwritten with a new target at any time.

**Alternatives (conceivable).**
- dB as the model value. More direct for the display, but −∞ needs a special case.
- A custom constant-power pan law (center −3 dB), implemented with splitter, gains and merger or in the worklet. Audibly more neutral, but more code.
- Mute and solo by disconnecting. Saves CPU, but needs graph changes and clicks without a fade.
- Linear ramps (`linearRampToValueAtTime`) instead of `setTargetAtTime`. A fixed duration, but overlapping ramps have to be managed.

**Consequences.**
- Limitation caused by the `StereoPannerNode` (DAW README): "for stereo tracks, it adds the opposite channel to the side the track is panned to. A track with identical channels panned hard left is therefore 6 dB louder on the left than in the center."
- The scale of fader and level is nonlinear (ADR-22), the model stays linear.

<a id="adr-22"></a>

### ADR-22: Level meter with sample peaks, one animation loop and a cubic scale

**Status:** Accepted · **Since:** `26b11d6` · **Evidence:** `apps/daw/src/audio/peak-meter.ts`, `apps/daw/src/mixer/meter-ballistics.ts`, `level-meter-loop.ts`, `mixer-scales.ts`, DAW README ("Level meters")

**Context.** Each track and the master show a level with peak hold. The display should run smoothly during playback without burdening React.

**Decision.**
- *Measurement:* `PeakMeter` hooks in after the panner of each track and after the master gain ("so the meters show what reaches the output"). It splits the signal into left and right and reads the sample peaks of the last 2048 frames from two `AnalyserNode`s.
- *Ballistics:* Bars fall at 20 dB per second, the peak-hold line stays for 1 s, and the highest peak stays until it is reset by a click.
- *Loop:* `LevelMeterLoop` runs a single `requestAnimationFrame` loop for all meters, as long as the transport is running and until all meters have settled. Listeners write directly into the DOM (ADR-25).
- *Scale:* Meter and fader share a cubic scale (cube root of the gain relative to +6 dB), with marks at +6, 0, −6, −12, −24, −48 dB and −∞.
- If the `AudioContext` is not running (`state !== "running"`), the engine delivers silence. (Inferred) The analyzers of a suspended context would otherwise keep the last level.

**Rationale.**
- `peak-meter.ts`: "Samples per measurement, about 43 ms at 48 kHz. Longer than a display frame, so no peak falls between frames."
- `level-meter-loop.ts`: "Listeners get every change, so meters can update the DOM directly instead of rendering React components on every frame."
- DAW README on the scale: "unlike a linear gain scale, it still shows quiet signals, and unlike a linear dB scale, it gives the range around 0 dB the most room."

**Alternatives.**
- *Conceivable:* True peak with oversampling or a loudness measurement (RMS, LUFS). More informative for overload and loudness, but needs a custom measurement algorithm in the worklet.
- *Conceivable:* Measure in the worklet and report via message. Exact peaks per block, but message traffic and a custom processor.
- *Conceivable:* One animation loop per meter or React state per frame.
- *Conceivable:* A linear gain scale or a linear dB scale (see the quote above).

**Consequences.** The display only captures sample peaks: "peaks between samples and loudness are not measured" (DAW README). Per frame and meter, the loop reads two time-domain windows. Ballistics and scales are pure functions and tested (`meter-ballistics`, `level-meter-loop`, `peak-meter`, `mixer-scales`).

<a id="adr-23"></a>

### ADR-23: Latency compensation of the playback position

**Status:** Accepted · **Since:** `3fb8a0a` · **Evidence:** `apps/daw/src/audio/audio-engine.ts` (`getPosition`, `getOutputLatency`), DAW README ("Latency compensation")

**Context.** The audio clock runs ahead of what the listener actually hears: the browser buffers, and audio interfaces or system-wide processing can add further latency.

**Decision.** The playhead shows the audible position: `getPosition()` = start position + `max(0, context.currentTime − getOutputLatency(context) − startTime)`. `getOutputLatency` is `baseLatency + (outputLatency ?? 0)`. When pausing, the audible position is retained as well.

**Rationale.** DAW README: "Audio interfaces and system-wide audio processing can add 200 ms of output latency and more; without the compensation, the playhead would run ahead of the sound."

**Alternatives (conceivable).**
- No compensation (position = context time). Simple, but visibly too early with large latency.
- A fixed offset adjustable by the user. Works everywhere, but needs calibration.
- `AudioContext.getOutputTimestamp()`. Gives the position of the currently audible sample, but is not available in all browsers (inferred, not verified).

**Consequences.** The code notes: "Safari does not report the output latency." There, the playhead can run slightly ahead of the sound (limitation in the DAW README).

---

## E. UI and Rendering

<a id="adr-24"></a>

### ADR-24: Timeline made of virtualized canvas tiles

**Status:** Accepted · **Since:** `3fb8a0a` · **Evidence:** `apps/daw/src/timeline/tile-range.ts`, `timeline-view-store.ts`, `draw-waveform.ts`, `zoom.ts`, DAW README ("Virtualized canvas tiles")

**Context.** The timeline shows the ruler and waveforms at zoom levels from 0.5 to 1000 pixels per second and for projects of any length.

**Decision.** Ruler and waveforms are drawn in canvas tiles of 512 pixels width (`TILE_WIDTH`). Only the visible tiles and those that are less than half a view width away exist (`useVisibleTiles`). `getTileRange` determines the tiles of a strip for a visible range. `drawWaveform` renders with `devicePixelRatio`, one column per device pixel, and reads the columns with `readWaveformColumns` from the coarsest sufficiently fine peak level (ADR-12).

**Rationale.**
- `tile-range.ts`: "Only these tiles are rendered, so that long strips at high zoom levels do not need huge canvases."
- `timeline-view-store.ts`: The tiles stay near the view, "so that scrolling does not reveal tiles before they are drawn".
- DAW README: "so the timeline stays fast at every zoom level and project length."

**Alternatives.**
- *Conceivable:* One full-width canvas per clip. Simple, but it becomes very wide at high zoom. Browsers limit the canvas size (inferred, limits not verified).
- *Conceivable:* SVG or DOM elements per peak. Easy to style, but slow with thousands of elements.
- *Conceivable:* One canvas for the visible area that is completely redrawn on every scroll or zoom. No tile management, but every scroll costs a full redraw.
- *Conceivable:* WebGL or `OffscreenCanvas` in a worker. Scales further, but significantly more effort.
- *Conceivable:* A library such as wavesurfer.js or peaks.js. Faster to get started, but the custom peak pyramid (ADR-12) and the DAW timeline would have to be adapted.

**Consequences.** The tile resolution follows the `devicePixelRatio`. If the window moves to a screen with a different pixel density, the old resolution stays until the tiles are redrawn (limitation in the DAW README). `getTileRange` and `zoom` are tested, the drawing itself is not.

<a id="adr-25"></a>

### ADR-25: Separate view store and direct DOM updates

**Status:** Accepted · **Since:** `3fb8a0a` (playhead, time), `26b11d6` (level) · **Evidence:** `apps/daw/src/timeline/timeline-view-store.ts`, `Timeline.tsx`, `apps/daw/src/daw-hooks.ts`, `components/TransportBar.tsx`, `mixer/LevelMeter.tsx`, DAW README ("Rendering without React during playback")

**Context.** Zoom, scroll position, playhead, time display and levels change up to 60 times per second. If React rendered them on every frame, large parts of the tree would be affected.

**Decision.**
- Zoom and scroll position live in a separate view store, not in the project store. `Timeline.tsx` creates it with `useState(createTimelineViewStore)` and provides it through `TimelineViewContext`. Tiles only subscribe to their own range (`useShallow`).
- The playhead (`translateX`), time display (`textContent`) and level bars (`transform`) are updated directly in the DOM on every animation frame. The hooks `usePlaybackPosition` and `useLevelMeter` bind to the nodes via `useLayoutEffect` for this.

**Rationale.** DAW README: "Zoom and scroll position live in a separate view store, so scrolling only redraws the affected tiles. During playback, the playhead and the time display are updated on every animation frame directly in the DOM."

**Alternatives (conceivable).**
- Zoom and scroll in the project store. One store fewer, but view and document would be mixed (for example for undo and saving), and every scroll movement would go through the same subscribers.
- React state per frame. Simple, but up to 60 renders per second in the timeline tree.
- CSS animation or the Web Animations API for the playhead. Runs on the compositor, but seek and synchronization with the audio clock are more awkward (inferred).
- `useSyncExternalStore` with a selector for every detail. Clean, but still triggers React renders.

**Consequences.** There are two paths for state (store and direct DOM updates), and the hooks have to match the lifecycle of the nodes. There are no component tests for this (ADR-27).

<a id="adr-26"></a>

### ADR-26: Custom controls and native browser interactions

**Status:** Accepted · **Since:** `3fb8a0a` (shortcuts, drop guard), `1c47906` (knob, drag and drop), `26b11d6` (fader, tab bar) · **Evidence:** `apps/daw/src/components/Knob.tsx`, `knob-scale.ts`, `BottomPanel.tsx`, `apps/daw/src/mixer/VolumeFader.tsx`, `apps/daw/src/effects/EffectCard.tsx`, `apps/daw/src/hooks/`, DAW README ("Controls")

**Context.** Audio interfaces need knobs, faders with a fine mode, logarithmic scales and reordering by dragging. Ready-made components for this hardly exist.

**Decision.** Custom controls on native browser events, without a UI or drag-and-drop library:
- `Knob` and `VolumeFader` are `role="slider"` with pointer capture, Shift for the fine mode, arrow keys, Page Up and Page Down, Home and End, double-click for the default value and double-click on the value for number entry. Scales are linear or logarithmic (`knob-scale.ts`).
- `BottomPanel` is an ARIA tablist with arrow keys.
- Effects can be reordered via HTML5 drag and drop with the MIME type `application/x-sonic-kit-effect`. The header of the `EffectCard` is the handle ("Its header is the drag handle, so knobs and charts stay draggable."), and there are additional "Move left" and "Move right" buttons.
- `use-transport-shortcuts` binds Space and Home. Text fields keep the keys. The code handles a Firefox special case: "Firefox clicks a focused button on the release of Space, even if the press was prevented."
- `use-window-file-drop-guard` prevents the browser from opening files that miss the drop target, "which would leave the DAW and lose the project".
- Files can be imported via a button or by dropping them at a position on the timeline.

**Rationale (inferred).** Standard elements such as `<input type="range">` offer neither knobs nor a fine mode, double-click reset or logarithmic scales without effort. The current state needs no additional dependency. Roles and keyboard operation are built into the controls.

**Alternatives (conceivable).**
- Radix UI or React Aria for tabs, sliders and menus with accessibility from the library. There are no knobs there.
- dnd-kit or react-dnd. Touch, keyboard and auto-scroll are covered, but a dependency is added.
- Style `<input type="range">`. Accessible without effort, but no knob, no fine mode and no logarithmic scale without extra code.
- A hotkey library or Web MIDI for input.

**Consequences.** Accessibility and edge cases (text fields, browser differences) are in the project's own hands. HTML5 drag and drop works poorly on touch devices (inferred), and the buttons are the second means of operation. Touch and mobile are not a stated goal (see "Open Points").

---

## F. Quality and Documentation

<a id="adr-27"></a>

### ADR-27: Test strategy: unit tests for pure logic, no test gate in CI

**Status:** Accepted · **Since:** `e1213e8` · **Evidence:** `*.test.ts` in `packages/audio-core`, `packages/audio-ui`, `apps/daw`, root `package.json`, `.github/workflows/deploy.yml`

**Context.** Quality lies in math and state logic. The rest depends on Web Audio, worker and canvas APIs that do not exist in Node.

**Decision.** Vitest in the default `node` environment, tests live next to the code:
- 27 test files: core 7, DAW 19, `audio-ui` 1, playground 0.
- Tested are DSP, streaming chain, peaks, project functions, effect messages, `EffectChainRenderer`, scales, ballistics, zoom and tiles. Not tested are `AudioEngine`, `AssetLibrary`, `EffectChainNode`, `Daw`, React components, drawing and the playground.
- Browser-dependent logic is extracted into pure functions and classes (for example `getClipPlayback`, `createEffectChainMessages`, `advanceStereoMeter`, `getTileRange`). The only browser stub is `requestAnimationFrame` in `level-meter-loop.test.ts`.
- There is neither jsdom or happy-dom nor Playwright. The pipeline runs neither tests nor lint, and `pnpm test` in the root is a placeholder (`echo "Error: no test specified" && exit 1`).

**Rationale (inferred).** The core is designed to be platform-independent (ADR-06) so that DSP can be checked without a browser. In the DAW, the small pure building blocks arise for the same reason. This fits the finding that the `EffectChainRenderer` lives in the worklet scope but is tested without a worklet API.

**Alternatives (conceivable).**
- Testing Library with jsdom or happy-dom for components. Covers UI logic, but canvas, pointer capture and Web Audio are missing there as well.
- Vitest Browser Mode or Playwright against a real Web Audio implementation. Truly tests engine, worklet and worker, but needs browsers in CI.
- `OfflineAudioContext` tests with a Node implementation of the Web Audio API.
- Golden-file tests for audio output.
- A test and lint step in the workflow before deploying.

**Consequences.** Regressions in the engine, the worklet integration and the UI are not noticed automatically. The 10 `data-testid` attributes in 8 DAW components are not used by any test (verified). Every push to `main` is deployed without tests running.

<a id="adr-28"></a>

### ADR-28: Documentation in the repository, one README per package and app

**Status:** Accepted · **Since:** `e1213e8` · **Evidence:** `README.md`, `packages/*/README.md`, `apps/*/README.md`, JSDoc in the code

**Context.** So far, the project has one author (all 11 commits) and no documentation platform outside the repository. Anyone who uses or extends it finds everything in the repository.

**Decision.**
- Every package and every app has a README. Depending on its scope, it contains commands, structure, architecture decisions and limitations. The DAW README additionally has usage, "Limitations" and "Roadmap".
- The root README summarizes structure, deployment, architecture decisions and tech stack.
- Functions and classes are mostly documented with JSDoc (`@param`, `@returns`, `@throws`). Comments explain the why, for example Safari latency, Firefox behavior, subnormal numbers or the choice of 16 frames per peak.
- The math refers to its source (Vicanek).

**Rationale (inferred).** Documentation and code change in the same commit and stay close together. The READMEs are also the source for this document.

**Alternatives (conceivable).**
- Separate ADR files per decision (for example MADR) with status and date. Easier to trace, more maintenance effort.
- A wiki or a documentation site with TypeDoc or Docusaurus.
- Storybook for `audio-ui`.

**Consequences.** The short version in the root README and the sections in the package READMEs can drift apart. This document bundles them, adds alternatives and marks what is documented and what is inferred.

---

## Open Points

These questions are not yet decided in the project or are documented as a limitation. Items without a note appear that way in the "Limitations" and "Roadmap" sections of the DAW README, those marked **(inferred)** come from the analysis. They are the most likely occasions for new ADRs.

| Topic | Status and open question | Related ADRs |
|-------|------------------------|-------|
| Clip editing (roadmap 3) | Clips cannot be moved, trimmed or split, and every import creates new tracks. The clip model with `start`, `offset` and `duration` is prepared for this. It is open how operations are represented per clip and whether `AudioProject` is suited to it. | ADR-08, 16, 19 |
| Undo and redo (roadmap 3) | Missing. It is open whether snapshots of the immutable project are enough or a command list becomes necessary. | ADR-16, 17 |
| Saving and loading (roadmap 4) | Reloading discards the project, IndexedDB is planned. The samples live outside the project in the asset library and need their own storage. | ADR-04, 16 |
| WAV export (roadmap 4) | Planned with an `OfflineAudioContext`. It is open whether the graph including the worklet effects is rebuilt there, the engine accepts an arbitrary context, or a dedicated offline mixer with `StreamingFilterChain` is created. | ADR-08, 19, 20 |
| Tempo and bars | The ruler shows minutes and seconds, and time is modeled in seconds. Bars and beats need a tempo. | ADR-16, 24 |
| More effect types | The effect model consists of biquad stages with an output gain. Compressor, delay or reverb need a different model (inferred). | ADR-10, 11, 20 |
| Pan law | For stereo tracks, `StereoPannerNode` adds the opposite channel to the side. A track with identical channels is therefore 6 dB louder with a hard pan than in the center. A different pan law would need a custom panner (inferred). | ADR-21 |
| Level measurement | The display shows sample peaks. Values between samples (true peak) and loudness are not measured. | ADR-22 |
| Safari latency | Safari does not report the output latency, so the playhead runs slightly ahead of the sound there. | ADR-23 |
| Pixel density | When moving to a screen with a different pixel density, the old canvas resolution stays until the tiles are redrawn. | ADR-24 |
| Touch, mobile devices, browser matrix | Not documented. HTML5 drag and drop works poorly on touch devices (inferred). | ADR-26 |
| Tests and CI gate | The pipeline runs neither tests nor lint, and there is no browser test for the engine, worklet or UI (verified). | ADR-27 |
| Aligning playground and DAW | Two effect chain implementations and two state architectures exist side by side. It is open whether the playground will be aligned or deliberately remains a small demo (inferred). | ADR-13, 14, 17 |

---

## Observations

Some anomalies showed up while checking the statements. They are only recorded here, nothing was changed in the repository for them. All information refers to the state at `26b11d6`.

1. **The CI step "Build audio ui" does nothing.** `audio-ui` has no `build` script (ADR-03). `pnpm --filter @sonic-kit/audio-ui build` reports `None of the selected packages has a "build" script` and ends with exit code 0 (verified). The step does no harm, but suggests a build that does not exist.
2. **The workflow name is outdated.** `deploy.yml` is called "Deploy Sonic Kit Playground", but has published playground and DAW since `3fb8a0a` (ADR-04).
3. **The core points to a Vitest path that does not exist.** `packages/audio-core/tsconfig.json` lists the path `../../node_modules/.pnpm/vitest@4.1.6_vite@8.0.13/node_modules/vitest/globals.d.ts` in `include`. The folder is actually called `vitest@4.1.6_@types+node@24.12.4_vite@8.0.13_…` (verified). This has no consequences because the tests import `vitest` explicitly. However, the path depends on the version and peer hash in the pnpm store. If global test types are wanted, `"types": ["vitest/globals"]` would be the usual form (conceivable).
4. **Test artifacts end up in `dist`.** In the core, `tsc` also compiles the tests, so `dist` contains 14 test files (verified). `dist/` is in `.gitignore`, so the artifacts do not land in the repository (verified, ADR-02).
5. **Prettier and ESLint are set up incompletely.** Prettier is a dev dependency in the root, but there is neither a configuration nor a script. ESLint configurations exist only in `apps/daw`, `apps/playground` and `packages/audio-ui`, the core has none (verified, ADR-05).
6. **The playground does not follow the DAW architecture.** `App.tsx` has 853 lines, the state lives in `useState` and `useRef`, and there are no tests and no `test` script. In addition, there are two separate effect chain implementations: `audio/effect-chain.ts` and `worklets/filter-chain.worklet.ts` in the playground, and `effect-chain-node.ts`, `effect-chain-renderer.ts` and `effect-chain.worklet.ts` in the DAW (verified, ADR-13, 14, 17).
7. **All commits come from one author and lie linearly on `main`.** There are no merge commits, no references to pull requests or issues in the commit messages, and no other branches (verified). The rationales are therefore reconstructed from READMEs, code comments and commit messages, not from discussions or decision records.
8. **The pipeline checks nothing except the build.** Neither tests nor lint run, and `pnpm test` in the root is a placeholder (`echo "Error: no test specified" && exit 1`, verified, ADR-27). The GitHub Actions runs themselves could not be inspected in this analysis (`gh` not logged in). Whether the deployment runs through reliably was therefore not verified.
9. **The compiler options are not uniform.** Apps and `audio-ui` set `verbatimModuleSyntax` and `erasableSyntaxOnly`, the core does not. With these options, the core reports 23 errors in the source files: 21× TS1484 and 2× TS1294 because of parameter properties in `AudioProject` (verified, ADR-02, 05). This would matter if the core were used as a source package like `audio-ui` (inferred).
10. **`AudioOperationType` is incomplete and unused.** The type lists `trim`, `gain`, `fade-in`, `fade-out` and `reverse`, while the union `AudioOperation` has 9 variants. `normalize`, `filter`, `three-band-eq` and `eight-band-eq` are missing. The type is not used anywhere in the repository (verified, ADR-08).
11. **The Pages actions were rolled back.** The first workflow (`3906b70`) used `configure-pages@v6`, `upload-pages-artifact@v5` and `deploy-pages@v5`. `3fb8a0a` rolled them back to `@v5`, `@v4` and `@v4` (verified). The reason is not documented (ADR-04).

---

## Recording New Decisions

New entries follow the same form so that the document stays comparable:

- Next free ID (`ADR-29`), a row in the overview and, if needed, in the chronology.
- Header line with **Status** (*Accepted* or *Revised*), **Since** (commit) and **Evidence** (files, README sections).
- Then **Context**, **Decision**, **Rationale**, **Alternatives** and **Consequences**.
- Mark rationales that are not in the repository with **(inferred)** until the author confirms them. Classify alternatives as **Replaced (documented)** or **Conceivable**.
- If a decision changes, set the old entry to *Revised* and name the earlier state in the text instead of deleting it.
