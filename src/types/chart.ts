export interface DataStream {
  buffer: Float32Array
  count: number
  maxPoints: number
  readonly alive: boolean
  tick(): void
  reinit(): void
}

export interface Viewport {
  xMin: number
  xMax: number
  yMin: number
  yMax: number
}
