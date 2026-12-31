import { INITIAL_ISSUES } from '../data/seedData'
import { getCategoryMeta } from '../utils/geo'

const STORAGE_KEY = 'nagrikpulse_issues_v1'
const UPVOTED_KEY = 'nagrikpulse_upvoted_v1'

// Flip this to true once the Express backend is running on port 5000
const USE_REMOTE_API = false
const API_BASE = '/api'

function readLocalIssues() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_ISSUES))
      return [...INITIAL_ISSUES]
    }
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) && parsed.length ? parsed : [...INITIAL_ISSUES]
  } catch {
    return [...INITIAL_ISSUES]
  }
}

function writeLocalIssues(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
}

export function getUpvotedIds() {
  try {
    const raw = localStorage.getItem(UPVOTED_KEY)
    return new Set(raw ? JSON.parse(raw) : [])
  } catch {
    return new Set()
  }
}

function saveUpvotedIds(set) {
  localStorage.setItem(UPVOTED_KEY, JSON.stringify([...set]))
}

function makeIssueId(city) {
  const prefix = { lucknow: 1, varanasi: 2, kanpur: 3, prayagraj: 4 }[city] || 5
  const suffix = Math.floor(100 + Math.random() * 899)
  return `NP-${prefix}${suffix}`
}

export async function fetchIssues(city = null) {
  if (USE_REMOTE_API) {
    const query = city ? `?city=${encodeURIComponent(city)}` : ''
    const res = await fetch(`${API_BASE}/issues${query}`)
    if (!res.ok) throw new Error('Failed to load issues from server')
    return res.json()
  }

  const all = readLocalIssues()
  return city ? all.filter((i) => i.city === city) : all
}

export async function createIssue(payload) {
  if (USE_REMOTE_API) {
    const res = await fetch(`${API_BASE}/issues`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) throw new Error('Failed to create issue')
    return res.json()
  }

  const all = readLocalIssues()
  const newIssue = {
    id: makeIssueId(payload.city),
    city: payload.city,
    category: payload.category,
    title: payload.title.trim(),
    description: payload.description.trim(),
    ward: payload.ward.trim() || 'General Ward',
    lat: Number(payload.lat),
    lng: Number(payload.lng),
    severity: Number(payload.severity) || 3,
    upvotes: 1,
    mergedReports: 1,
    status: 'Reported',
    reportedBy: payload.reportedBy.trim() || 'Anonymous Citizen',
    createdAt: new Date().toISOString(),
    assignedTeam: null,
    photo: payload.photo || null,
  }

  writeLocalIssues([newIssue, ...all])
  return newIssue
}

export async function upvoteIssue(issueId) {
  const upvoted = getUpvotedIds()
  const alreadyVoted = upvoted.has(issueId)

  if (USE_REMOTE_API) {
    const res = await fetch(`${API_BASE}/issues/${issueId}/upvote`, { method: 'PATCH' })
    if (!res.ok) throw new Error('Failed to upvote issue')
    return res.json()
  }

  const all = readLocalIssues()
  const updated = all.map((item) => {
    if (item.id !== issueId) return item
    const nextCount = alreadyVoted ? Math.max(0, item.upvotes - 1) : item.upvotes + 1
    return { ...item, upvotes: nextCount }
  })

  if (alreadyVoted) upvoted.delete(issueId)
  else upvoted.add(issueId)

  saveUpvotedIds(upvoted)
  writeLocalIssues(updated)
  return updated.find((i) => i.id === issueId)
}

export async function mergeDuplicateIssue(issueId) {
  if (USE_REMOTE_API) {
    const res = await fetch(`${API_BASE}/issues/${issueId}/merge`, { method: 'PATCH' })
    if (!res.ok) throw new Error('Failed to merge duplicate issue')
    return res.json()
  }

  const all = readLocalIssues()
  const updated = all.map((item) =>
    item.id === issueId
      ? {
          ...item,
          upvotes: item.upvotes + 1,
          mergedReports: (item.mergedReports || 1) + 1,
        }
      : item,
  )

  writeLocalIssues(updated)
  return updated.find((i) => i.id === issueId)
}

export async function updateIssueStatus(issueId, status, assignedTeam) {
  if (USE_REMOTE_API) {
    const res = await fetch(`${API_BASE}/issues/${issueId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, assignedTeam }),
    })
    if (!res.ok) throw new Error('Failed to update status')
    return res.json()
  }

  const all = readLocalIssues()
  const updated = all.map((item) => {
    if (item.id !== issueId) return item
    const cat = getCategoryMeta(item.category)
    return {
      ...item,
      status,
      assignedTeam:
        assignedTeam !== undefined
          ? assignedTeam
          : status === 'Reported'
            ? null
            : item.assignedTeam || `${cat.dept} Rapid Unit`,
    }
  })

  writeLocalIssues(updated)
  return updated.find((i) => i.id === issueId)
}

export function resetDemoData() {
  localStorage.removeItem(UPVOTED_KEY)
  writeLocalIssues(INITIAL_ISSUES)
  return [...INITIAL_ISSUES]
}

export function downloadIssuesCsv(issues, filename = 'nagrikpulse-issues.csv') {
  const headers = [
    'ID',
    'City',
    'Category',
    'Title',
    'Ward',
    'Status',
    'Severity',
    'Upvotes',
    'Merged Reports',
    'Assigned Team',
    'Latitude',
    'Longitude',
    'Created At',
  ]

  const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`

  const rows = issues.map((i) =>
    [
      i.id,
      i.city,
      i.category,
      i.title,
      i.ward,
      i.status,
      i.severity,
      i.upvotes,
      i.mergedReports || 1,
      i.assignedTeam || 'Unassigned',
      i.lat,
      i.lng,
      i.createdAt,
    ]
      .map(escape)
      .join(','),
  )

  const csv = [headers.join(','), ...rows].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
