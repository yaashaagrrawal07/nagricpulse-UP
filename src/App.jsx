import { useEffect, useMemo, useState } from 'react'
import { Search, CheckCircle2 } from 'lucide-react'
import Header from './components/Header'
import CityMap from './components/CityMap'
import IssueCard from './components/IssueCard'
import ReportDrawer from './components/ReportDrawer'
import OfficerPanel from './components/OfficerPanel'
import AnalyticsView from './components/AnalyticsView'
import { CATEGORIES, CITIES, CIVIC_POIS } from './data/seedData'
import {
  createIssue,
  fetchIssues,
  getUpvotedIds,
  mergeDuplicateIssue,
  resetDemoData,
  updateIssueStatus,
  upvoteIssue,
} from './services/api'
import { calculateUrgency } from './utils/geo'
import { getText } from './utils/i18n'

export default function App() {
  const [city, setCity] = useState('lucknow')
  const [view, setView] = useState('citizen')
  const [lang, setLang] = useState('en')
  const [issues, setIssues] = useState([])
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedIssueId, setSelectedIssueId] = useState(null)
  const [upvotedIds, setUpvotedIds] = useState(() => getUpvotedIds())

  const [reportOpen, setReportOpen] = useState(false)
  const [draftCoords, setDraftCoords] = useState(null)
  const [toast, setToast] = useState(null)

  const t = getText(lang)

  useEffect(() => {
    fetchIssues().then(setIssues).catch(() => notify('Failed to load reports'))
  }, [])

  function notify(message) {
    setToast(message)
    window.clearTimeout(notify._timer)
    notify._timer = window.setTimeout(() => setToast(null), 3000)
  }

  const cityIssues = useMemo(
    () => issues.filter((i) => i.city === city),
    [issues, city],
  )

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return cityIssues
      .filter((i) => {
        if (selectedCategory !== 'all' && i.category !== selectedCategory) return false
        if (!q) return true
        return (
          i.title.toLowerCase().includes(q) ||
          i.ward.toLowerCase().includes(q) ||
          i.id.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => {
        if (a.status === 'Resolved' && b.status !== 'Resolved') return 1
        if (a.status !== 'Resolved' && b.status === 'Resolved') return -1
        return calculateUrgency(b, CIVIC_POIS) - calculateUrgency(a, CIVIC_POIS)
      })
  }, [cityIssues, selectedCategory, searchQuery])

  const stats = useMemo(() => {
    const open = cityIssues.filter((i) => i.status !== 'Resolved')
    return {
      open: open.length,
      critical: open.filter((i) => calculateUrgency(i, CIVIC_POIS) >= 80).length,
      resolved: cityIssues.length - open.length,
    }
  }, [cityIssues])

  function handleCityChange(nextCity) {
    setCity(nextCity)
    setSelectedIssueId(null)
    setDraftCoords(null)
  }

  function handleMapPick(coords) {
    setDraftCoords(coords)
    setReportOpen(true)
  }

  function handleOpenReport() {
    if (!draftCoords) {
      const [lat, lng] = CITIES[city].center
      setDraftCoords({ lat, lng })
    }
    setReportOpen(true)
  }

  async function handleCreateIssue(payload) {
    const created = await createIssue(payload)
    setIssues((prev) => [created, ...prev])
    setSelectedIssueId(created.id)
    setDraftCoords(null)
    setView('citizen')
    notify(`Ticket ${created.id} submitted`)
  }

  async function handleUpvote(issueId) {
    const updated = await upvoteIssue(issueId)
    if (!updated) return
    setIssues((prev) => prev.map((i) => (i.id === issueId ? updated : i)))
    setUpvotedIds(getUpvotedIds())
  }

  async function handleMergeDuplicate(issueId) {
    const updated = await mergeDuplicateIssue(issueId)
    if (!updated) return
    setIssues((prev) => prev.map((i) => (i.id === issueId ? updated : i)))
    setSelectedIssueId(issueId)
    setDraftCoords(null)
    notify(`Merged into ${issueId} — priority boosted`)
  }

  async function handleStatusChange(issueId, nextStatus) {
    const updated = await updateIssueStatus(issueId, nextStatus)
    if (!updated) return
    setIssues((prev) => prev.map((i) => (i.id === issueId ? updated : i)))
    notify(`${issueId} moved to ${nextStatus}`)
  }

  function handleResetDemo() {
    const fresh = resetDemoData()
    setIssues(fresh)
    setUpvotedIds(new Set())
    setSelectedIssueId(null)
    notify('Sample UP city data restored')
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        city={city}
        onCityChange={handleCityChange}
        view={view}
        onViewChange={setView}
        lang={lang}
        onLangToggle={() => setLang((l) => (l === 'en' ? 'hi' : 'en'))}
        stats={stats}
        onOpenReport={handleOpenReport}
      />

      {view === 'citizen' && (
        <main className="flex flex-col-reverse lg:flex-row lg:h-[calc(100vh-4rem)]">
          {/* Left Issue Feed Sidebar */}
          <aside className="flex w-full flex-col border-t border-slate-200 bg-slate-50 lg:w-[400px] lg:shrink-0 lg:border-t-0 lg:border-r">
            <div className="border-b border-slate-200 bg-white p-3.5 space-y-2.5">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={lang === 'hi' ? 'वार्ड या टिकट खोजें...' : 'Search ward, issue, ticket ID...'}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-orange-500 focus:bg-white"
                />
              </div>

              <div className="thin-scroll flex gap-1.5 overflow-x-auto pb-0.5">
                <button
                  onClick={() => setSelectedCategory('all')}
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {t.allCategories} ({cityIssues.length})
                </button>
                {CATEGORIES.map((c) => {
                  const active = selectedCategory === c.id
                  return (
                    <button
                      key={c.id}
                      onClick={() => setSelectedCategory(c.id)}
                      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: c.color }} />
                      {lang === 'hi' ? c.labelHi : c.label.split(' ')[0]}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="thin-scroll flex-1 overflow-y-auto p-3.5 space-y-2.5 max-h-[55vh] lg:max-h-none">
              <div className="flex items-center justify-between px-0.5 text-[11px] font-semibold text-slate-500">
                <span>
                  {t.nearbyIssues} ({filteredIssues.length})
                </span>
                <span>Sorted by urgency</span>
              </div>

              {filteredIssues.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                  {t.noIssues}
                </div>
              ) : (
                filteredIssues.map((item) => (
                  <IssueCard
                    key={item.id}
                    issue={item}
                    selected={selectedIssueId === item.id}
                    onSelect={setSelectedIssueId}
                    onUpvote={handleUpvote}
                    upvoted={upvotedIds.has(item.id)}
                    lang={lang}
                  />
                ))
              )}
            </div>
          </aside>

          {/* Interactive Map Area */}
          <div className="h-[52vh] w-full flex-1 lg:h-full">
            <CityMap
              city={city}
              issues={filteredIssues}
              selectedIssueId={selectedIssueId}
              onSelectIssue={setSelectedIssueId}
              draftCoords={draftCoords}
              onMapPick={handleMapPick}
              lang={lang}
            />
          </div>
        </main>
      )}

      {view === 'officer' && (
        <OfficerPanel
          city={city}
          issues={cityIssues}
          onStatusChange={handleStatusChange}
          onResetDemo={handleResetDemo}
          lang={lang}
        />
      )}

      {view === 'analytics' && (
        <AnalyticsView city={city} issues={cityIssues} lang={lang} />
      )}

      <ReportDrawer
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        city={city}
        coords={draftCoords}
        issues={issues}
        onSubmit={handleCreateIssue}
        onMergeDuplicate={handleMergeDuplicate}
        lang={lang}
      />

      {toast && (
        <div className="no-print fixed bottom-5 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-teal-400" />
          {toast}
        </div>
      )}
    </div>
  )
}
