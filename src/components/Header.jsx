import { MapPin, BarChart3, ShieldCheck, Users, Plus, Languages } from 'lucide-react'
import { CITIES } from '../data/seedData'
import { getText } from '../utils/i18n'

export default function Header({
  city,
  onCityChange,
  view,
  onViewChange,
  lang,
  onLangToggle,
  stats,
  onOpenReport,
}) {
  const t = getText(lang)

  const navItems = [
    { id: 'citizen', label: t.citizen, icon: Users },
    { id: 'officer', label: t.officer, icon: ShieldCheck },
    { id: 'analytics', label: t.analytics, icon: BarChart3 },
  ]

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 lg:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <MapPin className="h-5 w-5 text-orange-400" />
          </div>
          <div className="leading-tight truncate">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-base font-extrabold tracking-tight text-slate-900">
                NagrikPulse
              </span>
              <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">
                UP
              </span>
            </div>
            <p className="hidden text-[11px] text-slate-500 sm:block truncate">{t.brandSub}</p>
          </div>
        </div>

        {/* Mode Switcher */}
        <nav className="hidden md:flex items-center rounded-xl bg-slate-100 p-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = view === item.id
            return (
              <button
                key={item.id}
                onClick={() => onViewChange(item.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-orange-600' : ''}`} />
                {item.label}
              </button>
            )
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Quick stats (xl screens) */}
          <div className="hidden xl:flex items-center gap-2 mr-1 text-xs font-medium">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
              {stats.open} <span className="text-slate-500">{t.open}</span>
            </span>
            <span className="rounded-lg bg-red-50 px-2.5 py-1 text-red-700 border border-red-100">
              {stats.critical} <span className="text-red-500">{t.critical}</span>
            </span>
            <span className="rounded-lg bg-teal-50 px-2.5 py-1 text-teal-700 border border-teal-100">
              {stats.resolved} <span className="text-teal-600">{t.resolved}</span>
            </span>
          </div>

          <select
            value={city}
            onChange={(e) => onCityChange(e.target.value)}
            aria-label="Select UP City"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-orange-500 cursor-pointer"
          >
            {Object.values(CITIES).map((c) => (
              <option key={c.id} value={c.id}>
                {lang === 'hi' ? c.nameHi : c.name}
              </option>
            ))}
          </select>

          <button
            onClick={onLangToggle}
            title="Switch Language"
            className="flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Languages className="h-3.5 w-3.5 text-teal-600" />
            <span>{lang === 'en' ? 'HI' : 'EN'}</span>
          </button>

          <button
            onClick={onOpenReport}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-orange-600 px-3 text-xs font-semibold text-white shadow-sm hover:bg-orange-700 transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">{t.reportIssue}</span>
          </button>
        </div>
      </div>

      {/* Mobile nav strip */}
      <div className="flex md:hidden border-t border-slate-100 bg-slate-50 px-3 py-1.5 gap-1">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = view === item.id
          return (
            <button
              key={item.id}
              onClick={() => onViewChange(item.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          )
        })}
      </div>
    </header>
  )
}
