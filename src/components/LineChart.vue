<template>
  <div
    ref="containerRef"
    class="chart-container"
    @wheel="onWheel"
    @mousedown="onMouseDown"
    @mousemove="onMouseMove"
    @mouseup="onMouseUp"
    @mouseleave="onMouseUp"
    @dblclick="onDblClick"
    :class="{ dragging }"
  >
    <canvas v-show="!error" ref="glCanvasRef" />
    <canvas v-show="!error" ref="gridCanvasRef" class="grid-canvas" />
    <div v-if="error" class="chart-error">{{ error }}</div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import regl from 'regl'
import createReglLines from 'regl-gpu-lines'
import type { DataStream, Viewport } from '../types/chart'
import { drawGrid } from '../utils/grid'

const props = withDefaults(defineProps<{
  stream: DataStream
  color?: [number, number, number]
  lineWidth?: number
  yMin?: number
  yMax?: number
  xLabel?: string
  yLabel?: string
}>(), {
  color: () => [0.3, 0.6, 1.0],
  lineWidth: 1.5,
  yMin: -1.2,
  yMax: 1.2,
  xLabel: '',
  yLabel: '',
})

const containerRef = ref<HTMLDivElement>()
const glCanvasRef = ref<HTMLCanvasElement>()
const gridCanvasRef = ref<HTMLCanvasElement>()
const error = ref('')
const dragging = ref(false)

const VERT_SRC = `precision highp float;

#pragma lines: attribute vec2 xy;
#pragma lines: position = getPosition(xy);
#pragma lines: width = getWidth();

uniform vec2 uScale;
uniform vec2 uOffset;
uniform float uWidth;

vec4 getPosition(vec2 xy) {
  return vec4(xy.x * uScale.x + uOffset.x, xy.y * uScale.y + uOffset.y, 0.0, 1.0);
}

float getWidth() { return uWidth; }`

const FRAG_SRC = `precision lowp float;
uniform vec3 uColor;
void main() {
  gl_FragColor = vec4(uColor, 1.0);
}`

let reglInstance: ReturnType<typeof regl> | null = null
let drawLines: ReturnType<typeof createReglLines> | null = null
let xyBuf: any = null
let epBuf: any = null
let rafId = 0
let resizeObserver: ResizeObserver | null = null

const epData = new Float32Array(12)
let canvasW = 0
let canvasH = 0
let dpr = 1

const viewport = ref<Viewport>({
  xMin: 0,
  xMax: 1,
  yMin: props.yMin,
  yMax: props.yMax,
})
const following = ref(true)

function updateViewportFromStream() {
  if (!following.value) return
  const s = props.stream
  viewport.value = {
    xMin: 0,
    xMax: Math.max(1, s.count - 1),
    yMin: props.yMin,
    yMax: props.yMax,
  }
  scheduleGridRedraw()
}

function resetViewport() {
  following.value = true
  updateViewportFromStream()
  scheduleGridRedraw()
}

function setViewport(vp: Viewport) {
  following.value = false
  viewport.value = vp
  scheduleGridRedraw()
}

function resizeCanvases() {
  const container = containerRef.value
  if (!container) return
  const rect = container.getBoundingClientRect()
  dpr = window.devicePixelRatio || 1
  canvasW = Math.floor(rect.width * dpr)
  canvasH = Math.floor(rect.height * dpr)

  for (const ref of [glCanvasRef, gridCanvasRef]) {
    const c = ref.value
    if (!c) continue
    c.width = canvasW
    c.height = canvasH
  }
  scheduleGridRedraw()
  ensureFrame()
}

// --- Mouse interaction ---

let mouseDownX = 0
let mouseDownY = 0
let dragStartVp: Viewport | null = null

function onWheel(e: WheelEvent) {
  e.preventDefault()
  const rect = containerRef.value!.getBoundingClientRect()
  const mx = (e.clientX - rect.left) / (canvasW / dpr)
  const my = (e.clientY - rect.top) / (canvasH / dpr)

  const vp = { ...viewport.value }
  const rX = vp.xMax - vp.xMin
  const rY = vp.yMax - vp.yMin
  const cx = vp.xMin + mx * rX
  const cy = vp.yMax - my * rY

  const factor = e.deltaY > 0 ? 1.12 : 1 / 1.12
  const nrX = Math.max(rX * factor, 10)
  const nrY = Math.max(rY * factor, 1e-6)

  vp.xMin = cx - mx * nrX
  vp.xMax = vp.xMin + nrX
  vp.yMin = cy - (1 - my) * nrY
  vp.yMax = vp.yMin + nrY

  setViewport(vp)
  ensureFrame()
}

function onMouseDown(e: MouseEvent) {
  if (e.button !== 0) return
  dragging.value = true
  mouseDownX = e.clientX
  mouseDownY = e.clientY
  dragStartVp = { ...viewport.value }
}

function onMouseMove(e: MouseEvent) {
  if (!dragging.value || !dragStartVp) return
  const rect = containerRef.value!.getBoundingClientRect()
  const w = canvasW / dpr
  const h = canvasH / dpr
  const dx = (mouseDownX - e.clientX) / w * (dragStartVp.xMax - dragStartVp.xMin)
  const dy = (e.clientY - mouseDownY) / h * (dragStartVp.yMax - dragStartVp.yMin)

  setViewport({
    xMin: dragStartVp.xMin + dx,
    xMax: dragStartVp.xMax + dx,
    yMin: dragStartVp.yMin + dy,
    yMax: dragStartVp.yMax + dy,
  })
  ensureFrame()
}

function onMouseUp() {
  dragging.value = false
  ensureFrame()
}

function onDblClick(e: MouseEvent) {
  e.preventDefault()
  resetViewport()
  ensureFrame()
}

// --- Grid drawing ---

let gridDirty = true

function scheduleGridRedraw() {
  gridDirty = true
}

function drawGridIfDirty() {
  if (!gridDirty) return
  gridDirty = false
  const gc = gridCanvasRef.value
  if (!gc) return
  const ctx = gc.getContext('2d')
  if (!ctx) return
  drawGrid(ctx, canvasW / dpr, canvasH / dpr, dpr, viewport.value, props.xLabel, props.yLabel)
}

// --- WebGL ---

function initWebGL() {
  const canvas = glCanvasRef.value
  if (!canvas) return
  resizeCanvases()

  if (canvas.width === 0 || canvas.height === 0) {
    error.value = 'Canvas has zero size'
    return
  }

  try {
    reglInstance = regl({
      canvas,
      extensions: ['ANGLE_instanced_arrays'],
      attributes: { antialias: true, alpha: false, premultipliedAlpha: false },
    })
  } catch (e: any) {
    error.value = 'WebGL init failed: ' + (e.message || e)
    return
  }

  try {
    drawLines = createReglLines(reglInstance, {
      vert: VERT_SRC,
      frag: FRAG_SRC,
      uniforms: {
        uScale: (_ctx: any, props: any) => props.uScale,
        uOffset: (_ctx: any, props: any) => props.uOffset,
        uWidth: (ctx: any, props: any) => props.uWidth * ctx.pixelRatio,
        uColor: (_ctx: any, props: any) => props.uColor,
      },
    })
  } catch (e: any) {
    error.value = 'Line shader init failed: ' + (e.message || e)
    return
  }

  xyBuf = reglInstance.buffer({
    data: props.stream.buffer,
    type: 'float',
    usage: 'dynamic',
  })

  syncEndpoints()
  epBuf = reglInstance.buffer({
    data: epData,
    type: 'float',
    usage: 'dynamic',
  })
}

function syncEndpoints() {
  const b = props.stream.buffer
  const n = props.stream.count
  if (n < 6) return
  epData[0] = b[0]; epData[1] = b[1]
  epData[2] = b[2]; epData[3] = b[3]
  epData[4] = b[4]; epData[5] = b[5]
  epData[6] = b[(n - 1) * 2]; epData[7] = b[(n - 1) * 2 + 1]
  epData[8] = b[(n - 2) * 2]; epData[9] = b[(n - 2) * 2 + 1]
  epData[10] = b[(n - 3) * 2]; epData[11] = b[(n - 3) * 2 + 1]
}

function ensureFrame() {
  if (!rafId) rafId = requestAnimationFrame(frame)
}

function frame() {
  if (!reglInstance || !drawLines || !xyBuf || !epBuf) return

  const s = props.stream

  try {
    if (s.alive) {
      s.tick()
      xyBuf.subdata(s.buffer)
      syncEndpoints()
      if (s.count >= 6) epBuf.subdata(epData)
      if (following.value) updateViewportFromStream()
    }

    const vp = viewport.value
    const cw = canvasW / dpr
    const ch = canvasH / dpr
    const padLeft = 22 / cw
    const padRight = 8 / cw
    const padTop = 8 / ch
    const padBottom = 22 / ch
    const sx = 2 * (1 - padLeft - padRight) / (vp.xMax - vp.xMin)
    const ox = 2 * padLeft - 1 - vp.xMin * sx
    const sy = 2 * (1 - padTop - padBottom) / (vp.yMax - vp.yMin)
    const oy = 2 * padBottom - 1 - vp.yMin * sy

    if (s.count >= 2) {
      const props0: any = {
        join: 'miter',
        cap: 'round',
        vertexCount: s.count,
        vertexAttributes: { xy: xyBuf },
        uScale: [sx, sy] as [number, number],
        uOffset: [ox, oy] as [number, number],
        uWidth: props.lineWidth,
        uColor: props.color,
      }
      if (s.count >= 6) {
        props0.endpointCount = 2
        props0.endpointAttributes = { xy: epBuf }
      }
      drawLines(props0)
    }

    drawGridIfDirty()
  } catch (e) {
    console.error(e)
  }

  if (s.alive) {
    rafId = requestAnimationFrame(frame)
  } else {
    rafId = 0
  }
}

// --- Lifecycle ---

onMounted(async () => {
  await nextTick()
  initWebGL()

  resizeObserver = new ResizeObserver(() => {
    resizeCanvases()
  })
  if (containerRef.value) {
    resizeObserver.observe(containerRef.value)
  }

  if (!error.value) ensureFrame()
})

onUnmounted(() => {
  if (rafId) cancelAnimationFrame(rafId)
  if (resizeObserver) resizeObserver.disconnect()
  if (epBuf) epBuf.destroy()
  if (xyBuf) xyBuf.destroy()
  if (reglInstance) reglInstance.destroy()
})
</script>

<style scoped>
.chart-container {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  cursor: crosshair;
}
.chart-container.dragging {
  cursor: grabbing;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
  position: absolute;
  top: 0;
  left: 0;
}
.grid-canvas {
  pointer-events: none;
}
.chart-error {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #f85149;
  font-size: 12px;
  padding: 8px;
  text-align: center;
}
</style>
