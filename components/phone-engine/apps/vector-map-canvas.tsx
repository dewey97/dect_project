'use client'

import React from 'react'
import { Circle, Compass, MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isScannedMapLocation, type CaseLocation, type RouteResult } from '@/lib/maps/locations'
import type { MapVectorData } from '@/lib/types/map-vector'
import { pointsToSvgPath } from '@/lib/maps/vector-utils'
import { renderVectorMapToCanvas } from '@/lib/maps/canvas-renderer'
import { clusterPois } from '@/lib/maps/poi-cluster'

// Zoom = screen px per metre. 0.02 shows the whole 24 km city on a phone, 3 is street level
export const MAP_MIN_ZOOM = 0.02
export const MAP_MAX_ZOOM = 3

export interface VectorMapCanvasProps {
  pan: { x: number; y: number }
  zoom: number
  is3DView: boolean
  mapLayer: 'standard' | 'satellite'
  showTrafficLayer: boolean
  origin: CaseLocation
  destination: CaseLocation
  activeRoute: RouteResult
  baseRoute: RouteResult
  useAlternativeRoute: boolean
  setUseAlternativeRoute: (val: boolean) => void
  isNavigating: boolean
  vehiclePos: { x: number; y: number }
  droppedPin?: { x: number; y: number; title: string } | null
  caseLocations: CaseLocation[]
  selectedPlace: CaseLocation | null
  handlePinClick: (loc: CaseLocation) => void
  handleMapClick: (e: React.MouseEvent) => void
  handleMouseDown?: (e: React.MouseEvent | React.TouchEvent) => void
  handleMouseMove?: (e: React.MouseEvent | React.TouchEvent) => void
  handleMouseUp?: () => void
  handlePointerDown?: (e: React.PointerEvent) => void
  handlePointerMove?: (e: React.PointerEvent) => void
  handlePointerUp?: (e: React.PointerEvent) => void
  handleWheel?: (e: React.WheelEvent) => void
  isDragging?: boolean
  customMapVector?: MapVectorData | null
  mapContainerRef: React.RefObject<HTMLDivElement | null>
  scaleMeters: number
  setPan: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>
  setZoom: React.Dispatch<React.SetStateAction<number>>
  setIs3DView: React.Dispatch<React.SetStateAction<boolean>>
  setShowLayersSheet: (val: boolean) => void
  handleCenterMyLocation: () => void
  isCentered: boolean
  setIsCentered: (val: boolean) => void
  routeMidpoint: { x: number; y: number }
  showRoutePolyline?: boolean
}

function VectorMapCanvasComponent({
  pan,
  zoom,
  is3DView,
  mapLayer,
  showTrafficLayer,
  origin,
  destination,
  activeRoute,
  baseRoute,
  useAlternativeRoute,
  setUseAlternativeRoute,
  isNavigating,
  vehiclePos,
  caseLocations,
  selectedPlace,
  handlePinClick,
  handleMapClick,
  handleMouseDown,
  handleMouseMove,
  handleMouseUp,
  handlePointerDown,
  handlePointerMove,
  handlePointerUp,
  handleWheel,
  isDragging = false,
  customMapVector,
  mapContainerRef,
  scaleMeters,
  setPan,
  setZoom,
  setIs3DView,
  setShowLayersSheet,
  handleCenterMyLocation,
  isCentered,
  setIsCentered,
  routeMidpoint,
  showRoutePolyline = true
}: VectorMapCanvasProps) {
  const isCustomVector = Boolean(
    customMapVector && (customMapVector.water.length > 0 || customMapVector.roads.length > 0)
  )

  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const [viewSize, setViewSize] = React.useState({ width: 0, height: 0 })

  // Track the viewport size: the canvas is viewport-sized, not world-sized
  React.useEffect(() => {
    const container = mapContainerRef.current
    if (!container) return
    const update = () => setViewSize({ width: container.clientWidth, height: container.clientHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(container)
    return () => observer.disconnect()
  }, [mapContainerRef])

  // Draw the map for the current pan/zoom (culling and level of detail in canvas-renderer)
  React.useEffect(() => {
    if (!isCustomVector || !customMapVector || viewSize.width === 0) return
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.round(viewSize.width * dpr)
    const h = Math.round(viewSize.height * dpr)
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return
    renderVectorMapToCanvas(
      ctx,
      customMapVector,
      { pan, zoom, width: viewSize.width, height: viewSize.height, dpr },
      mapLayer
    )
  }, [isCustomVector, customMapVector, pan, zoom, mapLayer, viewSize])

  // Map space (metres) to screen px
  const toScreen = (p: { x: number; y: number }) => ({ x: pan.x + p.x * zoom, y: pan.y + p.y * zoom })
  const routePoints = (
    activeRoute.points && activeRoute.points.length >= 2
      ? activeRoute.points
      : [{ x: origin.x, y: origin.y }, { x: destination.x, y: destination.y }]
  ).map(toScreen)
  const altPoints = activeRoute.alternativePoints?.map(toScreen)
  const originPx = toScreen(origin)
  const destinationPx = toScreen(destination)
  const vehiclePx = toScreen(vehiclePos)
  const midpointPx = toScreen(routeMidpoint ?? { x: (origin.x + destination.x) / 2, y: (origin.y + destination.y) / 2 })
  const showPinLabels = zoom >= 0.2

  // Nearby pins fold into one with a count when zoomed out; route ends and the selected place stay visible
  const pinClusters = React.useMemo(
    () => clusterPois(caseLocations.map((l, i) => ({ id: l.id, x: l.x, y: l.y, priority: i })), zoom, 22),
    [caseLocations, zoom]
  )

  // Tap on a cluster: zoom in around it until its pins separate
  const zoomIntoCluster = (memberIds: string[]) => {
    const pts = caseLocations.filter((l) => memberIds.includes(l.id))
    const xs = pts.map((p) => p.x)
    const ys = pts.map((p) => p.y)
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2
    const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 50)
    const next = Math.min(MAP_MAX_ZOOM, Math.max(zoom * 2, (viewSize.width * 0.5) / span))
    setZoom(next)
    setPan({ x: viewSize.width / 2 - cx * next, y: viewSize.height / 2 - cy * next })
    setIsCentered(false)
  }

  // +/- buttons: zoom keeping the viewport centre fixed
  const zoomAroundCenter = (factor: number) => {
    const next = Math.min(MAP_MAX_ZOOM, Math.max(MAP_MIN_ZOOM, zoom * factor))
    const cx = viewSize.width / 2
    const cy = viewSize.height / 2
    setPan({ x: cx - ((cx - pan.x) / zoom) * next, y: cy - ((cy - pan.y) / zoom) * next })
    setZoom(next)
  }

  return (
    <div
      ref={mapContainerRef}
      onClick={handleMapClick}
      onPointerDown={handlePointerDown || handleMouseDown}
      onPointerMove={handlePointerMove || handleMouseMove}
      onPointerUp={handlePointerUp || handleMouseUp}
      onPointerCancel={handlePointerUp || handleMouseUp}
      onWheel={handleWheel}
      className={cn(
        'w-full h-full relative overflow-hidden cursor-grab active:cursor-grabbing select-none touch-none',
        isDragging && 'cursor-grabbing'
      )}
      style={{
        backgroundColor: mapLayer === 'satellite' ? '#18232c' : (customMapVector?.backgroundColor || '#F3F2EE')
      }}
    >
      {/* Map layers in screen space; the 3D tilt applies to the whole layer stack */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          transform: is3DView ? 'perspective(700px) rotateX(28deg)' : undefined,
          transformOrigin: '50% 60%',
        }}
      >
        {isCustomVector && customMapVector ? (
          <canvas
            ref={canvasRef}
            className="absolute inset-0 pointer-events-none select-none"
            style={{ width: `${viewSize.width}px`, height: `${viewSize.height}px` }}
          />
        ) : null}

        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          <defs>
            <linearGradient id="riverGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#55CBE8" />
              <stop offset="50%" stopColor="#56CCF2" />
              <stop offset="100%" stopColor="#49C2E8" />
            </linearGradient>
          </defs>

          {/* Route polyline along the road network (Dijkstra) */}
          {showRoutePolyline && origin && destination && origin.id !== destination.id && (
            <g className="pointer-events-none">
              {altPoints && altPoints.length >= 2 && (
                <path
                  d={pointsToSvgPath(altPoints, false, false)}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.55}
                />
              )}
              <path
                d={pointsToSvgPath(routePoints, false, false)}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={8}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={pointsToSvgPath(routePoints, false, false)}
                fill="none"
                stroke="#1A73E8"
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx={originPx.x} cy={originPx.y} r={7} fill="#1A73E8" stroke="#FFFFFF" strokeWidth={2.5} />
              <circle cx={destinationPx.x} cy={destinationPx.y} r={7} fill="#EA4335" stroke="#FFFFFF" strokeWidth={2.5} />
            </g>
          )}

          {/* Navigation puck */}
          {isNavigating && (
            <g
              transform={`translate(${vehiclePx.x}, ${vehiclePx.y})`}
              className="transition-transform duration-700 pointer-events-none"
            >
              <path d="M 0,-6 L -20,-45 L 20,-45 Z" fill="url(#riverGrad)" opacity="0.35" />
              <circle cx="0" cy="0" r="10" fill="#1A73E8" stroke="#FFFFFF" strokeWidth="3" />
              <path d="M 0,-4 L 3.5,4 L 0,2 L -3.5,4 Z" fill="#FFFFFF" />
            </g>
          )}
        </svg>

        {/* Distance / duration bubble at the route midpoint */}
        {showRoutePolyline && origin && destination && origin.id !== destination.id && (
          <div
            className="absolute pointer-events-auto transform -translate-x-1/2 -translate-y-1/2 shadow-xl rounded-full px-3 py-1 bg-[#1A73E8] text-white flex items-center gap-1.5 text-[11px] font-bold border-2 border-white animate-in zoom-in-75 cursor-default select-none z-20 whitespace-nowrap"
            style={{ left: midpointPx.x, top: midpointPx.y - 14 }}
          >
            <Compass className="size-3 text-white" />
            <span>{activeRoute.distanceText} {activeRoute.durationText ? `• ${activeRoute.durationText}` : ''}</span>
          </div>
        )}

        {/* Location pins */}
        {caseLocations
          .filter((loc) => (isCustomVector ? true : isScannedMapLocation(loc.id)))
          .map((loc) => {
            const isOrigin = showRoutePolyline && loc.id === origin.id
            const isDestination = showRoutePolyline && loc.id === destination.id
            const isSelected = loc.id === selectedPlace?.id
            const clusterMembers = pinClusters.members.get(loc.id)
            if (!isOrigin && !isDestination && !isSelected && pinClusters.hiddenBy.has(loc.id)) return null
            const at = toScreen(loc)
            if (at.x < -40 || at.y < -40 || at.x > viewSize.width + 40 || at.y > viewSize.height + 40) return null

            return (
              <div
                key={loc.id}
                className="map-pin-btn absolute pointer-events-auto -translate-x-1/2 -translate-y-1/2 cursor-pointer z-10 transition-transform active:scale-95 group"
                style={{ left: at.x, top: at.y }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (clusterMembers && !isOrigin && !isDestination && !isSelected) zoomIntoCluster(clusterMembers)
                  else handlePinClick(loc)
                }}
              >
                {isOrigin ? (
                  <div className="relative size-7 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full bg-[#1A73E8]/35 animate-ping opacity-75" />
                    <div className="size-5 rounded-full border-2 border-white bg-[#1A73E8] shadow-lg ring-2 ring-[#1A73E8] flex items-center justify-center">
                      <Circle className="size-1.5 fill-white text-white" />
                    </div>
                  </div>
                ) : isDestination ? (
                  <div className="relative size-7 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full bg-[#EA4335]/35 animate-ping opacity-75" />
                    <div className="size-5 rounded-full border-2 border-white bg-[#EA4335] shadow-lg ring-2 ring-[#EA4335] flex items-center justify-center">
                      <Circle className="size-1.5 fill-white text-white" />
                    </div>
                  </div>
                ) : isSelected ? (
                  <div className="relative -translate-y-3.5 cursor-pointer z-30 transition-transform animate-in zoom-in-75 duration-200">
                    <div className="flex flex-col items-center">
                      <div className="size-8 rounded-full bg-[#EA4335] text-white flex items-center justify-center shadow-[0_4px_12px_rgba(234,67,53,0.55)] border-2 border-white ring-2 ring-[#EA4335]/30">
                        <MapPin className="size-4.5 fill-white text-white" />
                      </div>
                      <div className="w-1.5 h-1.5 bg-[#EA4335] rotate-45 -mt-1 shadow-xs" />
                      <div className="w-3.5 h-1 bg-black/35 rounded-full blur-[1px] mt-0.5" />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center transition-transform group-hover:scale-110">
                    {clusterMembers ? (
                      <div className="min-w-5 h-5 px-1 rounded-full border-2 border-white shadow-md flex items-center justify-center bg-[#475569] text-white text-[10px] font-bold">
                        {clusterMembers.length}
                      </div>
                    ) : (
                      <div className="size-3.5 rounded-full border border-white shadow-xs flex items-center justify-center transition-all bg-[#475569]">
                        <div className="size-1 rounded-full bg-white" />
                      </div>
                    )}
                    {showPinLabels && (
                      <span className="mt-0.5 px-1 py-0.2 text-[8.5px] font-medium text-slate-700 bg-white/95 rounded shadow-xs border border-slate-200/50 whitespace-nowrap max-w-[100px] truncate pointer-events-none">
                        {loc.shortName || loc.name}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )
          })}
      </div>

      {/* ======================================================================= */}
      {/* MAP FLOATING CONTROLS                                                   */}
      {/* ======================================================================= */}
      <div className="absolute bottom-4 left-3 z-20 pointer-events-none flex flex-col items-start gap-0.5">
        <div className="h-1 w-12 border-b-2 border-l-2 border-r-2 border-gray-700 bg-black/10" />
        <span className="text-[9px] font-mono font-bold text-gray-700 drop-shadow-xs bg-white/70 px-1 rounded">
          {scaleMeters >= 1000 ? `${(scaleMeters / 1000).toFixed(1)} km` : `${scaleMeters} m`}
        </span>
      </div>

      <div className="absolute right-3 bottom-24 z-20 flex flex-col gap-2 pointer-events-auto">
        <div className="flex flex-col bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
          <button
            onClick={() => {
              zoomAroundCenter(1.5)
              setIsCentered(false)
            }}
            className="size-8 flex items-center justify-center text-gray-700 hover:bg-gray-100 border-b border-gray-100 font-bold text-sm cursor-pointer"
            title="Phóng to"
          >
            +
          </button>
          <button
            onClick={() => {
              zoomAroundCenter(1 / 1.5)
              setIsCentered(false)
            }}
            className="size-8 flex items-center justify-center text-gray-700 hover:bg-gray-100 font-bold text-sm cursor-pointer"
            title="Thu nhỏ"
          >
            −
          </button>
        </div>
      </div>
    </div>
  )
}

export const VectorMapCanvas = React.memo(VectorMapCanvasComponent)
