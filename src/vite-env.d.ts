/// <reference types="vite/client" />

declare module 'regl-gpu-lines' {
  import type { Regl, DrawCommand, DefaultContext, InitialContext } from 'regl'

  interface LinesConfig {
    vert: string
    frag: string
    debug?: boolean
    reorder?: boolean
    uniforms?: Record<string, any>
    [key: string]: any
  }

  interface DrawProps {
    join?: 'miter' | 'bevel' | 'round'
    cap?: 'square' | 'round' | 'none'
    joinResolution?: number
    capResolution?: number
    insertCaps?: boolean
    miterLimit?: number
    vertexCount: number
    endpointCount?: number
    vertexAttributes?: Record<string, any>
    endpointAttributes?: Record<string, any>
    viewportSize?: [number, number]
    vao?: any
    [key: string]: any
  }

  interface LinesInstance {
    (props: DrawProps): void
    vao: (props: { vertexAttributes?: Record<string, any>; endpointAttributes?: Record<string, any> }) => any
  }

  export default function createReglLines(
    regl: Regl,
    config: LinesConfig
  ): LinesInstance
}
