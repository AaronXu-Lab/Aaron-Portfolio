import type { Viewport } from '@xyflow/react'

const prefix = 'canvas-kit:viewport:'
const viewports = new Map<string, Viewport>()
export const MIN_VIEWPORT_ZOOM = 0.1
export const MAX_VIEWPORT_ZOOM = 2.5

export function readViewport(flow: string): Viewport | undefined {
  const cached = viewports.get(flow)
  if (cached) return cached
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(prefix + flow) ?? 'null') as Partial<Viewport> | null
    const { x, y, zoom } = saved ?? {}
    if (typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y)
      && typeof zoom === 'number' && zoom >= MIN_VIEWPORT_ZOOM && zoom <= MAX_VIEWPORT_ZOOM) return { x, y, zoom }
  } catch { /* Invalid or unavailable storage falls back to the default fit. */ }
}

export function saveViewport(flow: string, viewport: Viewport) {
  viewports.set(flow, viewport)
  try {
    window.sessionStorage.setItem(prefix + flow, JSON.stringify(viewport))
  } catch { /* The in-memory viewport still survives switching pages. */ }
}
