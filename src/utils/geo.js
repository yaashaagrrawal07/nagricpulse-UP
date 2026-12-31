import { CATEGORIES } from '../data/seedData'

const EARTH_RADIUS_M = 6371000

const toRad = (deg) => (deg * Math.PI) / 180

// Standard Haversine distance between two coordinates, returned in meters
export function distanceMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(EARTH_RADIUS_M * c)
}

export function formatDistance(meters) {
  if (meters < 1000) return `${meters} m`
  return `${(meters / 1000).toFixed(1)} km`
}

export function findNearbyDuplicate(issues, draft, radiusMeters = 250) {
  let closest = null

  for (const item of issues) {
    if (item.city !== draft.city || item.category !== draft.category) continue
    if (item.status === 'Resolved') continue

    const dist = distanceMeters(item.lat, item.lng, draft.lat, draft.lng)
    if (dist <= radiusMeters && (!closest || dist < closest.distance)) {
      closest = { issue: item, distance: dist }
    }
  }

  return closest
}

export function getNearestPoi(pois, city, lat, lng, type = null) {
  let best = null

  for (const poi of pois) {
    if (poi.city !== city) continue
    if (type && poi.type !== type) continue

    const dist = distanceMeters(lat, lng, poi.lat, poi.lng)
    if (!best || dist < best.distance) {
      best = { ...poi, distance: dist }
    }
  }

  return best
}

// Weighted 0-100 urgency score used to rank dispatch priority
export function calculateUrgency(issue, pois = []) {
  const severityPart = (issue.severity || 3) * 12 // max 60
  const crowdPart = Math.min((issue.upvotes || 0) * 0.55 + (issue.mergedReports || 1) * 2.5, 28)

  const nearestCritical = getNearestPoi(pois, issue.city, issue.lat, issue.lng, 'hospital')
  const proximityBoost =
    nearestCritical && nearestCritical.distance <= 600
      ? 12
      : nearestCritical && nearestCritical.distance <= 1200
        ? 6
        : 0

  return Math.min(100, Math.round(severityPart + crowdPart + proximityBoost))
}

export function getUrgencyTier(score) {
  if (score >= 80) return { label: 'Critical', badge: 'bg-red-100 text-red-700 border-red-200', dot: '#dc2626' }
  if (score >= 60) return { label: 'High', badge: 'bg-orange-100 text-orange-700 border-orange-200', dot: '#ea580c' }
  if (score >= 40) return { label: 'Medium', badge: 'bg-amber-100 text-amber-700 border-amber-200', dot: '#ca8a04' }
  return { label: 'Low', badge: 'bg-emerald-100 text-emerald-700 border-emerald-200', dot: '#16a34a' }
}

export function getCategoryMeta(categoryId) {
  return CATEGORIES.find((c) => c.id === categoryId) || CATEGORIES[0]
}

export function getSlaInfo(issue) {
  if (issue.status === 'Resolved') {
    return { overdue: false, label: 'Closed', hoursLeft: 0 }
  }

  const cat = getCategoryMeta(issue.category)
  const elapsedHours = (Date.now() - new Date(issue.createdAt).getTime()) / (1000 * 60 * 60)
  const remaining = cat.slaHours - elapsedHours

  if (remaining <= 0) {
    return {
      overdue: true,
      label: `Overdue ${Math.abs(remaining).toFixed(1)}h`,
      hoursLeft: remaining,
    }
  }

  return {
    overdue: false,
    label: `${remaining.toFixed(1)}h left`,
    hoursLeft: remaining,
  }
}

// Simple keyword triage for Hindi / Hinglish / English voice reports
export function detectCategoryFromText(text = '') {
  const t = text.toLowerCase()

  if (/(water|flood|drain|sewer|rain|paani|pani|jal|नाली|पानी|जलभराव|बाढ़)/.test(t)) {
    return 'waterlogging'
  }
  if (/(pothole|road|pit|crack|breaker|gaddha|sadak|सड़क|गड्ढा|गड्ढे)/.test(t)) {
    return 'pothole'
  }
  if (/(light|lamp|dark|pole|bijli|andhera|बत्ती|लाइट|बिजली|अंधेरा)/.test(t)) {
    return 'streetlight'
  }
  if (/(garbage|trash|waste|smell|dump|kachra|kuda|gandagi|कचरा|कूड़ा|गंदगी)/.test(t)) {
    return 'garbage'
  }
  if (/(traffic|signal|accident|jam|crowd|safety|barricade|जाम|ट्रैफिक|सुरक्षा|भीड़)/.test(t)) {
    return 'safety'
  }
  if (/(mosquito|dengue|health|hospital|clinic|fogging|बीमारी|मच्छर|डेंगू|अस्पताल)/.test(t)) {
    return 'medical'
  }

  return null
}

export function timeAgo(isoDate) {
  const diffMin = Math.max(1, Math.round((Date.now() - new Date(isoDate).getTime()) / 60000))
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.round(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  return `${Math.round(diffHr / 24)}d ago`
}
