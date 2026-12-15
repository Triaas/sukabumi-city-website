'use client'

import { useState } from 'react'
import { Eye, FileText, Users, Megaphone, Clock3, FileCheck, Info } from 'lucide-react'
import type { AnalyticsRange, DashboardAnalyticsData } from '@/lib/analytics/ga4'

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
  const [timeFilter, setTimeFilter] = useState<AnalyticsRange>('7d')
  const [activeIdx, setActiveIdx] = useState<number | null>(3)

  const activeData = analytics.chartData[timeFilter]
  const popularNews = analytics.popularNews

  const statValueMap: Record<string, string> = {
    'pengunjung bulan ini': analytics.monthlyVisitors.toLocaleString('id-ID'),
    'Berita diterbitkan': String(statsCounts.beritaPublished),
    'Peninjauan Berita': String(statsCounts.beritaReview),
    'Pengumuman diterbitkan': String(statsCounts.pengumumanPublished),
    'Draf pengumuman': String(statsCounts.pengumumanDraft),
    'Dokumen diterbitkan': String(statsCounts.dokumenPublished),
  }

  const filterLabels: Record<AnalyticsRange, { titleRange: string; totalRange: string }> = {
    '7d': { titleRange: '7 Hari Terakhir', totalRange: 'Total 7 Hari' },
    '30d': { titleRange: '30 Hari Terakhir', totalRange: 'Total 30 Hari' },
    '1y': { titleRange: '1 Tahun Terakhir', totalRange: 'Total 1 Tahun' },
  }

  // Pengaturan dimensi & skala Line Chart
  const svgWidth = 650
  const svgHeight = 236
  const maxVisitorsRaw = Math.max(
    activeData.max,
    ...activeData.points.map((p) => p.visitors),
    1
  )

  const buildNiceYScale = (rawMax: number) => {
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

  const { yMax: maxVisitors, yTicks } = buildNiceYScale(maxVisitorsRaw)
  const padLeft = maxVisitors >= 100000 ? 58 : maxVisitors >= 10000 ? 50 : 44
  const padRight = 24
  const padTop = 20
  const padBottom = 46
  const chartWidth = svgWidth - padLeft - padRight
  const chartHeight = svgHeight - padTop - padBottom
  const baselineY = padTop + chartHeight
  const showPermanentDots = timeFilter === '7d'
  const safeActiveIdx =
    activeIdx !== null && activeIdx < activeData.points.length ? activeIdx : null

  // Kalkulasi titik koordinat X & Y untuk tiap tanggal berdasarkan activeData.points
  const points = activeData.points.map((item, index) => {
    const x =
      activeData.points.length <= 1
        ? padLeft + chartWidth / 2
        : padLeft + (index / (activeData.points.length - 1)) * chartWidth
    const y = padTop + chartHeight - (item.visitors / maxVisitors) * chartHeight
    return { ...item, x, y }
  })

  // Kurva halus (Smooth Cubic Bezier)
  const linePath = points.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`
    const prev = arr[i - 1]
    const dx = pt.x - prev.x
    const cp1x = prev.x + dx * 0.4
    const cp1y = prev.y
    const cp2x = pt.x - dx * 0.4
    const cp2y = pt.y
    return `${acc} C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
  }, '')

  // Area di bawah kurva untuk efek gradien
  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`
      : ''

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
          .filter(stat => {
            if (userRole === 'SUPER_ADMIN') return true
            return (
              stat.id === 'pengunjung bulan ini' ||
              stat.id === 'Berita diterbitkan' ||
              stat.id === 'Peninjauan Berita'
            )
          })
          .map((stat) => {
            const Icon = stat.icon
            const displayValue =
              statValueMap[stat.id] ?? stat.value
            return (
              <div
                key={stat.id}
                id={`card-${stat.id}`}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-4 shadow-xs"
              >
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${stat.iconClass}`}>
                  <Icon size={20} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
                  <p className="text-xl font-bold tracking-tight text-[#172135] tabular-nums">{displayValue}</p>
                </div>
              </div>
            )
          })}
      </div>

      {/* Grafik & Berita Terpopuler */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Grafik Kunjungan (Line Chart) */}
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm lg:col-span-8 flex flex-col justify-between">
          {/* Baris 1: Header Judul + Filter Rentang Waktu */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-[#172135] tracking-tight">
                Statistik Kunjungan
              </h2>
              <p className="text-xs text-[#566276] mt-0.5">
                Tren harian pengunjung portal
              </p>
            </div>

            {/* Segmented Control Filter Rentang Waktu */}
            <div
              role="group"
              aria-label="Filter rentang waktu statistik kunjungan"
              className="bg-slate-100 p-1 rounded-lg inline-flex items-center gap-1 self-start sm:self-auto"
            >
              {(
                [
                  { value: '7d', label: '7 Hari' },
                  { value: '30d', label: '30 Hari' },
                  { value: '1y', label: '1 Tahun' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={timeFilter === opt.value}
                  onClick={() => setTimeFilter(opt.value)}
                  className={`px-3 py-1.5 text-xs rounded-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#159447] ${timeFilter === opt.value
                    ? 'bg-white text-[#159447] shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Baris 2: KPI Strip sejajar kiri atas grafik */}
          <div className="flex flex-wrap items-center gap-6 pt-4 pb-2">
            <div>
              <p className="text-[11px] font-medium text-slate-500">
                {filterLabels[timeFilter].totalRange}
              </p>
              <p className="text-xl font-bold text-[#159447] tabular-nums tracking-tight mt-0.5">
                {activeData.total}
              </p>
            </div>
            <div className="h-8 w-px bg-slate-200" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-medium text-slate-500">
                Rata-rata Harian
              </p>
              <p className="text-xl font-bold text-[#172135] tabular-nums tracking-tight mt-0.5">
                {activeData.avg}
              </p>
            </div>
          </div>

          {/* Area Line Chart SVG */}
          <div className="mt-2 w-full">
            {points.length === 0 ? (
              <div className="flex min-h-[200px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
                <p className="max-w-sm text-xs sm:text-sm text-[#566276] leading-relaxed">
                  Belum ada data kunjungan tercatat dari Google Analytics 4 untuk rentang{' '}
                  {filterLabels[timeFilter].titleRange.toLowerCase()}.
                </p>
              </div>
            ) : (
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-auto overflow-visible select-none"
              style={{ maxHeight: '260px' }}
              role="img"
              aria-label={`Grafik statistik kunjungan ${filterLabels[timeFilter].titleRange}`}
            >
              <defs>
                <linearGradient id="lineChartGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#159447" stopOpacity="0.22" />
                  <stop offset="70%" stopColor="#159447" stopOpacity="0.04" />
                  <stop offset="100%" stopColor="#159447" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Sumbu Y: Garis Grid Horizontal Putus-putus & Angka Kelipatan Bulat */}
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

              {/* Area Shading Hijau di bawah Garis */}
              {areaPath && <path d={areaPath} fill="url(#lineChartGradient)" />}

              {/* Garis Kurva Pengunjung */}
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

              {/* Sumbu X: Label Tanggal & Hari */}
              {points.map((pt) => (
                <g key={pt.date}>
                  {/* Tanggal */}
                  <text
                    x={pt.x}
                    y={baselineY + 18}
                    textAnchor="middle"
                    className="text-[11px] font-semibold fill-slate-700"
                  >
                    {pt.date}
                  </text>
                  {/* Hari */}
                  <text
                    x={pt.x}
                    y={baselineY + 31}
                    textAnchor="middle"
                    className="text-[10px] font-medium fill-slate-500"
                  >
                    {pt.day}
                  </text>
                </g>
              ))}

              {/* Titik Data & Hover Trigger */}
              {points.map((pt, i) => {
                const isActive = safeActiveIdx === i
                const stepWidth = chartWidth / Math.max(points.length - 1, 1)

                return (
                  <g key={`point-${pt.date}`}>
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

                    {/* Titik Lingkaran Data: permanen pada 7 Hari, hanya saat hover/aktif pada 30 Hari & 1 Tahun */}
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

              {/* Tooltip Melayang saat Hover (otomatis clamp kiri/kanan & flip atas/bawah) */}
              {safeActiveIdx !== null && points[safeActiveIdx] && (() => {
                const pt = points[safeActiveIdx]
                const dateLabel = `${pt.day}, ${pt.date}`
                const valueLabel = `${pt.visitors.toLocaleString('id-ID')} Pengunjung`
                const tooltipW = Math.max(
                  128,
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
                    {/* Kotak Background Tooltip */}
                    <rect
                      x={-tooltipW / 2}
                      y={0}
                      width={tooltipW}
                      height={tooltipH}
                      rx="8"
                      fill="#172135"
                      className="drop-shadow-md"
                    />
                    {/* Panah Segitiga Tooltip menunjuk tepat ke titik data */}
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
                    {/* Teks Tanggal & Hari */}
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
                    {/* Teks Jumlah Pengunjung */}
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
                    <p className="truncate text-sm font-semibold text-[#172135]">{news.title}</p>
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