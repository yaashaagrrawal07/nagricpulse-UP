import { useMemo } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import { CATEGORIES, CITIES, CIVIC_POIS, STATUSES } from '../data/seedData'
import { calculateUrgency, getSlaInfo } from '../utils/geo'

const PIE_COLORS = ['#64748b', '#2563eb', '#d97706', '#0f766e']

export default function AnalyticsView({ city, issues, lang }) {
  const summary = useMemo(() => {
    const total = issues.length
    const resolved = issues.filter((i) => i.status === 'Resolved').length
    const rate = total ? Math.round((resolved / total) * 100) : 0
    const avgUrgency = total
      ? Math.round(issues.reduce((sum, i) => sum + calculateUrgency(i, CIVIC_POIS), 0) / total)
      : 0
    const overdue = issues.filter((i) => getSlaInfo(i).overdue).length
    const mergedSaved = issues.reduce((sum, i) => sum + Math.max(0, (i.mergedReports || 1) - 1), 0)

    return { total, resolved, rate, avgUrgency, overdue, mergedSaved }
  }, [issues])

  const categoryData = useMemo(
    () =>
      CATEGORIES.map((cat) => {
        const list = issues.filter((i) => i.category === cat.id)
        return {
          name: lang === 'hi' ? cat.labelHi : cat.label.split(' ')[0],
          Open: list.filter((i) => i.status !== 'Resolved').length,
          Resolved: list.filter((i) => i.status === 'Resolved').length,
          dept: cat.dept,
          total: list.length,
        }
      }),
    [issues, lang],
  )

  const statusData = useMemo(
    () =>
      STATUSES.map((st, idx) => ({
        name: st,
        value: issues.filter((i) => i.status === st).length,
        color: PIE_COLORS[idx],
      })).filter((d) => d.value > 0),
    [issues],
  )

  const deptLoad = useMemo(
    () => [...categoryData].sort((a, b) => b.total - a.total),
    [categoryData],
  )

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-6 lg:px-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">
          Live Transparency Report · {CITIES[city].name} ({CITIES[city].wards} Wards)
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900">
          Civic Performance Analytics
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Real-time breakdown computed from reported coordinates, SLA timers, and duplicate merges.
        </p>
      </div>

      {/* KPI Row */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Resolution Rate</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-teal-700">{summary.rate}%</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {summary.resolved} of {summary.total} tickets closed
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Avg. Urgency Score</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-orange-600">
            {summary.avgUrgency}
            <span className="text-base font-semibold text-slate-400">/100</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Weighted spatial priority</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Duplicate Tickets Avoided</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-slate-900">
            {summary.mergedSaved}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Auto-merged via 250m Haversine</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">SLA Breaches</p>
          <p className={`mt-1 font-display text-3xl font-extrabold ${summary.overdue ? 'text-red-600' : 'text-teal-700'}`}>
            {summary.overdue}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Flagged for escalation</p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Open vs Resolved by Category
          </h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Open" fill="#ea580c" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Resolved" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Ticket Lifecycle Mix
          </h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {statusData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Department Workload Bars */}
      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-sm font-bold text-slate-900">Department Workload</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {deptLoad.map((d) => {
            const pct = summary.total ? Math.round((d.total / summary.total) * 100) : 0
            return (
              <div key={d.dept} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                  <span>{d.dept}</span>
                  <span>
                    {d.total} ({pct}%)
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-slate-900 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
