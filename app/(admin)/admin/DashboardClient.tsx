'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Eye,
  FileText,
  Users,
  Megaphone,
  Clock3,
  FileCheck,
  Info,
  Calendar,
  Loader2,
  TrendingUp,
} from 'lucide-react'
import type {
  AnalyticsRange,
  ChartGranularity,
  DashboardAnalyticsData,
  VisitorChartSeries,
} from '@/lib/analytics/ga4'
import { fetchCustomVisitorAnalytics } from '@/lib/analytics/actions'

type TimeFilterMode = AnalyticsRange | 'custom'

const SVG_WIDTH = 650
const SVG_HEIGHT = 236
const PAD_RIGHT = 24
const PAD_TOP = 20
const PAD_BOTTOM = 46
const CHART_HEIGHT = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM
const BASELINE_Y = PAD_TOP + CHART_HEIGHT
const CHART_MORPH_DURATION_MS = 320

function buildNiceYScale(rawMax: number) {
  if (rawMax <= 3000 && rawMax >= 1000) {
    const top = Math.ceil(rawMax / 1000) * 1000
    const step = 1000
    const ticks: number[] = []
    for (let v = top; v >= 0; v -= step) ticks.push(v)
    return { yMax: top, yTicks: ticks }
  }
  const targetIntervals = 4
  const roughStep = rawMax / targetIntervals
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)))
  const residual = roughStep / magnitude
  let niceStep: number
  if (residual <= 1) niceStep = 1 * magnitude
  else if (residual <= 2) niceStep = 2 * magnitude
  else if (residual <= 2.5) niceStep = 2.5 * magnitude
  else if (residual <= 3) niceStep = 3 * magnitude
  else if (residual <= 5) niceStep = 5 * magnitude
  else niceStep = 10 * magnitude

  const top = Math.ceil(rawMax / niceStep) * niceStep
  const ticks: number[] = []
  for (let v = top; v >= 0; v -= niceStep) {
    ticks.push(Math.round(v))
  }
  if (ticks[ticks.length - 1] !== 0) ticks.push(0)
  return { yMax: top, yTicks: ticks }
}

function computeChartGeometry(series: VisitorChartSeries) {
  const maxVisitorsRaw = Math.max(series.max, ...series.points.map((p) => p.visitors), 1)
  const { yMax: maxVisitors, yTicks } = buildNiceYScale(maxVisitorsRaw)
  const padLeft = maxVisitors >= 100000 ? 58 : maxVisitors >= 10000 ? 50 : 44
  const chartWidth = SVG_WIDTH - padLeft - PAD_RIGHT

  const points = series.points.map((item, index) => {
    const x =
      series.points.length <= 1
        ? padLeft + chartWidth / 2
        : padLeft + (index / (series.points.length - 1)) * chartWidth
    const y = PAD_TOP + CHART_HEIGHT - (item.visitors / maxVisitors) * CHART_HEIGHT
    return { ...item, x, y }
  })

  return { maxVisitors, yTicks, padLeft, chartWidth, points }
}

function resampleCoords(
  fromPts: { x: number; y: number }[],
  targetCount: number
): { x: number; y: number }[] {
  if (fromPts.length === targetCount) {
    return fromPts.map((p) => ({ x: p.x, y: p.y }))
  }
  if (fromPts.length === 1) {
    return Array.from({ length: targetCount }, () => ({ x: fromPts[0].x, y: fromPts[0].y }))
  }
  return Array.from({ length: targetCount }, (_, i) => {
    const pos = targetCount <= 1 ? 0 : (i / (targetCount - 1)) * (fromPts.length - 1)
    const lo = Math.floor(pos)
    const hi = Math.min(lo + 1, fromPts.length - 1)
    const frac = pos - lo
    return {
      x: fromPts[lo].x + (fromPts[hi].x - fromPts[lo].x) * frac,
      y: fromPts[lo].y + (fromPts[hi].y - fromPts[lo].y) * frac,
    }
  })
}

/**
 * Monotone Cubic Hermite Spline (Fritsch-Carlson) agar kurva tetap halus
 * dan tidak pernah overshoot di bawah garis nol (BASELINE_Y).
 */
function buildMonotoneLinePath(points: { x: number; y: number }[]): string {
  const n = points.length
  if (n < 2) return ''
  if (n === 2) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`
  }

  const dx: number[] = []
  const dy: number[] = []
  const slopes: number[] = []

  for (let i = 0; i < n - 1; i += 1) {
    const deltaX = Math.max(points[i + 1].x - points[i].x, 0.0001)
    const deltaY = points[i + 1].y - points[i].y
    dx.push(deltaX)
    dy.push(deltaY)
    slopes.push(deltaY / deltaX)
  }

  const tangents: number[] = new Array(n).fill(0)
  tangents[0] = slopes[0]
  tangents[n - 1] = slopes[n - 2]

  for (let i = 1; i < n - 1; i += 1) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0
    } else {
      const common = dx[i - 1] + dx[i]
      tangents[i] =
        (3 * common) /
        ((common + dx[i]) / slopes[i - 1] + (common + dx[i - 1]) / slopes[i])
    }
  }

  for (let i = 0; i < n - 1; i += 1) {
    if (Math.abs(slopes[i]) < 1e-6) {
      tangents[i] = 0
      tangents[i + 1] = 0
    } else {
      const a = tangents[i] / slopes[i]
      const b = tangents[i + 1] / slopes[i]
      const h = Math.hypot(a, b)
      if (h > 3) {
        const t = 3 / h
        tangents[i] = t * a * slopes[i]
        tangents[i + 1] = t * b * slopes[i]
      }
    }
  }

  const clampY = (y: number) => Math.min(BASELINE_Y, Math.max(PAD_TOP, y))
  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`

  for (let i = 0; i < n - 1; i += 1) {
    const p0 = points[i]
    const p1 = points[i + 1]
    const segDx = dx[i]
    const cp1x = p0.x + segDx / 3
    const cp1y = clampY(p0.y + (tangents[i] * segDx) / 3)
    const cp2x = p1.x - segDx / 3
    const cp2y = clampY(p1.y - (tangents[i + 1] * segDx) / 3)
    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`
  }

  return path
}

function computeVisibleXTickIndices(
  count: number,
  granularity: ChartGranularity
): Set<number> {
  const visible = new Set<number>()
  if (count === 0) return visible

  if (count <= 8 || (granularity === 'monthly' && count <= 12)) {
    for (let i = 0; i < count; i += 1) visible.add(i)
    return visible
  }

  const maxLabels = 7
  const step = (count - 1) / (maxLabels - 1)
  for (let k = 0; k < maxLabels; k += 1) {
    visible.add(Math.round(k * step))
  }
  visible.add(0)
  visible.add(count - 1)
  return visible
}

function formatIsoToShortId(iso: string): string {
  const parts = iso.split('-')
  if (parts.length !== 3) return iso
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ]
  const year = parts[0]
  const monthIdx = Number(parts[1]) - 1
  const day = Number(parts[2])
  return `${day} ${months[monthIdx] ?? parts[1]} ${year}`
}

export interface DashboardStatsCounts {
  beritaPublished: number
  beritaReview: number
  pengumumanPublished: number
  pengumumanDraft: number
  dokumenPublished: number
}

const stats = [
  {
    id: 'pengunjung bulan ini',
    label: 'Pengunjung Bulan Ini',
    value: '0',
    icon: Users,
    iconClass: 'bg-blue-50 text-blue-600',
  },
  {
    id: 'Berita diterbitkan',
    label: 'Berita Diterbitkan',
    value: '0',
    icon: Eye,
    iconClass: 'bg-green-50 text-[#159447]',
  },
  {
    id: 'Peninjauan Berita',
    label: 'Peninjauan Berita',
    value: '0',
    icon: FileText,
    iconClass: 'bg-orange-50 text-orange-500',
  },
  {
    id: 'Pengumuman diterbitkan',
    label: 'Pengumuman Diterbitkan',
    value: '0',
    icon: Megaphone,
    iconClass: 'bg-purple-50 text-purple-600',
  },
  {
    id: 'Draf pengumuman',
    label: 'Draf Pengumuman',
    value: '0',
    icon: Clock3,
    iconClass: 'bg-amber-50 text-amber-600',
  },
  {
    id: 'Dokumen diterbitkan',
    label: 'Dokumen Diterbitkan',
    value: '0',
    icon: FileCheck,
    iconClass: 'bg-teal-50 text-teal-600',
  },
]

export default function DashboardClient({
  statsCounts,
  analytics,
  userName,
  userRole,
}: {
  statsCounts: DashboardStatsCounts
  analytics: DashboardAnalyticsData
  userName: string
  userRole: 'SUPER_ADMIN' | 'ADMIN_BERITA'
}) {
  const default7dPoints = analytics.chartData['7d'].points
  const defaultCustomStart = default7dPoints[0]?.isoDate ?? ''
  const defaultCustomEnd = default7dPoints[default7dPoints.length - 1]?.isoDate ?? ''
  const maxSelectableDate = defaultCustomEnd || undefined

  const [timeFilter, setTimeFilter] = useState<TimeFilterMode>('7d')
  const [customStartInput, setCustomStartInput] = useState(defaultCustomStart)
  const [customEndInput, setCustomEndInput] = useState(defaultCustomEnd)
  const [appliedCustomRange, setAppliedCustomRange] = useState<{
    start: string
    end: string
  }>({ start: defaultCustomStart, end: defaultCustomEnd })
  const [customSeries, setCustomSeries] = useState<VisitorChartSeries>(
    analytics.chartData['7d']
  )
  const [customLoading, setCustomLoading] = useState(false)
  const [customError, setCustomError] = useState<string | null>(null)

  const activeData =
    timeFilter === 'custom' ? customSeries : analytics.chartData[timeFilter]
  const popularNews = analytics.popularNews

  const [activeIdx, setActiveIdx] = useState<number | null>(
    () => activeData.peak?.index ?? (activeData.points.length > 0 ? activeData.points.length - 1 : null)
  )

  useEffect(() => {
    setActiveIdx(
      activeData.peak?.index ?? (activeData.points.length > 0 ? activeData.points.length - 1 : null)
    )
  }, [activeData])

  async function handleApplyCustomRange(e: React.FormEvent) {
    e.preventDefault()
    setCustomError(null)

    if (!customStartInput || !customEndInput) {
      setCustomError('Pilih tanggal mulai dan tanggal akhir terlebih dahulu.')
      return
    }
    if (customStartInput > customEndInput) {
      setCustomError('Tanggal mulai tidak boleh lebih besar dari tanggal akhir.')
      return
    }

    setCustomLoading(true)
    try {
      const result = await fetchCustomVisitorAnalytics(customStartInput, customEndInput)
      if (!result.ok || !result.series) {
        setCustomError(result.error || 'Gagal memuat data untuk rentang tanggal tersebut.')
        return
      }
      setCustomSeries(result.series)
      setAppliedCustomRange({ start: result.startDate, end: result.endDate })
    } catch {
      setCustomError('Terjadi kendala saat mengambil data statistik kunjungan.')
    } finally {
      setCustomLoading(false)
    }
  }

  const statValueMap: Record<string, string> = {
    'pengunjung bulan ini': analytics.monthlyVisitors.toLocaleString('id-ID'),
    'Berita diterbitkan': String(statsCounts.beritaPublished),
    'Peninjauan Berita': String(statsCounts.beritaReview),
    'Pengumuman diterbitkan': String(statsCounts.pengumumanPublished),
    'Draf pengumuman': String(statsCounts.pengumumanDraft),
    'Dokumen diterbitkan': String(statsCounts.dokumenPublished),
  }

  const isSingleDay = activeData.points.length === 1 && activeData.granularity === 'daily'

  const headerMeta = useMemo(() => {
    if (timeFilter === '7d') {
      return {
        titleRange: '7 Hari Terakhir',
        totalRange: 'Total 7 Hari',
        subtitle: 'Tren harian pengunjung portal (7 hari terakhir)',
      }
    }
    if (timeFilter === '30d') {
      return {
        titleRange: '30 Hari Terakhir',
        totalRange: 'Total 30 Hari',
        subtitle: 'Tren harian pengunjung portal (30 hari penuh)',
      }
    }
    if (timeFilter === '1y') {
      return {
        titleRange: '1 Tahun Terakhir',
        totalRange: 'Total 1 Tahun',
        subtitle: 'Tren bulanan pengunjung portal (12 bulan terakhir)',
      }
    }

    const startFmt = formatIsoToShortId(appliedCustomRange.start)
    const endFmt = formatIsoToShortId(appliedCustomRange.end)
    if (appliedCustomRange.start === appliedCustomRange.end) {
      return {
        titleRange: startFmt,
        totalRange: 'Total Kunjungan',
        subtitle: `Statistik pengunjung pada ${startFmt}`,
      }
    }
    const granLabel = activeData.granularity === 'monthly' ? 'bulanan' : 'harian'
    return {
      titleRange: `${startFmt} – ${endFmt}`,
      totalRange: 'Total Periode',
      subtitle: `Tren ${granLabel} pengunjung (${startFmt} – ${endFmt})`,
    }
  }, [timeFilter, appliedCustomRange, activeData.granularity])

  // Pengaturan dimensi & skala Line Chart + interpolasi halus saat rentang waktu berubah
  const svgWidth = SVG_WIDTH
  const svgHeight = SVG_HEIGHT
  const padTop = PAD_TOP
  const chartHeight = CHART_HEIGHT
  const baselineY = BASELINE_Y

  const targetGeo = useMemo(() => computeChartGeometry(activeData), [activeData])
  const { maxVisitors, yTicks, padLeft, chartWidth } = targetGeo

  const [animatedCoords, setAnimatedCoords] = useState<{ x: number; y: number }[]>(() =>
    targetGeo.points.map((p) => ({ x: p.x, y: p.y }))
  )
  const currentCoordsRef = useRef<{ x: number; y: number }[]>(animatedCoords)
  const isFirstRenderRef = useRef(true)

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false
      currentCoordsRef.current = targetGeo.points.map((p) => ({ x: p.x, y: p.y }))
      return
    }

    const toCoords = targetGeo.points.map((p) => ({ x: p.x, y: p.y }))
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (
      toCoords.length === 0 ||
      currentCoordsRef.current.length === 0 ||
      prefersReducedMotion
    ) {
      currentCoordsRef.current = toCoords
      setAnimatedCoords(toCoords)
      return
    }

    const fromSampled = resampleCoords(currentCoordsRef.current, toCoords.length)
    const startTime = performance.now()
    let rafId = 0

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / CHART_MORPH_DURATION_MS)
      const eased = 1 - Math.pow(1 - t, 3)
      const next = toCoords.map((toPt, i) => ({
        x: fromSampled[i].x + (toPt.x - fromSampled[i].x) * eased,
        y: fromSampled[i].y + (toPt.y - fromSampled[i].y) * eased,
      }))
      currentCoordsRef.current = next
      setAnimatedCoords(next)
      if (t < 1) {
        rafId = requestAnimationFrame(step)
      }
    }

    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [targetGeo])

  const showPermanentDots = activeData.points.length <= 12
  const safeActiveIdx =
    activeIdx !== null && activeIdx < activeData.points.length ? activeIdx : null

  const points = targetGeo.points.map((pt, index) => {
    const coord = animatedCoords[index]
    return coord ? { ...pt, x: coord.x, y: coord.y } : pt
  })

  const visibleXTickIndices = useMemo(
    () => computeVisibleXTickIndices(points.length, activeData.granularity),
    [points.length, activeData.granularity]
  )

  const linePath = useMemo(() => buildMonotoneLinePath(points), [points])

  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY} L ${points[0].x.toFixed(1)} ${baselineY} Z`
      : ''

  const chartAnimKey =
    timeFilter === 'custom'
      ? `custom-${appliedCustomRange.start}-${appliedCustomRange.end}`
      : timeFilter

  const filterOptions: { value: TimeFilterMode; label: string }[] = [
    { value: '7d', label: '7 Hari' },
    { value: '30d', label: '30 Hari' },
    { value: '1y', label: '1 Tahun' },
    { value: 'custom', label: 'Kustom' },
  ]
  const activeFilterIdx = filterOptions.findIndex((o) => o.value === timeFilter)

  return (
    <div className="space-y-6 rounded-2xl bg-[#f8fafc]">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172135] tracking-tight">
          Selamat Datang, {userName}
        </h1>
        <p className="mt-1 text-sm text-[#566276] leading-relaxed">
          Ringkasan performa portal dan tugas editorial Anda hari ini.
        </p>
      </div>

      {!analytics.isConfigured && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-950 leading-relaxed"
        >
          <Info size={18} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            <strong className="font-semibold">Data Simulasi (GA4 Belum Terhubung):</strong>{' '}
            Angka pengunjung, grafik kunjungan, dan daftar berita terpopuler saat ini menampilkan
            data contoh. Lengkapi kredensial Google Analytics 4 pada konfigurasi server untuk
            menampilkan statistik riil.
          </p>
        </div>
      )}

      {/* Top Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats
          .filter((stat) => {
            if (userRole === 'SUPER_ADMIN') return true
            return (
              stat.id === 'pengunjung bulan ini' ||
              stat.id === 'Berita diterbitkan' ||
              stat.id === 'Peninjauan Berita'
            )
          })
          .map((stat) => {
            const Icon = stat.icon
            const displayValue = statValueMap[stat.id] ?? stat.value
            return (
              <div
                key={stat.id}
                id={`card-${stat.id}`}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-4 shadow-xs"
              >
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${stat.iconClass}`}
                >
                  <Icon size={20} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
                  <p className="text-xl font-bold tracking-tight text-[#172135] tabular-nums">
                    {displayValue}
                  </p>
                </div>
              </div>
            )
          })}
      </div>

      {/* Grafik & Berita Terpopuler */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Grafik Kunjungan (Line Chart) */}
        <div className="rounded-2xl border border-slate-200 bg-white px-5 sm:px-6 py-5 shadow-sm lg:col-span-8 flex flex-col justify-between">
          {/* Baris 1: Header Judul + Filter Rentang Waktu */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#172135] tracking-tight">
                Statistik Kunjungan
              </h2>
            </div>

            {/* Segmented Control Filter Rentang Waktu (4 opsi) */}
            <div
              role="group"
              aria-label="Filter rentang waktu statistik kunjungan"
              className="relative bg-slate-100 p-1 rounded-lg inline-grid grid-cols-4 items-center self-start sm:self-auto shrink-0"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/4)] rounded-md bg-white shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none"
                style={{
                  transform: `translateX(${activeFilterIdx * 100}%)`,
                }}
              />
              {filterOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={timeFilter === opt.value}
                  onClick={() => {
                    setTimeFilter(opt.value)
                    setCustomError(null)
                  }}
                  className={`relative z-10 inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs rounded-md transition-colors duration-200 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] ${
                    timeFilter === opt.value
                      ? 'text-[#159447] font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.value === 'custom' && (
                    <Calendar size={12} aria-hidden="true" className="shrink-0" />
                  )}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Panel Pilih Rentang Tanggal Kustom */}
          {timeFilter === 'custom' && (
            <form
              onSubmit={handleApplyCustomRange}
              className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 space-y-2"
            >
              <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
                <div className="flex-1 min-w-0">
                  <label
                    htmlFor="visitor-start-date"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Dari Tanggal
                  </label>
                  <input
                    id="visitor-start-date"
                    type="date"
                    value={customStartInput}
                    max={maxSelectableDate}
                    onChange={(e) => {
                      setCustomStartInput(e.target.value)
                      setCustomError(null)
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#172135] focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20"
                    required
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <label
                    htmlFor="visitor-end-date"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Sampai Tanggal
                  </label>
                  <input
                    id="visitor-end-date"
                    type="date"
                    value={customEndInput}
                    max={maxSelectableDate}
                    onChange={(e) => {
                      setCustomEndInput(e.target.value)
                      setCustomError(null)
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#172135] focus:border-[#159447] focus:outline-none focus:ring-2 focus:ring-[#159447]/20"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={customLoading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#159447] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#117a3a] disabled:opacity-60 cursor-pointer h-[32px] shrink-0"
                >
                  {customLoading && (
                    <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                  )}
                  <span>Terapkan</span>
                </button>
              </div>
              {customError ? (
                <p role="alert" className="text-[11px] font-medium text-red-600">
                  {customError}
                </p>
              ) : (
                <p className="text-[11px] text-slate-500">
                  Pilih tanggal yang sama pada keduanya untuk melihat 1 hari spesifik. Rentang &gt; 90 hari diringkas per bulan.
                </p>
              )}
            </form>
          )}

          {/* Baris 2: KPI Strip sejajar kiri atas grafik */}
          <div
            key={`kpi-${chartAnimKey}`}
            className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-4 pb-2 animate-chart-fade-in"
          >
            <div>
              <p className="text-[11px] font-medium text-slate-500">
                {headerMeta.totalRange}
              </p>
              <p className="text-xl font-bold text-[#159447] tabular-nums tracking-tight mt-0.5">
                {activeData.total}
              </p>
            </div>

            <div className="hidden sm:block h-8 w-px bg-slate-200" aria-hidden="true" />

            {isSingleDay ? (
              <div>
                <p className="text-[11px] font-medium text-slate-500">
                  Tanggal Terpilih
                </p>
                <p className="text-base sm:text-lg font-bold text-[#172135] tracking-tight mt-0.5">
                  {activeData.points[0].day}, {activeData.points[0].date}
                </p>
              </div>
            ) : (
              <>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    Rata-rata Harian
                  </p>
                  <p className="text-xl font-bold text-[#172135] tabular-nums tracking-tight mt-0.5">
                    {activeData.avg}
                  </p>
                </div>

                {activeData.peak && (
                  <>
                    <div className="hidden sm:block h-8 w-px bg-slate-200" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => setActiveIdx(activeData.peak!.index)}
                      title="Klik untuk menyorot titik puncak di grafik"
                      className="group text-left rounded-lg px-2 py-1 -mx-2 -my-1 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] cursor-pointer"
                    >
                      <p className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 group-hover:text-[#159447] transition-colors">
                        <TrendingUp size={12} aria-hidden="true" />
                        <span>Puncak Kunjungan</span>
                      </p>
                      <p className="text-xl font-bold text-[#172135] tabular-nums tracking-tight mt-0.5 flex items-baseline gap-1.5">
                        <span>{activeData.peak.visitors.toLocaleString('id-ID')}</span>
                        <span className="text-xs font-medium text-slate-500">
                          · {activeData.peak.date}
                          {activeData.granularity === 'monthly' ? ` ${activeData.peak.day}` : ''}
                        </span>
                      </p>
                    </button>
                  </>
                )}
              </>
            )}
          </div>

          {/* Area Line Chart SVG */}
          <div className="mt-2 w-full relative">
            {customLoading && timeFilter === 'custom' && (
              <div
                aria-hidden="true"
                className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-white/70 backdrop-blur-[1px]"
              >
                <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-xs">
                  <Loader2 size={14} className="animate-spin text-[#159447]" />
                  <span>Memuat statistik...</span>
                </div>
              </div>
            )}

            {points.length === 0 ? (
              <div className="flex min-h-[200px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
                <p className="max-w-sm text-xs sm:text-sm text-[#566276] leading-relaxed">
                  Belum ada data kunjungan tercatat untuk rentang{' '}
                  {headerMeta.titleRange.toLowerCase()}.
                </p>
              </div>
            ) : (
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-auto overflow-visible select-none"
                style={{ maxHeight: '260px' }}
                role="img"
                aria-label={`Grafik statistik kunjungan ${headerMeta.titleRange}`}
              >
                <defs>
                  <linearGradient id="lineChartGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#159447" stopOpacity="0.22" />
                    <stop offset="70%" stopColor="#159447" stopOpacity="0.04" />
                    <stop offset="100%" stopColor="#159447" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Sumbu Y: Garis Grid Horizontal Putus-putus & Angka Kelipatan Bulat */}
                <g key={`yaxis-${chartAnimKey}`} className="animate-chart-fade-in">
                  {yTicks.map((tick) => {
                    const y = padTop + chartHeight - (tick / maxVisitors) * chartHeight
                    return (
                      <g key={tick}>
                        <line
                          x1={padLeft}
                          y1={y}
                          x2={padLeft + chartWidth}
                          y2={y}
                          stroke={tick === 0 ? '#cbd5e1' : '#e2e8f0'}
                          strokeDasharray={tick === 0 ? 'none' : '4 4'}
                          strokeWidth={tick === 0 ? '1.25' : '1'}
                        />
                        <text
                          x={0}
                          y={y + 3.5}
                          textAnchor="start"
                          className="text-[11px] font-medium fill-slate-500 tabular-nums"
                        >
                          {tick.toLocaleString('id-ID')}
                        </text>
                      </g>
                    )
                  })}
                </g>

                {/* Area Shading Hijau di bawah Garis */}
                {areaPath && <path d={areaPath} fill="url(#lineChartGradient)" />}

                {/* Garis Kurva Pengunjung (Monotone Cubic) */}
                {points.length >= 2 && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#159447"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Sumbu X: Label Tanggal/Bulan dengan thinning otomatis */}
                <g key={`xaxis-${chartAnimKey}`} className="animate-chart-fade-in">
                  {points.map((pt, i) => {
                    if (!visibleXTickIndices.has(i)) return null

                    const showSubLabel =
                      activeData.granularity === 'monthly'
                        ? i === 0 || points[i - 1]?.day !== pt.day
                        : points.length <= 8

                    return (
                      <g key={pt.isoDate || `${pt.date}-${i}`}>
                        <text
                          x={pt.x}
                          y={baselineY + 18}
                          textAnchor="middle"
                          className="text-[11px] font-semibold fill-slate-700"
                        >
                          {pt.date}
                        </text>
                        {showSubLabel && (
                          <text
                            x={pt.x}
                            y={baselineY + 31}
                            textAnchor="middle"
                            className="text-[10px] font-medium fill-slate-500"
                          >
                            {pt.day}
                          </text>
                        )}
                      </g>
                    )
                  })}
                </g>

                {/* Titik Data & Hover/Click Trigger untuk SEMUA titik */}
                {points.map((pt, i) => {
                  const isActive = safeActiveIdx === i
                  const stepWidth =
                    points.length <= 1
                      ? chartWidth
                      : chartWidth / Math.max(points.length - 1, 1)

                  return (
                    <g key={`point-${pt.isoDate || pt.date}-${i}`}>
                      {/* Area Klik/Hover Luas */}
                      <rect
                        x={pt.x - stepWidth / 2}
                        y={padTop - 10}
                        width={stepWidth}
                        height={chartHeight + 20}
                        fill="transparent"
                        className="cursor-pointer focus:outline-none"
                        tabIndex={0}
                        role="button"
                        aria-label={`${pt.day}, ${pt.date}: ${pt.visitors.toLocaleString('id-ID')} Pengunjung`}
                        onMouseEnter={() => setActiveIdx(i)}
                        onFocus={() => setActiveIdx(i)}
                        onClick={() => setActiveIdx(i)}
                      />

                      {/* Garis Indikator Vertikal saat Aktif */}
                      {isActive && (
                        <line
                          x1={pt.x}
                          y1={padTop}
                          x2={pt.x}
                          y2={baselineY}
                          stroke="#159447"
                          strokeWidth="1.25"
                          strokeDasharray="3 3"
                          opacity="0.55"
                        />
                      )}

                      {/* Lingkaran Luar Titik Aktif */}
                      {isActive && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="8"
                          fill="#159447"
                          fillOpacity="0.18"
                          className="pointer-events-none"
                        />
                      )}

                      {/* Titik Lingkaran Data */}
                      {(showPermanentDots || isActive) && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isActive ? '4.75' : '3.25'}
                          fill={isActive ? '#159447' : '#ffffff'}
                          stroke="#159447"
                          strokeWidth={isActive ? '2.25' : '1.75'}
                          className="transition-all duration-150 pointer-events-none"
                        />
                      )}
                    </g>
                  )
                })}

                {/* Tooltip Melayang saat Hover/Aktif (otomatis clamp kiri/kanan & flip atas/bawah) */}
                {safeActiveIdx !== null && points[safeActiveIdx] && (() => {
                  const pt = points[safeActiveIdx]
                  const dateLabel =
                    activeData.granularity === 'monthly'
                      ? `${pt.date} ${pt.day}`
                      : `${pt.day}, ${pt.date}${timeFilter === 'custom' && pt.isoDate.length >= 4 ? ` ${pt.isoDate.slice(0, 4)}` : ''}`
                  const valueLabel = `${pt.visitors.toLocaleString('id-ID')} Pengunjung`
                  const tooltipW = Math.max(
                    132,
                    Math.max(dateLabel.length * 6.2, valueLabel.length * 7.2) + 24
                  )
                  const tooltipH = 46
                  const minCenterX = padLeft + tooltipW / 2
                  const maxCenterX = padLeft + chartWidth - tooltipW / 2
                  const clampedX = Math.min(Math.max(pt.x, minCenterX), maxCenterX)
                  const arrowOffset = Math.max(
                    -tooltipW / 2 + 12,
                    Math.min(tooltipW / 2 - 12, pt.x - clampedX)
                  )
                  const showBelow = pt.y - tooltipH - 14 < 0
                  const tooltipY = showBelow ? pt.y + 14 : pt.y - tooltipH - 12

                  return (
                    <g
                      transform={`translate(${clampedX}, ${tooltipY})`}
                      className="pointer-events-none transition-all duration-150"
                    >
                      <rect
                        x={-tooltipW / 2}
                        y={0}
                        width={tooltipW}
                        height={tooltipH}
                        rx="8"
                        fill="#172135"
                        className="drop-shadow-md"
                      />
                      {showBelow ? (
                        <polygon
                          points={`${arrowOffset - 5},0 ${arrowOffset + 5},0 ${arrowOffset},-5`}
                          fill="#172135"
                        />
                      ) : (
                        <polygon
                          points={`${arrowOffset - 5},${tooltipH} ${arrowOffset + 5},${tooltipH} ${arrowOffset},${tooltipH + 5}`}
                          fill="#172135"
                        />
                      )}
                      <text
                        x="0"
                        y="18"
                        textAnchor="middle"
                        fill="#cbd5e1"
                        fontSize="10"
                        fontWeight="500"
                      >
                        {dateLabel}
                      </text>
                      <text
                        x="0"
                        y="34"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="12"
                        fontWeight="700"
                      >
                        {valueLabel}
                      </text>
                    </g>
                  )
                })()}
              </svg>
            )}
          </div>
        </div>

        {/* Berita Terpopuler */}
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm lg:col-span-4 flex flex-col">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-[#172135] tracking-tight">
              Berita Terpopuler Bulan Ini
            </h2>
            <p className="text-xs text-[#566276] mt-0.5">
              5 artikel dengan tayangan tertinggi
            </p>
          </div>
          {popularNews.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-8 text-center">
              <p className="text-xs sm:text-sm text-[#566276] leading-relaxed">
                Belum ada data penayangan artikel berita dari Google Analytics 4 dalam 30 hari terakhir.
              </p>
            </div>
          ) : (
            <ol className="mt-1 flex-1 flex flex-col divide-y divide-slate-100">
              {popularNews.map((news, idx) => {
                const rankBadgeClass =
                  idx === 0
                    ? 'bg-[#159447] text-white'
                    : idx <= 2
                      ? 'bg-[#f0fdf4] text-[#159447]'
                      : 'bg-slate-100 text-slate-500'

                return (
                  <li
                    key={news.title}
                    className="flex-1 flex items-center gap-3 py-2.5 last:pb-0"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${rankBadgeClass}`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#172135]">
                        {news.title}
                      </p>
                      <p className="text-xs text-[#566276] tabular-nums">{news.views}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  )
}
