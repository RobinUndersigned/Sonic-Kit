# sonic-kit DAW

Browser-based multitrack audio editor built on `@sonic-kit/audio-core`.

Import audio files as tracks, see their waveforms on a zoomable timeline, play them back in sync, run every track through its own chain of real-time effects and mix the tracks with volume, pan, mute, solo and level meters. Clip editing and export follow, see [Roadmap](#roadmap).

## Features

- Import of every audio format the browser can decode, with the "Import audio" button or by dropping files onto the timeline
- One track per imported file; dropped files start at the drop position, imported files at the beginning
- Waveforms from min/max peaks, computed in a Web Worker without blocking the UI
- Timeline with a minutes:seconds ruler, zoom from 0.5 to 1000 pixels per second and a "Fit" button
- Transport with play, pause and stop, seeking on the ruler and the track lanes
- Playhead that follows playback and turns the page at the right edge of the view
- Removing tracks, also during playback
- Effect chain per track with any number of filters, three-band EQs and eight-band EQs in any order
- Device panel for the selected track: the signal flows from left to right through the effects, each with a frequency response chart, knobs and drop-down lists
- Real-time effects: changes are audible while a knob is turned, and adding, removing, bypassing or reordering effects does not click, also during playback
- Reordering effects with buttons or by drag and drop
- Eight-band EQ with draggable band nodes and the band configuration presets of the playground
- Bottom panel with tabs for the effects of the selected track and the mixer
- Mixer with a channel strip per track and a master strip: fader from −∞ to +6 dB, pan, mute, solo and a stereo peak meter
- Peak meters with a falling bar, a peak hold line and the highest peak since the last reset, which turns red above 0 dB
- Mute, solo and a narrow level meter in every track header of the timeline

## Getting Started

From the project root:

```zsh
pnpm install
pnpm --filter @sonic-kit/audio-core build
pnpm daw
```

Then open the URL shown in your terminal. Vite serves the app under the path of the GitHub Pages deployment, `/Sonic-Kit/daw/`.

The browser only provides AudioWorklets in a secure context, so open the DAW via `localhost` or HTTPS. Over plain HTTP with any other host, for example a LAN IP address with `vite --host`, the tracks play without effects.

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

### Transport and Timeline

| Input | Action |
|-------|--------|
| Space | Play or pause |
| Home | Jump to the beginning |
| Click or drag on the ruler | Move the playhead |
| Click on a track lane | Move the playhead and select the track |
| Ctrl or Cmd + mouse wheel | Zoom around the mouse position |
| `−` and `+` | Zoom around the playhead, or around the center of the view if the playhead is not visible |
| Fit | Fit the whole project into the view |
| Drop files onto the timeline | Import them at the drop position |

The shortcuts are ignored while a text field has the focus.

### Effects

| Input | Action |
|-------|--------|
| Click on a track name or lane | Show the effects of the track in the device panel |
| "Add effect" buttons | Append the effect to the end of the chain |
| Power button in the effect header | Bypass the effect or turn it on again |
| Arrow buttons in the effect header | Move the effect one position to the left or right |
| Close button in the effect header | Remove the effect |
| Drag the effect header | Move the effect to the marked position in the chain |
| Drag a knob up or down | Turn the knob, with Shift in fine steps |
| Arrow keys on a focused knob | Turn the knob in small steps, with Shift in fine steps |
| Page Up and Page Down on a focused knob | Turn the knob in large steps |
| Home and End on a focused knob | Turn the knob to its minimum or maximum |
| Double click on a knob | Restore the default value |
| Double click on the value below a knob | Type a value, confirm with Enter, cancel with Escape |
| Drag a band node in the eight-band EQ chart | Set the frequency and, for bells and shelves, the gain of the band |
| Arrow keys on a focused band node | Left and right change the frequency, up and down the gain |

### Mixer

| Input | Action |
|-------|--------|
| "Effects" and "Mixer" tabs, or Left and Right on a focused tab | Switch the bottom panel between the effects of the selected track and the mixer |
| Click on the name of a channel strip | Select the track, whose effects the "Effects" tab shows |
| Drag a fader up or down | Change the volume, with Shift in fine steps |
| Arrow keys on a focused fader | Change the volume in small steps, with Shift in fine steps |
| Page Up and Page Down on a focused fader | Change the volume in large steps |
| Home and End on a focused fader | Silence the channel or set it to +6 dB |
| Double click on a fader | Restore 0 dB |
| Double click on the dB value next to a fader | Type a volume in dB, confirm with Enter, cancel with Escape |
| Pan knob | Same inputs as the effect knobs; a double click centers the track |
| M | Mute the track |
| S | Solo the track. Several tracks can be soloed at once, and a muted track stays silent when it is soloed |
| Click on the peak value above a meter | Reset the highest peak |

An M with an amber outline marks a track that is silent because other tracks are soloed.

## Architecture

- **Serializable project model:** `src/project` describes the arrangement as plain data: assets with name and duration, tracks, and clips with start, offset and duration in seconds. Every change creates a new project object in a Zustand store, the single source of truth for the UI and the audio engine. The samples are not part of the project, which keeps it small enough for undo, saving and export.
- **Audio outside React:** `Daw` in `src/daw.ts` connects the project store, the `AssetLibrary` and the `AudioEngine`. `main.tsx` creates it once and provides it via context, so re-renders never interrupt playback. The `AudioContext` is created on the first import or playback, because browsers only start audio output after a user gesture.
- **Asset library:** `AssetLibrary` decodes files with `decodeAudioData` and keeps the `AudioBuffer` and the waveform peaks of every asset. `src/workers/waveform-peaks.worker.ts` computes the peaks with `computeWaveformPeaks` of the core, 16 frames per peak in the most detailed level. Until the peaks are ready, the clip shows "analyzing…".
- **Audio engine:** `AudioEngine` gives every track a channel: a `GainNode` that sums the clips, followed by the effect chain of the track, the fader, a `GainNode`, and a `StereoPannerNode` that feeds the master. The engine schedules the clips as `AudioBufferSourceNode`s on the audio clock, 50 ms ahead, so that all tracks start on the same frame. Starts and stops inside the audio get 5 ms fades against clicks. Project changes during playback only reschedule the changed tracks.
- **Effects in the project:** Every track keeps its effects in processing order as plain settings in the project, so they will be part of undo, saving and export. `src/project/track-effects.ts` adds, removes, moves and replaces them. A bypassed effect keeps its position and settings.
- **Real-time effect chains:** Every channel runs through an `EffectChainNode`, an `AudioWorkletNode` with the processor in `src/worklets/effect-chain.worklet.ts`. The main thread converts the settings into biquad stages of the core in `src/effects/effect-stages.ts` and only sends changes: changed settings update their effect, added, removed and moved effects replace the chain. In the worklet, `EffectChainRenderer` gives every effect its own `StreamingFilterChain`, so changing one effect does not disturb the others. The processor is loaded together with the `AudioContext`; until it is ready, the tracks play without effects.
- **Click-free changes:** Effects glide to new settings within 20 ms, short enough to follow a turned knob without audible lag. Added and removed effects glide in from and out to transparent, and bypassing glides to transparent stages. Every effect type has a fixed number of stages, so all of this keeps the filter states. Reordering would continue the filter states in another order and click, so the track fades out for 5 ms, the chain switches in silence and the track fades in again. Once a track is silent and its filter tails have decayed, the chain stops processing, which saves CPU and avoids slow subnormal numbers.
- **Mixer:** Volume, pan, mute and solo of every track and the master volume are part of the project, so they will be part of undo, saving and export. `src/project/track-mixer.ts` changes them and determines the audible tracks. Mute and solo set the fader gain to 0. Fader and pan glide to new values with a time constant of 10 ms, which avoids zipper noise while a fader is dragged. The fader plays mono files on both channels, like the effect chain.
- **Level meters:** Every channel has a `PeakMeter` after its panner and the master one after its gain, so the meters show what reaches the output. It splits the signal into left and right and reads the sample peaks of the last 2048 frames from two `AnalyserNode`s, which covers the time between two animation frames. `LevelMeterLoop` in `src/mixer/level-meter-loop.ts` runs a single animation frame loop for all meters while the transport plays and until every meter has fallen to rest: bars fall by 20 dB per second, the peak hold line stays for one second, and the highest peak stays until it is reset. Like the playhead, the meters update the DOM directly instead of re-rendering React components. Meters and faders share a cubic scale, the cube root of the gain relative to +6 dB: unlike a linear gain scale, it still shows quiet signals, and unlike a linear dB scale, it gives the range around 0 dB the most room.
- **Charts from the processed stages:** `src/effects/effect-response.ts` calculates the response charts of the device panel from the same stages as the audio, so they show exactly what is heard.
- **Latency compensation:** The playhead shows the audible position: the context time minus `baseLatency` and `outputLatency`. Audio interfaces and system-wide audio processing can add 200 ms of output latency and more; without the compensation, the playhead would run ahead of the sound. Pausing keeps the audible position as well.
- **Virtualized canvas tiles:** The ruler and the waveforms are drawn into canvas tiles of 512 pixels. Only the visible tiles and those less than half a view width away exist, so the timeline stays fast at every zoom level and project length. `readWaveformColumns` reads every pixel column from the coarsest peak level that is fine enough, so zoomed-out views do not visit every sample.
- **Rendering without React during playback:** Zoom and scroll position live in a separate view store, so scrolling only redraws the affected tiles. During playback, the playhead and the time display are updated on every animation frame directly in the DOM.

## Project Structure

- Entry: `src/main.tsx`, composition root `src/daw.ts`, React bindings `src/daw-hooks.ts`
- Page: `src/App.tsx`
- Project model, effect and mixer operations and store: `src/project`
- Audio engine, asset library, audio context, effect chain nodes and peak meters: `src/audio`
- Effect chain processor: `src/worklets`
- Effect catalog, biquad stages, device panel and effect editors: `src/effects`
- Mixer panel, channel strips, fader, level meters, meter ballistics and level scale: `src/mixer`
- Waveform peaks worker: `src/workers`
- Timeline with ruler, tracks, clips, zoom and canvas drawing: `src/timeline`
- Transport bar, import, bottom panel with tabs, knob and drop-down list: `src/components`
- Keyboard shortcuts and protection against opening dropped files in the tab: `src/hooks`
- Controls and response charts shared with the playground: [`packages/audio-ui`](../../packages/audio-ui/README.md)

## Limitations

- Clips cannot be moved, trimmed or split yet, and every import creates new tracks.
- There is no undo and no saving yet. Reloading the page discards the project.
- Pan follows the `StereoPannerNode` of the Web Audio API: for stereo tracks, it adds the opposite channel to the side the track is panned to. A track with identical channels panned hard left is therefore 6 dB louder on the left than in the center.
- The meters show sample peaks; peaks between samples and loudness are not measured.
- The effects are the filter, the three-band EQ and the eight-band EQ of the core.
- The ruler shows minutes and seconds; bars and beats need a tempo, which follows later.
- Safari does not report the output latency, so the playhead can run slightly ahead of the sound there.
- Moving the window to a screen with a different pixel density keeps the previous canvas resolution until the tiles are redrawn.

## Roadmap

1. Scaffold, import, transport and tracks with waveforms (done)
2. Effect chains per track and a mixer with volume, pan, mute, solo and level meters (done)
3. Clip editing with moving, trimming, splitting, snapping and undo
4. WAV export with an `OfflineAudioContext` and saving projects in IndexedDB

## Tech Stack

- React 19, TypeScript, Vite and Tailwind CSS
- Zustand for the project and view stores
- Web Audio API with AudioWorklets, and Web Workers
- Vitest
- `@sonic-kit/audio-core` and `@sonic-kit/audio-ui`
