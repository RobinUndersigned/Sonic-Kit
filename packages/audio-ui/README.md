# @sonic-kit/audio-ui

Shared React controls and frequency response charts of the playground and the DAW.

## Contents

| Export | Purpose |
|--------|---------|
| `SliderControl` | Labeled range slider with a linear or logarithmic scale and an optional editable value |
| `EditableValue` | Formatted value that turns into a number field on double click |
| `EqResponseChart` | Response chart of the eight-band EQ with band nodes that can be dragged or moved with the arrow keys |
| `ResponseChartGrid` | Frequency and dB grid of the response charts |
| Response chart helpers | Mapping between frequency, dB and chart coordinates, and the paths of response curves |
| Eight-band EQ helpers | Band colors, labels, value formats, value ranges and preset matching |
| Scale helpers | Clamping, rounding to steps and logarithmic interpolation |

## Usage

Add the package as a workspace dependency of an app:

```json
"dependencies": {
  "@sonic-kit/audio-ui": "workspace:*"
}
```

The components are styled with Tailwind CSS, which only detects class names inside the app directory. Add the package sources to the CSS entry of the app:

```css
@import "tailwindcss";

@source "../../../packages/audio-ui/src";
```

The charts calculate their curves with `@sonic-kit/audio-core`, which is consumed from its build output. Build the core first, as described in the [root README](../../README.md#local-setup).

## Commands

Run all commands from the project root.

| Command | Description |
|---------|-------------|
| `pnpm --filter @sonic-kit/audio-ui typecheck` | Type-check the package |
| `pnpm --filter @sonic-kit/audio-ui lint` | Lint the package |
| `pnpm --filter @sonic-kit/audio-ui run test --run` | Run the tests once |

## Architecture Decisions

- **Consumed as source:** `package.json` exports `src/index.ts`, and the apps compile the package with their own Vite and TypeScript setup. The package therefore has no build step, and changes show up in running dev servers immediately. It is only used inside the monorepo and is not published.
