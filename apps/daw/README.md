# sonic-kit DAW

Browser-based multitrack audio editor built on `@sonic-kit/audio-core`.

This is the first development phase: import audio files as tracks, see their waveforms on a zoomable timeline and play them back in sync. Effect chains, a mixer, clip editing and export follow, see [Roadmap](#roadmap).

## Features

- Import of every audio format the browser can decode, with the "Import audio" button or by dropping files onto the timeline
- One track per imported file; dropped files start at the drop position, imported files at the beginning
- Waveforms from min/max peaks, computed in a Web Worker without blocking the UI
- Timeline with a minutes:seconds ruler, zoom from 0.5 to 1000 pixels per second and a "Fit" button
- Transport with play, pause and stop, seeking on the ruler and the track lanes
- Playhead that follows playback and turns the page at the right edge of the view
- Removing tracks, also during playback

## Getting Started

From the project root:

```zsh
pnpm install
pnpm --filter @sonic-kit/audio-core build
pnpm daw
```

Then open the URL shown in your terminal. Vite serves the app under the path of the GitHub Pages deployment, `/Sonic-Kit/daw/`.

The DAW imports `@sonic-kit/audio-core` from its build output in `packages/audio-core/dist`. Rebuild the core after changing it, or keep `pnpm --filter @sonic-kit/audio-core run build --watch` running.

## Commands

Run all commands from the project root.

| Command | Description |
|---------|-------------|
| `pnpm daw` | Start the dev server |
| `pnpm --filter daw test` | Run the tests in watch mode |
| `pnpm --filter daw run test --run` | Run the tests once |
| `pnpm --filter daw lint` | Lint the DAW |
| `pnpm --filter daw build` | Type-check and build the DAW to `apps/daw/dist` |
| `pnpm --filter daw preview` | Serve the build locally |

## Controls

| Input | Action |
|-------|--------|
| Space | Play or pause |
| Home | Jump to the beginning |
| Click or drag on the ruler | Move the playhead |
| Click on a track lane | Move the playhead |
| Ctrl or Cmd + mouse wheel | Zoom around the mouse position |
| `−` and `+` | Zoom around the playhead, or around the center of the view if the playhead is not visible |
| Fit | Fit the whole project into the view |
| Drop files onto the timeline | Import them at the drop position |

The shortcuts are ignored while a text field has the focus.

## Architecture

- **Serializable project model:** `src/project` describes the arrangement as plain data: assets with name and duration, tracks, and clips with start, offset and duration in seconds. Every change creates a new project object in a Zustand store, the single source of truth for the UI and the audio engine. The samples are not part of the project, which keeps it small enough for undo, saving and export.
- **Audio outside React:** `Daw` in `src/daw.ts` connects the project store, the `AssetLibrary` and the `AudioEngine`. `main.tsx` creates it once and provides it via context, so re-renders never interrupt playback. The `AudioContext` is created on the first import or playback, because browsers only start audio output after a user gesture.
- **Asset library:** `AssetLibrary` decodes files with `decodeAudioData` and keeps the `AudioBuffer` and the waveform peaks of every asset. `src/workers/waveform-peaks.worker.ts` computes the peaks with `computeWaveformPeaks` of the core, 16 frames per peak in the most detailed level. Until the peaks are ready, the clip shows "analyzing…".
- **Audio engine:** `AudioEngine` gives every track a channel with its own `GainNode`, where track effects, volume and pan will be connected. It schedules the clips as `AudioBufferSourceNode`s on the audio clock, 50 ms ahead, so that all tracks start on the same frame. Starts and stops inside the audio get 5 ms fades against clicks. Project changes during playback only reschedule the changed tracks.
- **Latency compensation:** The playhead shows the audible position: the context time minus `baseLatency` and `outputLatency`. Audio interfaces and system-wide audio processing can add 200 ms of output latency and more; without the compensation, the playhead would run ahead of the sound. Pausing keeps the audible position as well.
- **Virtualized canvas tiles:** The ruler and the waveforms are drawn into canvas tiles of 512 pixels. Only the visible tiles and those less than half a view width away exist, so the timeline stays fast at every zoom level and project length. `readWaveformColumns` reads every pixel column from the coarsest peak level that is fine enough, so zoomed-out views do not visit every sample.
- **Rendering without React during playback:** Zoom and scroll position live in a separate view store, so scrolling only redraws the affected tiles. During playback, the playhead and the time display are updated on every animation frame directly in the DOM.

## Project Structure

- Entry: `src/main.tsx`, composition root `src/daw.ts`, React bindings `src/daw-hooks.ts`
- Page: `src/App.tsx`
- Project model and store: `src/project`
- Audio engine, asset library and audio context: `src/audio`
- Waveform peaks worker: `src/workers`
- Timeline with ruler, tracks, clips, zoom and canvas drawing: `src/timeline`
- Transport bar and import: `src/components`
- Keyboard shortcuts and protection against opening dropped files in the tab: `src/hooks`

## Limitations

- Clips cannot be moved, trimmed or split yet, and every import creates new tracks.
- There is no mixer, no effects, no undo and no saving. Reloading the page discards the project.
- The ruler shows minutes and seconds; bars and beats need a tempo, which follows later.
- Safari does not report the output latency, so the playhead can run slightly ahead of the sound there.
- Moving the window to a screen with a different pixel density keeps the previous canvas resolution until the tiles are redrawn.

## Roadmap

1. Scaffold, import, transport and tracks with waveforms (done)
2. Effect chains per track and a mixer with volume, pan, mute and solo, reusing the AudioWorklet effects of the playground
3. Clip editing with moving, trimming, splitting, snapping and undo
4. WAV export with an `OfflineAudioContext` and saving projects in IndexedDB

## Tech Stack

- React 19, TypeScript, Vite and Tailwind CSS
- Zustand for the project and view stores
- Web Audio API and Web Workers
- Vitest
- `@sonic-kit/audio-core`
