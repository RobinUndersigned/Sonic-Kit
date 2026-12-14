# sonic-kit Playground

Interactive demo app for `@sonic-kit/audio-core`.

The playground is designed for fast experimentation: load audio, tweak parameters, render, play, and compare results instantly.

## Highlights

- Modern React + Vite + Tailwind UI
- Non-destructive audio pipeline with `AudioProject`
- Realtime controls for:
  - trim, gain, fade in/out, normalize, reverse
  - biquad filter (`lowpass`, `highpass`, `peaking`, `lowshelf`, `highshelf`)
  - three-band EQ
  - eight-band parametric EQ with a free type (low cut, low shelf, bell, notch, high shelf, high cut), frequency, gain and Q per band
  - band configuration presets for the eight-band EQ (standard, octave bells, vocal presence, bass boost, telephone, hum removal)
- Filter frequency response visualization
- Interactive EQ response chart: drag band nodes to set frequency and gain, or focus a node and use the arrow keys
- Logarithmic frequency and Q sliders in the eight-band EQ
- Real-time effects: the filter, the three-band EQ and the eight-band EQ run in an AudioWorklet, so changes are audible while you drag a control
- Worker-based rendering of trim, gain, fades, normalize and reverse for better UI responsiveness
- Direct value editing via double-click on displayed parameter values

## Getting Started

From the project root:

```zsh
pnpm install
pnpm --filter @sonic-kit/audio-core build
pnpm --filter playground dev
```

Then open the Vite URL shown in your browser.

The browser only provides AudioWorklets in a secure context, so open the playground via `localhost` or HTTPS. Over plain HTTP with any other host, for example a LAN IP address with `vite --host`, the real-time effects cannot load and only the source can be played.

The playground imports `@sonic-kit/audio-core` from its build output in `packages/audio-core/dist`. Rebuild the core after changing it, or keep `pnpm --filter @sonic-kit/audio-core run build --watch` running.

## Build

Build the core first, as described above:

```zsh
pnpm --filter playground build
pnpm --filter playground preview
```

## Nutzung

1. Load an audio file (`audio/*`)
2. Play source or rendered output
3. Adjust parameters in each section
4. Optional: restore filter/EQ defaults using reset buttons
5. Compare and fine-tune the result

## Project Structure

- App Entry: `apps/playground/src/main.tsx`
- Main page: `apps/playground/src/App.tsx`
- Panels of the filter and the eight-band EQ: `apps/playground/src/components`
- Shared controls and response charts: [`packages/audio-ui`](../../packages/audio-ui/README.md)
- Real-time effect chain: `apps/playground/src/audio/effect-chain.ts`, processed by the AudioWorklet in `apps/playground/src/worklets/filter-chain.worklet.ts`
- Render Worker: `apps/playground/src/workers/render.worker.ts`

## Tech Stack

- React 19
- TypeScript
- Vite
- Tailwind CSS
- `@sonic-kit/audio-core` and `@sonic-kit/audio-ui`
