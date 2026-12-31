import { useMemo, useState } from 'react'
import { Download, Printer, RotateCcw, Search, Clock, GitMerge } from 'lucide-react'
import { CITIES, CIVIC_POIS, STATUSES } from '../data/seedData'
import {
  calculateUrgency,
  getCategoryMeta,
  getSlaInfo,
  getUrgencyTier,
} from '../utils/geo'
import { downloadIssuesCsv } from '../services/api'
import { getText } from '../utils/i18n'

export default function OfficerPanel({
  city,
  issues,
  onStatusChange,
  onResetDemo,
  lang,
}) {
  const t = getText(lang)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return issues
      .filter((i) => {
        if (statusFilter !== 'All' && i.status !== statusFilter) return false
        if (!q) return true
        return (
          i.title.toLowerCase().includes(q) ||
          i.ward.toLowerCase().includes(q) ||
          i.id.toLowerCase().includes(q) ||
          getCategoryMeta(i.category).dept.toLowerCase().includes(q)
        )
      })
      .map((item) => ({
        ...item,
        urgency: calculateUrgency(item, CIVIC_POIS),
      }))
      .sort((a, b) => {
        if (a.status === 'Resolved' && b.status !== 'Resolved') return 1
        if (a.status !== 'Resolved' && b.status === 'Resolved') return -1
        return b.urgency - a.urgency
      })
  }, [issues, search, statusFilter])

  const openCount = issues.filter((i) => i.status !== 'Resolved').length
  const overdueCount = issues.filter((i) => getSlaInfo(i).overdue).length
  const resolvedCount = issues.filter((i) => i.status === 'Resolved').length

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-6 lg:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Municipal Command Center · {CITIES[city].name}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900">
            Officer Dispatch Queue
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Prioritized automatically by severity, citizen support, duplicates, and hospital proximity.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            onClick={() => downloadIssuesCsv(rows, `nagrikpulse-${city}.csv`)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            {t.exportCsv}
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            {t.printBrief}
          </button>
          <button
            onClick={onResetDemo}
            title="Reset sample data"
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Reports</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">{issues.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Active Queue</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-orange-600">{openCount}</p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
          <p className="text-xs font-medium text-red-600">SLA Breached</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-red-700">{overdueCount}</p>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4">
          <p className="text-xs font-medium text-teal-700">Resolved</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-teal-800">{resolvedCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket, ward, department..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-orange-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['All', ...STATUSES].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Dispatch Table */}
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Ticket & Issue</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">SLA Timer</th>
                <th className="px-4 py-3">Assigned Team</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    {t.noIssues}
                  </td>
                </tr>
              ) : (
                rows.map((item) => {
                  const cat = getCategoryMeta(item.category)
                  const tier = getUrgencyTier(item.urgency)
                  const sla = getSlaInfo(item)

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${tier.badge}`}>
                          {item.urgency} · {tier.label}
                        </span>
                      </td>

                      <td className="px-4 py-3 max-w-xs">
                        <div className="font-semibold text-slate-900">{item.title}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                          <span className="font-mono">{item.id}</span>
                          <span>· {item.ward}</span>
                          {item.mergedReports > 1 && (
                            <span className="inline-flex items-center gap-0.5 text-amber-700 font-medium">
                              <GitMerge className="h-3 w-3" /> {item.mergedReports}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 font-medium text-slate-800">
                          <span className="h-2 w-2 rounded-full" style={{ background: cat.color }} />
                          {cat.dept}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {lang === 'hi' ? cat.labelHi : cat.label}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            sla.overdue ? 'text-red-600' : item.status === 'Resolved' ? 'text-teal-700' : 'text-slate-700'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {sla.label}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-slate-600">
                        {item.assignedTeam || (
                          <span className="italic text-slate-400">{t.unassigned}</span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <select
                          value={item.status}
                          onChange={(e) => onStatusChange(item.id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-orange-500 cursor-pointer"
                        >
                          {STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
