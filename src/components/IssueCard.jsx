import { ThumbsUp, Clock, GitMerge, MapPin, CheckCircle2 } from 'lucide-react'
import { CIVIC_POIS } from '../data/seedData'
import {
  calculateUrgency,
  formatDistance,
  getCategoryMeta,
  getNearestPoi,
  getSlaInfo,
  getUrgencyTier,
  timeAgo,
} from '../utils/geo'
import { getText } from '../utils/i18n'

const STATUS_STYLES = {
  Reported: 'bg-slate-100 text-slate-700',
  Dispatched: 'bg-blue-100 text-blue-700',
  'In Progress': 'bg-amber-100 text-amber-800',
  Resolved: 'bg-teal-100 text-teal-800',
}

export default function IssueCard({
  issue,
  selected,
  onSelect,
  onUpvote,
  upvoted,
  lang,
}) {
  const t = getText(lang)
  const cat = getCategoryMeta(issue.category)
  const urgency = calculateUrgency(issue, CIVIC_POIS)
  const tier = getUrgencyTier(urgency)
  const sla = getSlaInfo(issue)
  const nearestHospital = getNearestPoi(CIVIC_POIS, issue.city, issue.lat, issue.lng, 'hospital')

  return (
    <article
      onClick={() => onSelect(issue.id)}
      className={`group rounded-xl border bg-white p-3.5 transition cursor-pointer ${
        selected
          ? 'border-orange-500 ring-2 ring-orange-500/15 shadow-sm'
          : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ background: cat.color }}
          />
          <span className="text-[11px] font-semibold text-slate-600">
            {lang === 'hi' ? cat.labelHi : cat.label}
          </span>
          <span className="text-[10px] text-slate-400">· {issue.id}</span>
        </div>

        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${tier.badge}`}>
          {urgency}
        </span>
      </div>

      <h3 className="mt-1.5 text-sm font-semibold leading-snug text-slate-900 group-hover:text-orange-700 transition">
        {issue.title}
      </h3>

      {issue.photo && (
        <img
          src={issue.photo}
          alt={issue.title}
          className="mt-2 h-28 w-full rounded-lg object-cover border border-slate-100"
        />
      )}

      <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-500">
        <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
        <span className="truncate">{issue.ward}</span>
        {nearestHospital && nearestHospital.distance <= 1000 && (
          <span className="ml-auto shrink-0 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-600">
            {formatDistance(nearestHospital.distance)} to hospital
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLES[issue.status] || STATUS_STYLES.Reported}`}>
            {issue.status === 'Resolved' && <CheckCircle2 className="mr-1 inline h-3 w-3" />}
            {issue.status}
          </span>

          <span
            className={`flex items-center gap-1 text-[10px] font-medium ${
              sla.overdue ? 'text-red-600' : 'text-slate-500'
            }`}
          >
            <Clock className="h-3 w-3" />
            {issue.status === 'Resolved' ? timeAgo(issue.createdAt) : sla.label}
          </span>

          {issue.mergedReports > 1 && (
            <span className="flex items-center gap-0.5 text-[10px] font-medium text-slate-500">
              <GitMerge className="h-3 w-3" />
              {issue.mergedReports}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onUpvote(issue.id)
          }}
          className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
            upvoted
              ? 'border-orange-300 bg-orange-50 text-orange-700'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ThumbsUp className="h-3 w-3" />
          {issue.upvotes}
        </button>
      </div>
    </article>
  )
}
