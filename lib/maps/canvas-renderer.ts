/**
 * HTML5 Canvas 2D vector map renderer for the phone Maps app.
 *
 * The canvas has the size of the phone viewport and draws map space through
 * `pan` / `zoom` (screen = pan + map * zoom), so a 24 x 26 km world with negative
 * coordinates fits without a giant bitmap. Features outside the viewport are culled,
 * small features drop out when zoomed out (same thresholds as Map Studio), and lines
 * keep a minimum width on screen.
 */

import type { Point, MapVectorData, RoadFeature } from '@/lib/types/map-vector'

export interface ViewportBox {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** Map-space box visible through the viewport */
export function calculateVisibleBounds(
  pan: { x: number; y: number },
  zoom: number,
  viewWidth: number,
  viewHeight: number,
  padding = 100
): ViewportBox {
  return {
    minX: (-pan.x - padding) / zoom,
    minY: (-pan.y - padding) / zoom,
    maxX: (-pan.x + viewWidth + padding) / zoom,
    maxY: (-pan.y + viewHeight + padding) / zoom,
  }
}

// Bounding boxes are computed once per point array, not every frame
const bboxCache = new WeakMap<Point[], ViewportBox>()

function bboxOf(points: Point[]): ViewportBox {
  let box = bboxCache.get(points)
  if (box) return box
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  box = { minX, minY, maxX, maxY }
  bboxCache.set(points, box)
  return box
}

export function isFeatureInViewport(points: Point[], vp: ViewportBox): boolean {
  if (!points || points.length === 0) return false
  const b = bboxOf(points)
  return b.maxX >= vp.minX && b.minX <= vp.maxX && b.maxY >= vp.minY && b.minY <= vp.maxY
}

/** Diagonal of the feature on screen, in px */
function screenSize(points: Point[], zoom: number): number {
  const b = bboxOf(points)
  return Math.hypot(b.maxX - b.minX, b.maxY - b.minY) * zoom
}

// Level of detail, shared with Map Studio (isFeatureInView)
const ROAD_MIN_ZOOM: Partial<Record<RoadFeature['type'], number>> = {
  avenue: 0.06,
  street: 0.35,
  alley: 0.6,
}
// Minimum on-screen line width per road type, in px
const ROAD_MIN_PX: Record<RoadFeature['type'], number> = {
  highway: 3.5,
  avenue: 2,
  bridge: 2,
  street: 1.2,
  alley: 0.8,
}

function tracePath(ctx: CanvasRenderingContext2D, pts: Point[], closed: boolean) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  if (closed) ctx.closePath()
}

type AreaItem =
  | { z: number; water: NonNullable<MapVectorData['water']>[number]; zone: null }
  | { z: number; water: null; zone: NonNullable<MapVectorData['zones']>[number] }

const areaCache = new WeakMap<MapVectorData, AreaItem[]>()

/** Water and zones merged and sorted by zIndex, once per map */
function areaOrder(mapData: MapVectorData): AreaItem[] {
  let list = areaCache.get(mapData)
  if (list) return list
  list = [
    ...(mapData.water || []).map((w): AreaItem => ({ z: w.zIndex ?? 2, water: w, zone: null })),
    ...(mapData.zones || []).map((zn): AreaItem => ({ z: zn.zIndex ?? 3, water: null, zone: zn })),
  ].sort((a, b) => a.z - b.z)
  areaCache.set(mapData, list)
  return list
}

export function renderVectorMapToCanvas(
  ctx: CanvasRenderingContext2D,
  mapData: MapVectorData,
  view: { pan: { x: number; y: number }; zoom: number; width: number; height: number; dpr: number },
  mapLayer: 'standard' | 'satellite' = 'standard'
) {
  const { pan, zoom, width, height, dpr } = view
  const isSatellite = mapLayer === 'satellite'
  const viewport = calculateVisibleBounds(pan, zoom, width, height, 60)
  const px = (n: number) => n / zoom // screen px to map units

  // Background, in screen space
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.globalAlpha = 1
  ctx.fillStyle = isSatellite ? '#18232c' : mapData.backgroundColor || '#F3F2EE'
  ctx.fillRect(0, 0, width, height)

  // Map space
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * pan.x, dpr * pan.y)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // Water and zones in zIndex order (land patches sit above lakes, parks above water);
  // features smaller than a few px on screen are skipped
  const areas = areaOrder(mapData)
  for (const { water: w, zone: zn } of areas) {
    if (zn) {
      const pts = zn.points
      if (!pts || pts.length < 3 || !isFeatureInViewport(pts, viewport)) continue
      if (screenSize(pts, zoom) < 12) continue
      tracePath(ctx, pts, true)
      ctx.globalAlpha = zn.opacity ?? 0.5
      ctx.fillStyle = isSatellite ? 'rgba(30, 41, 59, 0.4)' : zn.fillColor
      ctx.fill()
      if (zn.strokeColor && (zn.strokeWidth ?? 1) > 0 && zoom > 0.3) {
        ctx.strokeStyle = zn.strokeColor
        ctx.lineWidth = zn.strokeWidth || 1
        ctx.stroke()
      }
    } else if (w) {
      const pts = w.points
      if (!pts || pts.length < 2 || !isFeatureInViewport(pts, viewport)) continue
      if (screenSize(pts, zoom) < 6) continue
      tracePath(ctx, pts, Boolean(w.closed))
      ctx.globalAlpha = w.opacity ?? 0.9
      if (w.closed) {
        ctx.fillStyle = isSatellite ? '#1A365D' : w.color
        ctx.fill()
      } else {
        ctx.strokeStyle = isSatellite ? '#1A365D' : w.color
        ctx.lineWidth = Math.max(w.width || 60, px(1.5))
        ctx.stroke()
      }
    }
  }
  ctx.globalAlpha = 1

  // Roads: casings first, then surfaces; small roads first so main roads stay on top
  const order: RoadFeature['type'][] = ['alley', 'street', 'avenue', 'bridge', 'highway']
  const visibleRoads: RoadFeature[] = []
  for (const r of mapData.roads || []) {
    if (!r.points || r.points.length < 2) continue
    if (zoom < (ROAD_MIN_ZOOM[r.type] ?? 0)) continue
    if (!isFeatureInViewport(r.points, viewport)) continue
    visibleRoads.push(r)
  }
  visibleRoads.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))
  const showCasing = zoom >= 0.15

  for (const pass of ['casing', 'surface'] as const) {
    if (pass === 'casing' && !showCasing) continue
    for (const r of visibleRoads) {
      const surface = Math.max(r.width, px(ROAD_MIN_PX[r.type] ?? 1))
      tracePath(ctx, r.points, false)
      if (pass === 'casing') {
        ctx.strokeStyle = isSatellite ? '#475569' : r.casingColor || '#94A3B8'
        ctx.lineWidth = surface + Math.max((r.casingWidth || 1) * 2, px(1))
      } else {
        // Zoomed far out the white surface vanishes on the light background: draw it in the casing colour
        ctx.strokeStyle = isSatellite
          ? '#334155'
          : showCasing || r.color !== '#FFFFFF'
            ? r.color || '#FFFFFF'
            : r.casingColor || '#B8CBD8'
        ctx.lineWidth = surface
        ctx.setLineDash(r.dashed ? [8, 6] : [])
      }
      ctx.stroke()
    }
  }
  ctx.setLineDash([])

  // Railways: line, plus sleepers when they are at least 4px apart on screen
  for (const rw of mapData.railways || []) {
    const pts = rw.points
    if (!pts || pts.length < 2 || !isFeatureInViewport(pts, viewport)) continue
    ctx.strokeStyle = rw.color || '#475569'
    ctx.lineWidth = Math.max(1.8, px(1.5))
    tracePath(ctx, pts, false)
    ctx.stroke()

    const spacing = rw.sleeperSpacing || 12
    if (spacing * zoom < 4) continue
    const tie = (rw.width || 8) / 2 + 2.5
    ctx.lineWidth = 2
    ctx.lineCap = 'butt'
    ctx.beginPath()
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i]
      const p2 = pts[i + 1]
      const len = Math.hypot(p2.x - p1.x, p2.y - p1.y)
      if (len === 0) continue
      const dx = (p2.x - p1.x) / len
      const dy = (p2.y - p1.y) / len
      for (let d = 0; d < len; d += spacing) {
        const x = p1.x + dx * d
        const y = p1.y + dy * d
        ctx.moveTo(x - dy * tie, y + dx * tie)
        ctx.lineTo(x + dy * tie, y - dx * tie)
      }
    }
    ctx.stroke()
    ctx.lineCap = 'round'
  }

  // Street names in screen space, along the longest visible segment, kept upright;
  // a name that would overlap one already placed is skipped (main roads first)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  if (zoom >= 0.6) {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '500 10px Inter, sans-serif'
    ctx.lineWidth = 3
    ctx.strokeStyle = isSatellite ? '#0f172a' : 'rgba(255,255,255,0.95)'
    ctx.fillStyle = isSatellite ? '#E2E8F0' : '#475569'
    const placed: ViewportBox[] = []
    const seenNames = new Set<string>()
    for (let i = visibleRoads.length - 1; i >= 0; i--) {
      const r = visibleRoads[i]
      if (!r.name || seenNames.has(r.name)) continue
      let best = -1
      let bestLen = 0
      for (let k = 0; k < r.points.length - 1; k++) {
        const a = r.points[k]
        const b = r.points[k + 1]
        const mx = pan.x + ((a.x + b.x) / 2) * zoom
        const my = pan.y + ((a.y + b.y) / 2) * zoom
        if (mx < 0 || my < 0 || mx > width || my > height) continue
        const len = Math.hypot(b.x - a.x, b.y - a.y) * zoom
        if (len > bestLen) {
          bestLen = len
          best = k
        }
      }
      if (best < 0) continue
      const textWidth = ctx.measureText(r.name).width
      if (bestLen < textWidth + 16) continue
      const a = r.points[best]
      const b = r.points[best + 1]
      const cx = pan.x + ((a.x + b.x) / 2) * zoom
      const cy = pan.y + ((a.y + b.y) / 2) * zoom
      let angle = Math.atan2(b.y - a.y, b.x - a.x)
      if (angle > Math.PI / 2) angle -= Math.PI
      if (angle < -Math.PI / 2) angle += Math.PI
      const half = textWidth / 2 + 4
      const box = {
        minX: cx - half * Math.abs(Math.cos(angle)) - 7,
        maxX: cx + half * Math.abs(Math.cos(angle)) + 7,
        minY: cy - half * Math.abs(Math.sin(angle)) - 7,
        maxY: cy + half * Math.abs(Math.sin(angle)) + 7,
      }
      if (placed.some((o) => box.minX < o.maxX && box.maxX > o.minX && box.minY < o.maxY && box.maxY > o.minY)) continue
      placed.push(box)
      seenNames.add(r.name)
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(angle)
      ctx.strokeText(r.name, 0, 0)
      ctx.fillText(r.name, 0, 0)
      ctx.restore()
    }
  }

  // Labels in screen space: screenSize labels keep their font size, others scale with the map
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const l of mapData.labels || []) {
    if (l.maxZoom !== undefined && zoom > l.maxZoom) continue
    if (l.x < viewport.minX || l.x > viewport.maxX || l.y < viewport.minY || l.y > viewport.maxY) continue
    const size = l.screenSize ? l.fontSize || 12 : (l.fontSize || 12) * zoom
    if (size < 7) continue
    ctx.save()
    ctx.translate(pan.x + l.x * zoom, pan.y + l.y * zoom)
    if (l.rotation) ctx.rotate((l.rotation * Math.PI) / 180)
    ctx.font = `${l.fontWeight === 'normal' ? 400 : 700} ${size}px Inter, sans-serif`
    ctx.lineWidth = 3
    ctx.strokeStyle = isSatellite ? '#0f172a' : 'rgba(255,255,255,0.9)'
    ctx.strokeText(l.text, 0, 0)
    ctx.fillStyle = isSatellite ? '#E2E8F0' : l.color
    ctx.fillText(l.text, 0, 0)
    ctx.restore()
  }
}
