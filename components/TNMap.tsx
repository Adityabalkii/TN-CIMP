// Finalized Version of TNmap which is below:
'use client'
 
import { MapContainer, TileLayer, GeoJSON, CircleMarker, Popup, useMap } from 'react-leaflet'
import { useEffect, useState } from 'react'
import type { PathOptions, Layer } from 'leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.heat'
 
type ReportPoint = {
  lat: number | null
  lng: number | null
  severity: number | null
}
 
export type TNMapProps = {
  healthScores: Record<string, number>
  reportPoints: ReportPoint[]
  selectedConstituencyName: string | null
  /** Constituency names belonging to the current scope (e.g. a district admin's
   *  own district). When provided, these are highlighted distinctly and the
   *  rest of Tamil Nadu fades into the background. */
  boundedConstituencyNames?: string[]
  /** When true, plot each report as an individual severity-colored dot —
   *  used where there's no health-score data to drive the choropleth (e.g.
   *  the district dashboard), so the map still shows something meaningful. */
  showSeverityBlips?: boolean
}
 
// Rough bounding box covering all of Tamil Nadu — the map is locked to this
// by default (no bounded scope provided).
const TN_BOUNDS = L.latLngBounds([8.0, 76.2], [13.6, 80.5])
 
function getColorForScore(score: number | undefined): string {
  if (score === undefined) return '#94a3b8'
  if (score >= 75) return '#16a34a'
  if (score >= 50) return '#84cc16'
  if (score >= 25) return '#f97316'
  return '#dc2626'
}
 
function getSeverityColor(severity: number | null): string {
  if (severity === null) return '#94a3b8'
  if (severity >= 4) return '#dc2626'
  if (severity === 3) return '#f97316'
  if (severity === 2) return '#eab308'
  return '#16a34a'
}
 
function HeatmapLayer({ points }: { points: ReportPoint[] }) {
  const map = useMap()
 
  useEffect(() => {
    const heatPoints: [number, number, number][] = points
      .filter((p) => typeof p.lat === 'number' && typeof p.lng === 'number')
      .map((p) => [p.lat as number, p.lng as number, (p.severity || 1) / 4])
 
    // @ts-ignore
    const heatLayer = L.heatLayer(heatPoints, { radius: 8, blur: 12, maxZoom: 12 })
    heatLayer.addTo(map)
 
    return () => {
      map.removeLayer(heatLayer)
    }
  }, [map, points])
 
  return null
}
 
function SeverityBlips({ points }: { points: ReportPoint[] }) {
  const plottable = points.filter(
    (p) => typeof p.lat === 'number' && typeof p.lng === 'number'
  )
 
  return (
    <>
      {plottable.map((p, i) => (
        <CircleMarker
          key={i}
          center={[p.lat as number, p.lng as number]}
          radius={6}
          pathOptions={{
            fillColor: getSeverityColor(p.severity),
            fillOpacity: 0.85,
            color: 'white',
            weight: 1.5,
          }}
        >
          <Popup>
            <div style={{ fontSize: '12px' }}>
              Severity: {p.severity ?? 'Unclassified'}
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </>
  )
}
 
// Controls the view programmatically:
// - zooms to a single selected constituency's real boundary, if one is picked
// - otherwise, if a bounded scope (e.g. a district's constituencies) is given,
//   fits to the combined boundary of just those constituencies
// - otherwise resets to the fixed statewide view
// Manual zoom/pan is disabled on the map itself, so this is the only way
// the view ever changes.
function MapController({
  geoData,
  selectedName,
  boundedNames,
}: {
  geoData: any
  selectedName: string | null
  boundedNames?: string[]
}) {
  const map = useMap()
 
  useEffect(() => {
    if (!geoData) return
 
    if (selectedName) {
      const feature = geoData.features.find((f: any) => f.properties.AC_NAME1 === selectedName)
      if (feature) {
        const layer = L.geoJSON(feature)
        map.fitBounds(layer.getBounds(), { padding: [20, 20] })
        return
      }
    }
 
    if (boundedNames && boundedNames.length > 0) {
      const matching = geoData.features.filter((f: any) =>
        boundedNames.includes(f.properties.AC_NAME1)
      )
      if (matching.length > 0) {
        const layer = L.geoJSON({ type: 'FeatureCollection', features: matching } as any)
        map.fitBounds(layer.getBounds(), { padding: [30, 30] })
        return
      }
    }
 
    map.fitBounds(TN_BOUNDS)
  }, [map, geoData, selectedName, boundedNames])
 
  return null
}
 
export default function TNMap({
  healthScores,
  reportPoints,
  selectedConstituencyName,
  boundedConstituencyNames,
  showSeverityBlips = false,
}: TNMapProps) {
  const [geoData, setGeoData] = useState<GeoJSON.FeatureCollection | null>(null)
  const [showHeatmap, setShowHeatmap] = useState(false)
 
  useEffect(() => {
    fetch('/tn-constituencies.geojson')
      .then((res) => res.json())
      .then((data) => setGeoData(data))
  }, [])
 
  const hasBoundedScope = !!(boundedConstituencyNames && boundedConstituencyNames.length > 0)
 
  function getChoroplethStyle(feature: any): PathOptions {
    const name = feature?.properties?.AC_NAME1
    const score = healthScores[name]
    const inScope = !hasBoundedScope || boundedConstituencyNames!.includes(name)
 
    if (hasBoundedScope && !inScope) {
      // Outside the current scope (e.g. not one of this district's own
      // constituencies) — fade into the background for context only.
      return {
        fillColor: '#E5E1D8',
        fillOpacity: 0.35,
        weight: 1,
        color: '#B8B2A3',
        opacity: 0.5,
      }
    }
 
    return {
      fillColor: score !== undefined ? getColorForScore(score) : '#0B6E5C',
      fillOpacity: showHeatmap ? 0.05 : score !== undefined ? 0.65 : 0.18,
      weight: inScope && hasBoundedScope ? 2 : 1,
      color: inScope && hasBoundedScope ? '#F26522' : 'white',
      opacity: 1,
    }
  }
 
  function onEachConstituency(feature: any, layer: Layer) {
    const name = feature?.properties?.AC_NAME1
    const score = healthScores[name]
    layer.bindTooltip(
      score !== undefined ? `<strong>${name}</strong><br/>Health Score: ${score}` : `<strong>${name}</strong>`,
      { sticky: true }
    )
  }
 
  return (
    <div className="relative">
      {!showSeverityBlips && (
        <button
          onClick={() => setShowHeatmap((prev) => !prev)}
          className={`absolute top-3 right-3 z-[1000] rounded-full px-4 py-2 text-xs font-display font-semibold shadow-lg transition-all duration-200 hover:-translate-y-0.5 ${
            showHeatmap
              ? 'bg-gradient-to-r from-[#F26522] to-[#0B6E5C] text-white'
              : 'bg-white text-[#1C2321] border border-orange-100 hover:border-[#F26522]/40'
          }`}
        >
          {showHeatmap ? '● Hide' : '○ Show'} Issue Density Heatmap
        </button>
      )}
 
      <div className="rounded-2xl overflow-hidden ring-1 ring-orange-50 shadow-sm">
        <MapContainer
          center={[10.9, 78.65]}
          zoom={7}
          minZoom={6}
          maxZoom={13}
          maxBounds={TN_BOUNDS}
          maxBoundsViscosity={1.0}
          dragging={false}
          zoomControl={false}
          scrollWheelZoom={false}
          doubleClickZoom={false}
          touchZoom={false}
          boxZoom={false}
          keyboard={false}
          style={{ height: '600px', width: '100%' }}
        >
          <TileLayer
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            attribution="Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community"
          />
          <TileLayer
            url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
            attribution=""
          />
          {geoData && (
            <GeoJSON
              key={Object.keys(healthScores).length + (boundedConstituencyNames?.length || 0)}
              data={geoData}
              style={getChoroplethStyle}
              onEachFeature={onEachConstituency}
            />
          )}
          {showHeatmap && !showSeverityBlips && <HeatmapLayer points={reportPoints} />}
          {showSeverityBlips && <SeverityBlips points={reportPoints} />}
          <MapController
            geoData={geoData}
            selectedName={selectedConstituencyName}
            boundedNames={boundedConstituencyNames}
          />
        </MapContainer>
      </div>
 
      <div className="absolute bottom-4 right-4 bg-white/95 backdrop-blur-sm rounded-xl border border-orange-50 px-4 py-3 text-xs shadow-lg z-[1000]">
        {showSeverityBlips ? (
          <>
            <p className="font-display font-semibold text-[#1C2321] mb-2">Report Severity</p>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block shrink-0" />
              <span className="text-slate-600">4 <span className="text-slate-400">Critical</span></span>
            </div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block shrink-0" />
              <span className="text-slate-600">3 <span className="text-slate-400">High</span></span>
            </div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-500 inline-block shrink-0" />
              <span className="text-slate-600">2 <span className="text-slate-400">Medium</span></span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-green-600 inline-block shrink-0" />
              <span className="text-slate-600">1 <span className="text-slate-400">Low</span></span>
            </div>
          </>
        ) : (
          <>
            <p className="font-display font-semibold text-[#1C2321] mb-2">Constituency Health</p>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-green-600 inline-block shrink-0" />
              <span className="text-slate-600">75–100 <span className="text-slate-400">Healthy</span></span>
            </div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-lime-500 inline-block shrink-0" />
              <span className="text-slate-600">50–74 <span className="text-slate-400">Fair</span></span>
            </div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block shrink-0" />
              <span className="text-slate-600">25–49 <span className="text-slate-400">Concerning</span></span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block shrink-0" />
              <span className="text-slate-600">0–24 <span className="text-slate-400">Critical</span></span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
 