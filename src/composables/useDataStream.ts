import type { DataStream } from '../types/chart'

export interface StreamOptions {
  maxPoints: number
  pointsPerFrame: number
  generator: (i: number) => number
}

export function useDataStream(opts: StreamOptions): DataStream {
  const { maxPoints, pointsPerFrame, generator } = opts
  const buffer = new Float32Array(maxPoints * 2)
  let count = 0

  function tick() {
    if (count >= maxPoints) return
    const toAdd = Math.min(pointsPerFrame, maxPoints - count)
    const offset = count * 2
    for (let i = 0; i < toAdd; i++) {
      buffer[offset + i * 2] = count + i
      buffer[offset + i * 2 + 1] = generator(count + i)
    }
    count += toAdd
  }

  function reinit() {
    count = 0
  }

  return {
    buffer,
    get count() { return count },
    maxPoints,
    get alive() { return count < maxPoints },
    tick,
    reinit,
  }
}
