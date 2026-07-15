import type { Viewport } from '../types/chart'

function niceStep(range: number, target: number): number {
  if (range <= 0) return 1
  const rough = range / target
  const exp = Math.floor(Math.log10(rough))
  const frac = rough / 10 ** exp
  let nice: number
  if (frac < 1.5) nice = 1
  else if (frac < 3.5) nice = 2
  else if (frac < 7.5) nice = 5
  else nice = 10
  return nice * 10 ** exp
}

export function computeTicks(min: number, max: number, target: number): number[] {
  const step = niceStep(max - min, target)
  const start = Math.ceil(min / step) * step
  const end = Math.floor(max / step) * step
  const ticks: number[] = []
  for (let v = start; v <= end + step * 0.5; v += step) {
    ticks.push(Math.round(v * 1e10) / 1e10)
  }
  return ticks
}

function fmt(v: number): string {
  if (!isFinite(v)) return ''
  const a = Math.abs(v)
  if (a >= 1e6) return (v / 1e6).toFixed(1) + 'M'
  if (a >= 1000) return (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'K'
  if (Number.isInteger(v)) return v.toString()
  if (a < 0.001) return v.toExponential(1)
  const dec = Math.max(0, 3 - Math.floor(Math.log10(a)))
  return v.toFixed(dec)
}

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dpr: number,
  vp: Viewport,
  xLabel?: string,
  yLabel?: string,
) {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.scale(dpr, dpr)

  const labelGap = yLabel ? 22 : 6

  const xTicks = computeTicks(vp.xMin, vp.xMax, 8)
  const yTicks = computeTicks(vp.yMin, vp.yMax, 6)

  ctx.strokeStyle = 'rgba(255,255,255,0.07)'
  ctx.lineWidth = 1

  for (const t of xTicks) {
    const x = ((t - vp.xMin) / (vp.xMax - vp.xMin)) * w
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
  }
  for (const t of yTicks) {
    const y = (1 - (t - vp.yMin) / (vp.yMax - vp.yMin)) * h
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
  }

  // Zero lines
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'
  if (vp.xMin <= 0 && vp.xMax >= 0) {
    const x = ((-vp.xMin) / (vp.xMax - vp.xMin)) * w
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
  }
  if (vp.yMin <= 0 && vp.yMax >= 0) {
    const y = (1 - (-vp.yMin) / (vp.yMax - vp.yMin)) * h
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
  }

  // Tick labels
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  ctx.font = '10px system-ui, sans-serif'

  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  const xLabelH = xLabel ? 16 : 4
  for (const t of xTicks) {
    const x = ((t - vp.xMin) / (vp.xMax - vp.xMin)) * w
    ctx.fillText(fmt(t), x, h - xLabelH - 12)
  }

  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  for (const t of yTicks) {
    const y = (1 - (t - vp.yMin) / (vp.yMax - vp.yMin)) * h
    ctx.fillText(fmt(t), w - labelGap - 10, y)
  }

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  for (const t of yTicks) {
    const y = (1 - (t - vp.yMin) / (vp.yMax - vp.yMin)) * h
    ctx.fillText(fmt(t), labelGap, y)
  }

  // Axis titles
  if (xLabel) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.font = '11px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.fillText(xLabel, w / 2, h - 6)
  }
  if (yLabel) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.font = '11px system-ui, sans-serif'
    ctx.save()
    ctx.translate(12, h / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.fillText(yLabel, 0, 0)
    ctx.restore()
  }

  ctx.restore()
}
