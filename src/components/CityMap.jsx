import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Flame, Building2, Moon, Sun, Crosshair } from 'lucide-react'
import { CITIES, CIVIC_POIS } from '../data/seedData'
import {
  calculateUrgency,
  getCategoryMeta,
  getSlaInfo,
  getUrgencyTier,
} from '../utils/geo'
import { getText } from '../utils/i18n'

const TILES = {
  light: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attr: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
  dark: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attr: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
}

const POI_BADGE = {
  hospital: { short: 'H', color: '#dc2626' },
  police: { short: 'P', color: '#2563eb' },
  office: { short: 'N', color: '#0f766e' },
  school: { short: 'S', color: '#7c3aed' },
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export default function CityMap({
  city,
  issues,
  selectedIssueId,
  onSelectIssue,
  draftCoords,
  onMapPick,
  lang,
}) {
  const t = getText(lang)
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const tileRef = useRef(null)
  const markersLayerRef = useRef(null)
  const heatLayerRef = useRef(null)
  const poisLayerRef = useRef(null)
  const draftMarkerRef = useRef(null)

  const [showHeatmap, setShowHeatmap] = useState(true)
  const [showPois, setShowPois] = useState(true)
  const [mapStyle, setMapStyle] = useState('light')

  // Keep latest callback without re-initializing the map
  const onMapPickRef = useRef(onMapPick)
  onMapPickRef.current = onMapPick

  // Mount Leaflet map once
  useEffect(() => {
    const startCity = CITIES[city] || CITIES.lucknow
    const map = L.map(containerRef.current, {
      center: startCity.center,
      zoom: startCity.zoom,
      zoomControl: false,
    })

    L.control.zoom({ position: 'bottomright' }).addTo(map)

    tileRef.current = L.tileLayer(TILES.light.url, {
      attribution: TILES.light.attr,
      maxZoom: 19,
    }).addTo(map)

    heatLayerRef.current = L.layerGroup().addTo(map)
    poisLayerRef.current = L.layerGroup().addTo(map)
    markersLayerRef.current = L.layerGroup().addTo(map)

    map.on('click', (e) => {
      onMapPickRef.current?.({
        lat: Number(e.latlng.lat.toFixed(5)),
        lng: Number(e.latlng.lng.toFixed(5)),
      })
    })

    mapRef.current = map
    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 150)

    return () => {
      window.clearTimeout(resizeTimer)
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Swap basemap tiles on theme toggle
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (tileRef.current) map.removeLayer(tileRef.current)
    const cfg = TILES[mapStyle]
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attr,
      maxZoom: 19,
    }).addTo(map)
    tileRef.current.bringToBack()
  }, [mapStyle])

  // Fly to city when user switches UP cities
  useEffect(() => {
    const map = mapRef.current
    const target = CITIES[city]
    if (!map || !target) return
    map.flyTo(target.center, target.zoom, { duration: 0.7 })
  }, [city])

  // Center on selected issue
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selectedIssueId) return
    const target = issues.find((i) => i.id === selectedIssueId)
    if (target) {
      map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 14), { duration: 0.5 })
    }
  }, [selectedIssueId, issues])

  // Render issue pins + risk heatmap
  useEffect(() => {
    const markers = markersLayerRef.current
    const heat = heatLayerRef.current
    if (!markers || !heat) return

    markers.clearLayers()
    heat.clearLayers()

    for (const issue of issues) {
      const cat = getCategoryMeta(issue.category)
      const urgency = calculateUrgency(issue, CIVIC_POIS)
      const tier = getUrgencyTier(urgency)
      const sla = getSlaInfo(issue)
      const isSelected = issue.id === selectedIssueId
      const isResolved = issue.status === 'Resolved'
      const isCritical = !isResolved && urgency >= 80

      if (showHeatmap && !isResolved) {
        const radius = 160 + urgency * 3.8
        L.circle([issue.lat, issue.lng], {
          radius,
          stroke: false,
          fillColor: urgency >= 80 ? '#ef4444' : urgency >= 60 ? '#f97316' : '#eab308',
          fillOpacity: urgency >= 80 ? 0.2 : 0.14,
          interactive: false,
        }).addTo(heat)
      }

      const size = isSelected ? 34 : 26
      const color = isResolved ? '#0f766e' : cat.color

      const icon = L.divIcon({
        className: '',
        html: `<div class="issue-marker-pin ${isCritical ? 'is-critical' : ''}" style="width:${size}px;height:${size}px;background:${color};opacity:${isResolved ? 0.72 : 1}">
          <span style="color:#fff;font-size:${isSelected ? 12 : 10}px;font-weight:700">${urgency}</span>
        </div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      })

      const marker = L.marker([issue.lat, issue.lng], { icon })
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e)
        onSelectIssue?.(issue.id)
      })

      const popupHtml = `
        <div style="padding:12px 14px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
            <span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${cat.color};">${escapeHtml(lang === 'hi' ? cat.labelHi : cat.label)}</span>
            <span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;background:${tier.dot}1a;color:${tier.dot};">${urgency}/100 · ${escapeHtml(tier.label)}</span>
          </div>
          <div style="font-size:13px;font-weight:700;color:#0f172a;line-height:1.3;margin-bottom:4px;">${escapeHtml(issue.title)}</div>
          <div style="font-size:11px;color:#64748b;margin-bottom:8px;">${escapeHtml(issue.ward)} · ${escapeHtml(issue.id)}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;border-top:1px solid #f1f5f9;padding-top:7px;">
            <span style="font-weight:600;color:#334155;">${escapeHtml(issue.status)}</span>
            <span style="font-weight:600;color:${sla.overdue ? '#dc2626' : '#0f766e'};">${escapeHtml(sla.label)}</span>
          </div>
        </div>
      `
      marker.bindPopup(popupHtml, { offset: [0, -10] })
      marker.addTo(markers)
    }
  }, [issues, showHeatmap, selectedIssueId, lang, onSelectIssue])

  // Render hospitals, police stations, Nagar Nigam offices
  useEffect(() => {
    const layer = poisLayerRef.current
    if (!layer) return
    layer.clearLayers()
    if (!showPois) return

    const cityPois = CIVIC_POIS.filter((p) => p.city === city)
    for (const poi of cityPois) {
      const style = POI_BADGE[poi.type] || POI_BADGE.office
      const icon = L.divIcon({
        className: '',
        html: `<div class="poi-marker" style="background:${style.color}">${style.short}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      })
      L.marker([poi.lat, poi.lng], { icon })
        .bindTooltip(`${poi.name} (${poi.type})`, { direction: 'top', offset: [0, -12] })
        .addTo(layer)
    }
  }, [city, showPois])

  // Render orange draft pin when user clicks to report
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (draftMarkerRef.current) {
      map.removeLayer(draftMarkerRef.current)
      draftMarkerRef.current = null
    }

    if (draftCoords) {
      const icon = L.divIcon({
        className: '',
        html: '<div class="draft-pin"></div>',
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      })
      draftMarkerRef.current = L.marker([draftCoords.lat, draftCoords.lng], { icon }).addTo(map)
    }
  }, [draftCoords])

  return (
    <div className={`relative h-full w-full overflow-hidden ${mapStyle === 'dark' ? 'map-dark' : ''}`}>
      <div ref={containerRef} className="h-full w-full cursor-crosshair" />

      {/* Top-right floating map controls */}
      <div className="absolute right-3 top-3 z-[400] flex flex-wrap justify-end gap-1.5">
        <button
          onClick={() => setShowHeatmap((v) => !v)}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold shadow-sm transition cursor-pointer ${
            showHeatmap
              ? 'border-orange-300 bg-orange-600 text-white'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:bg-white'
          }`}
        >
          <Flame className="h-3.5 w-3.5" />
          {t.heatmap}
        </button>

        <button
          onClick={() => setShowPois((v) => !v)}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold shadow-sm transition cursor-pointer ${
            showPois
              ? 'border-slate-800 bg-slate-900 text-white'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:bg-white'
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          {t.pois}
        </button>

        <button
          onClick={() => setMapStyle((s) => (s === 'light' ? 'dark' : 'light'))}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-white cursor-pointer"
        >
          {mapStyle === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          {mapStyle === 'light' ? t.darkMap : t.lightMap}
        </button>
      </div>

      {/* Bottom-left click hint & POI key */}
      <div className="pointer-events-none absolute bottom-4 left-3 z-[400] flex flex-col gap-2 max-w-[320px]">
        <div className="flex items-center gap-2 rounded-lg border border-slate-200/80 bg-white/95 px-3 py-1.5 text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur">
          <Crosshair className="h-3.5 w-3.5 shrink-0 text-orange-600" />
          <span>{t.clickMapHint}</span>
        </div>

        <div className="hidden sm:flex items-center gap-2.5 rounded-lg border border-slate-200/80 bg-white/95 px-3 py-1.5 text-[10px] font-semibold text-slate-600 shadow-sm backdrop-blur">
          <span className="flex items-center gap-1">
            <i className="inline-block h-2.5 w-2.5 rounded-sm bg-red-600" /> H: Hospital
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block h-2.5 w-2.5 rounded-sm bg-blue-600" /> P: Police
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block h-2.5 w-2.5 rounded-sm bg-teal-700" /> N: Nagar Nigam
          </span>
        </div>
      </div>
    </div>
  )
}
