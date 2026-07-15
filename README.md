# regl-gpu-lines Demo

High-performance WebGL line chart demo using [regl-gpu-lines](https://rreusser.github.io/regl-gpu-lines/).
8 real-time streaming charts, each rendering up to 1 million data points.

## Quick Start

```bash
npm install
npm run dev     # → http://localhost:5173
npm run build   # production build → dist/
npm run preview # preview production build
```

## Demo

8 charts in a 2×4 grid, each showing a different signal type:

| Signal | Color |
|--------|-------|
| Sine | Blue |
| Sine + Harmonics | Green |
| Triangle | Red |
| Square (band-limited) | Orange |
| Noise + Drift | Purple |
| AM Modulated | Cyan |
| Full-wave Rectified | Pink |
| Sawtooth | Lime |

Points accumulate from 0 to 1M per chart at 200 points per frame, then rendering stops (zero GPU idle load).

## Controls

| Action | Operation |
|--------|-----------|
| **Zoom** | Mouse wheel — centered on cursor |
| **Pan** | Click + drag |
| **Reset** | Double-click — returns to auto-follow mode |

Grid lines with nice-number ticks and axis labels update in real time.

## Component API

```vue
<LineChart
  :stream="dataStream"     // DataStream — from useDataStream()
  :color="[0.3, 0.6, 1.0]" // RGB float [0–1]
  :line-width="1.5"         // Device-pixel line width
  :y-min="-1.2"             // Y-axis lower bound
  :y-max="1.2"              // Y-axis upper bound
  :x-label="'Time (s)'"     // X-axis title (optional)
  :y-label="'Amplitude'"    // Y-axis title (optional)
/>
```

### useDataStream

```ts
const stream = useDataStream({
  maxPoints: 1_000_000,
  pointsPerFrame: 200,
  generator: (i: number) => Math.sin(i * 0.003),
})
```

| Prop | Type | Description |
|------|------|-------------|
| `buffer` | `Float32Array` | Flat interleaved `[x0, y0, x1, y1, ...]` |
| `count` | `number` | Current number of valid points |
| `alive` | `boolean` | `true` while `count < maxPoints` |

## Architecture

```
Vue 3 + Vite + TypeScript
├── regl              — WebGL abstraction
├── regl-gpu-lines    — GPU-instanced line rendering
└── 2D Canvas overlay — Grid lines & axis labels
```

- Each chart has an independent WebGL context + regl instance
- Data lives in a pre-allocated `Float32Array`, updated via `buffer.subdata()`
- RAF loop runs only while stream is alive (`count < maxPoints`)
- Zoom/pan interactions trigger single-frame renders
- Grid overlay uses a separate `<canvas>` with `pointer-events: none`

## Performance

- **1M points × 8 charts** = 64 MB GPU buffer total
- **~200 KB bundle** (gzipped ~76 KB) including Vue 3
- GPU load drops to ~0 when data accumulation completes

## Files

```
src/
├── types/chart.ts              — DataStream, Viewport interfaces
├── composables/useDataStream.ts — Ring-buffer data generator
├── utils/grid.ts               — Grid drawing (nice ticks, labels)
├── components/LineChart.vue     — WebGL chart component
└── App.vue                     — 8-chart dashboard
```
