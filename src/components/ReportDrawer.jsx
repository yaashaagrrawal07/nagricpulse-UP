import { useEffect, useMemo, useRef, useState } from 'react'
import { X, Mic, MicOff, Upload, AlertTriangle, GitMerge, MapPin } from 'lucide-react'
import { CATEGORIES, CITIES } from '../data/seedData'
import {
  detectCategoryFromText,
  findNearbyDuplicate,
  formatDistance,
  getCategoryMeta,
} from '../utils/geo'
import { getText } from '../utils/i18n'

export default function ReportDrawer({
  open,
  onClose,
  city,
  coords,
  issues,
  onSubmit,
  onMergeDuplicate,
  lang,
}) {
  const t = getText(lang)
  const recognitionRef = useRef(null)

  const [category, setCategory] = useState('waterlogging')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [ward, setWard] = useState('')
  const [severity, setSeverity] = useState(4)
  const [reportedBy, setReportedBy] = useState('')
  const [photo, setPhoto] = useState(null)
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const activeCoords = coords || {
    lat: CITIES[city].center[0],
    lng: CITIES[city].center[1],
  }

  // Stop speech recognition cleanly if drawer closes
  useEffect(() => {
    if (!open && recognitionRef.current) {
      recognitionRef.current.stop()
      setListening(false)
    }
    if (open) setError('')
  }, [open])

  const duplicateMatch = useMemo(() => {
    if (!open) return null
    return findNearbyDuplicate(
      issues,
      { city, category, lat: activeCoords.lat, lng: activeCoords.lng },
      250,
    )
  }, [open, issues, city, category, activeCoords.lat, activeCoords.lng])

  function handleVoice() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRec) {
      setError(t.voiceUnsupported)
      return
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop()
      setListening(false)
      return
    }

    const rec = new SpeechRec()
    rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
    rec.interimResults = false
    rec.maxAlternatives = 1

    rec.onstart = () => {
      setError('')
      setListening(true)
    }

    rec.onresult = (event) => {
      const transcript = event.results[0][0].transcript
      setDescription((prev) => (prev ? `${prev} ${transcript}` : transcript))
      if (!title.trim()) setTitle(transcript.slice(0, 68))

      const detected = detectCategoryFromText(transcript)
      if (detected) setCategory(detected)
    }

    rec.onerror = () => {
      setListening(false)
      setError('Could not capture voice clearly. Try typing or speaking again.')
    }

    rec.onend = () => setListening(false)

    recognitionRef.current = rec
    rec.start()
  }

  function handlePhotoUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      setError('Photo must be under 2 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => setPhoto(reader.result)
    reader.readAsDataURL(file)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!title.trim()) {
      setError('Please add a short title for the issue.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await onSubmit({
        city,
        category,
        title,
        description,
        ward: ward || `${CITIES[city].name} Central`,
        lat: activeCoords.lat,
        lng: activeCoords.lng,
        severity,
        reportedBy,
        photo,
      })
      setTitle('')
      setDescription('')
      setWard('')
      setSeverity(4)
      setPhoto(null)
      onClose()
    } catch {
      setError('Something went wrong while saving the report.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  const catMeta = getCategoryMeta(category)

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">{t.reportIssue}</h2>
            <p className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
              <MapPin className="h-3 w-3 text-orange-600" />
              {activeCoords.lat.toFixed(4)}, {activeCoords.lng.toFixed(4)} · {CITIES[city].name}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="thin-scroll flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Voice Report Button */}
          <button
            type="button"
            onClick={handleVoice}
            className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition cursor-pointer ${
              listening
                ? 'border-red-300 bg-red-50 text-red-700 animate-pulse'
                : 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {listening ? t.voiceListening : t.voiceStart}
          </button>

          {/* 250m Duplicate Detection Alert */}
          {duplicateMatch && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-amber-900">
                    {t.duplicateTitle} ({formatDistance(duplicateMatch.distance)} away)
                  </p>
                  <p className="mt-1 text-xs text-amber-800 font-medium">
                    {duplicateMatch.issue.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-700">
                    {duplicateMatch.issue.id} · {duplicateMatch.issue.upvotes} supports ·{' '}
                    {duplicateMatch.issue.mergedReports} {t.merged}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onMergeDuplicate(duplicateMatch.issue.id)
                      onClose()
                    }}
                    className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                  >
                    <GitMerge className="h-3.5 w-3.5" />
                    {t.mergeInstead}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Category Picker */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Category ({catMeta.dept})
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {CATEGORIES.map((c) => {
                const active = category === c.id
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.color }} />
                    <span className="truncate">{lang === 'hi' ? c.labelHi : c.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{t.titleLabel}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Waterlogging outside metro gate"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-orange-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{t.descLabel}</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add landmark or how it affects commuters..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-orange-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">{t.wardLabel}</label>
              <input
                type="text"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                placeholder="Ward 42 · Hazratganj"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">{t.reporterLabel}</label>
              <input
                type="text"
                value={reportedBy}
                onChange={(e) => setReportedBy(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-orange-500"
              />
            </div>
          </div>

          {/* Severity Slider */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>{t.severityLabel}</span>
              <span className="text-orange-600">{severity} / 5</span>
            </div>
            <input
              type="range"
              min="1"
              max="5"
              value={severity}
              onChange={(e) => setSeverity(Number(e.target.value))}
              className="w-full accent-orange-600 cursor-pointer"
            />
          </div>

          {/* Photo Upload */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">{t.photoLabel}</label>
            <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer">
              <Upload className="h-4 w-4 text-slate-400" />
              <span>{photo ? 'Change photo' : 'Upload JPG / PNG (max 2 MB)'}</span>
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
            {photo && (
              <img
                src={photo}
                alt="Preview"
                className="mt-2 h-32 w-full rounded-lg object-cover border border-slate-200"
              />
            )}
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 border border-red-200">
              {error}
            </p>
          )}
        </form>

        {/* Sticky Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting}
            onClick={handleSubmit}
            className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Saving...' : t.submitReport}
          </button>
        </div>
      </div>
    </div>
  )
}
