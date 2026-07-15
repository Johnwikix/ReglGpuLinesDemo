<template>
  <div class="dashboard">
    <header class="header">
      <h1>regl-gpu-lines Demo</h1>
      <p>8 charts &times; {{ (1_000_000).toLocaleString() }} points each — GPU-instanced real-time streaming</p>
    </header>
    <div class="grid">
      <LineChart
        v-for="ch in charts"
        :key="ch.label"
        :stream="ch.stream"
        :color="ch.color"
        :line-width="ch.lineWidth"
        :y-min="ch.yMin"
        :y-max="ch.yMax"
        :x-label="ch.xLabel"
        :y-label="ch.yLabel"
      />
    </div>
    <footer class="footer">
      <span>regl + regl-gpu-lines &bull; Vue 3 + Vite &bull; {{ (8_000_000).toLocaleString() }} total points</span>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { useDataStream } from './composables/useDataStream'
import LineChart from './components/LineChart.vue'

const MAX_POINTS = 1_000_000
const PPF = 200

const generators: Array<(i: number) => number> = [
  (i) => Math.sin(i * 0.003),
  (i) => Math.sin(i * 0.007) * 0.6 + Math.sin(i * 0.021) * 0.3 + Math.sin(i * 0.049) * 0.1,
  (i) => { const t = ((i * 0.003) % 1); return t < 0.5 ? t * 4 - 1 : 3 - t * 4 },
  (i) => Math.atan(20 * Math.sin(i * 0.005)) / (Math.PI / 2),
  (i) => Math.sin(i * 0.001) * 0.7 + Math.sin(i * 0.1) * Math.cos(i * 0.073) * 0.3,
  (i) => Math.sin(i * 0.01) * (0.5 + 0.5 * Math.sin(i * 0.0005)),
  (i) => Math.abs(Math.sin(i * 0.004)) * 2 - 1,
  (i) => ((i * 0.002) % 1) * 2 - 1,
]

const labels = [
  'Sine', 'Sine + Harmonics', 'Triangle', 'Square',
  'Noise + Drift', 'AM Modulated', 'Full-wave Rectified', 'Sawtooth',
]

const colors: Array<[number, number, number]> = [
  [0.3, 0.6, 1.0],
  [0.1, 0.8, 0.4],
  [1.0, 0.3, 0.3],
  [1.0, 0.7, 0.0],
  [0.7, 0.3, 1.0],
  [0.0, 0.8, 0.8],
  [1.0, 0.4, 0.7],
  [0.6, 0.8, 0.2],
]

const yRanges: Array<[number, number]> = [
  [-1.2, 1.2],
  [-1.2, 1.2],
  [-1.2, 1.2],
  [-1.2, 1.2],
  [-1.2, 1.2],
  [-1.2, 1.2],
  [-0.2, 1.2],
  [-1.2, 1.2],
]

function buildChart(i: number) {
  return {
    label: labels[i],
    stream: useDataStream({ maxPoints: MAX_POINTS, pointsPerFrame: PPF, generator: generators[i] }),
    color: colors[i],
    lineWidth: 1.5,
    yMin: yRanges[i][0],
    yMax: yRanges[i][1],
    xLabel: labels[i],
    yLabel: 'Amplitude',
  }
}

const charts = Array.from({ length: 8 }, (_, i) => buildChart(i))
</script>

<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: 100%; height: 100%; }
</style>

<style scoped>
.dashboard {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #0d1117;
  color: #c9d1d9;
  font-family: system-ui, -apple-system, sans-serif;
}
.header {
  flex-shrink: 0;
  padding: 12px 16px 8px;
}
.header h1 {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.02em;
}
.header p {
  font-size: 12px;
  color: #8b949e;
  margin-top: 2px;
}
.grid {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr 1fr 1fr 1fr;
  gap: 4px;
  padding: 0 8px 8px;
  min-height: 0;
}
.footer {
  flex-shrink: 0;
  text-align: center;
  font-size: 11px;
  color: #484f58;
  padding: 4px 0 10px;
}
</style>
