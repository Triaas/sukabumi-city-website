import { BetaAnalyticsDataClient } from '@google-analytics/data';

export type AnalyticsRange = '7d' | '30d' | '1y';
export type ChartGranularity = 'daily' | 'monthly';

export interface VisitorChartPoint {
  date: string;
  day: string;
  visitors: number;
  isoDate: string;
}

export interface VisitorChartPeak {
  date: string;
  day: string;
  visitors: number;
  index: number;
}

export interface VisitorChartSeries {
  total: string;
  avg: string;
  max: number;
  granularity: ChartGranularity;
  peak: VisitorChartPeak | null;
  points: VisitorChartPoint[];
}

export interface PopularNewsItem {
  title: string;
  path?: string;
  views: string;
  rawViews: number;
}

export interface DashboardAnalyticsData {
  isConfigured: boolean;
  monthlyVisitors: number;
  chartData: Record<AnalyticsRange, VisitorChartSeries>;
  popularNews: PopularNewsItem[];
}

export interface CustomVisitorAnalyticsResult {
  ok: boolean;
  error?: string;
  isConfigured: boolean;
  startDate: string;
  endDate: string;
  series?: VisitorChartSeries;
}

interface Ga4Config {
  propertyId: string;
  clientEmail: string;
  privateKey: string;
}

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

const DAY_NAME_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

const MAX_CUSTOM_RANGE_DAYS = 730;
const DAILY_GRANULARITY_MAX_DAYS = 90;

function getGa4Config(): Ga4Config | null {
  const propertyId = process.env.GA_PROPERTY_ID?.trim();
  const clientEmail = process.env.GA_CLIENT_EMAIL?.trim();
  const rawPrivateKey = process.env.GA_PRIVATE_KEY?.trim();

  if (!propertyId || !clientEmail || !rawPrivateKey) {
    return null;
  }

  // Abaikan nilai placeholder bawaan dari .env.example
  if (
    propertyId === '123456789' ||
    clientEmail.includes('your-gcp-project') ||
    rawPrivateKey.includes('...')
  ) {
    return null;
  }

  const privateKey = rawPrivateKey.replace(/\\n/g, '\n');

  return {
    propertyId,
    clientEmail,
    privateKey,
  };
}

function getTodayIsoJakarta(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseIsoDate(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

function formatIsoDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addUtcDays(date: Date, days: number): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days)
  );
}

function diffDaysInclusive(start: Date, end: Date): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.floor((end.getTime() - start.getTime()) / msPerDay) + 1;
}

function parseGaDateToIso(yyyymmdd: string): string | null {
  if (!/^\d{8}$/.test(yyyymmdd)) return null;
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function simulateDailyVisitors(isoDate: string): number {
  const parsed = parseIsoDate(isoDate);
  const h1 = hashSeed(`sukabumi-daily-${isoDate}`);
  const h2 = hashSeed(`sukabumi-wave-${isoDate}`);
  const dayOfWeek = parsed ? parsed.getUTCDay() : 1;
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  // Pola realistis portal pemda: hari kerja lebih tinggi daripada akhir pekan
  const base = isWeekend ? 1150 : 1780;
  const spread = isWeekend ? 620 : 1020;
  const jitter = (h1 % 1000) / 1000;
  const spike = h2 % 17 === 0 ? 480 : 0;

  return Math.round((base + jitter * spread + spike) / 10) * 10;
}

function simulateMonthlyVisitors(year: number, monthIndex: number): number {
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  let sum = 0;
  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    sum += simulateDailyVisitors(iso);
  }
  return sum;
}

function formatNiceMax(maxValue: number): number {
  if (maxValue <= 0) return 100;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxValue)));
  const normalized = maxValue / magnitude;
  if (normalized <= 1.2) return Math.ceil(1.2 * magnitude);
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

function fillDailyRange(
  start: Date,
  end: Date,
  countByIso: Map<string, number>
): VisitorChartPoint[] {
  const points: VisitorChartPoint[] = [];
  const totalDays = diffDaysInclusive(start, end);

  for (let i = 0; i < totalDays; i += 1) {
    const current = addUtcDays(start, i);
    const iso = formatIsoDate(current);
    points.push({
      date: `${current.getUTCDate()} ${MONTH_SHORT_ID[current.getUTCMonth()]}`,
      day: DAY_NAME_ID[current.getUTCDay()],
      visitors: countByIso.get(iso) ?? 0,
      isoDate: iso,
    });
  }

  return points;
}

function fillMonthlyRange(
  start: Date,
  end: Date,
  countByYm: Map<string, number>
): VisitorChartPoint[] {
  const points: VisitorChartPoint[] = [];
  let year = start.getUTCFullYear();
  let month = start.getUTCMonth();
  const endYear = end.getUTCFullYear();
  const endMonth = end.getUTCMonth();

  while (year < endYear || (year === endYear && month <= endMonth)) {
    const ym = `${year}-${String(month + 1).padStart(2, '0')}`;
    points.push({
      date: MONTH_SHORT_ID[month],
      day: String(year),
      visitors: countByYm.get(ym) ?? 0,
      isoDate: ym,
    });

    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }

  return points;
}

function buildSimulatedSeries(
  start: Date,
  end: Date,
  granularity: ChartGranularity
): VisitorChartSeries {
  const totalDays = diffDaysInclusive(start, end);

  if (granularity === 'daily') {
    const map = new Map<string, number>();
    for (let i = 0; i < totalDays; i += 1) {
      const iso = formatIsoDate(addUtcDays(start, i));
      map.set(iso, simulateDailyVisitors(iso));
    }
    return buildSeries(fillDailyRange(start, end, map), totalDays, 'daily');
  }

  const map = new Map<string, number>();
  let year = start.getUTCFullYear();
  let month = start.getUTCMonth();
  const endYear = end.getUTCFullYear();
  const endMonth = end.getUTCMonth();

  while (year < endYear || (year === endYear && month <= endMonth)) {
    const ym = `${year}-${String(month + 1).padStart(2, '0')}`;
    map.set(ym, simulateMonthlyVisitors(year, month));
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }

  return buildSeries(fillMonthlyRange(start, end, map), totalDays, 'monthly');
}

function buildSeries(
  points: VisitorChartPoint[],
  divisorDays: number,
  granularity: ChartGranularity
): VisitorChartSeries {
  if (points.length === 0) {
    return {
      total: '0',
      avg: '0 / hari',
      max: 100,
      granularity,
      peak: null,
      points: [],
    };
  }

  let totalNum = 0;
  let peakIdx = 0;
  let maxPoint = -1;

  points.forEach((pt, idx) => {
    totalNum += pt.visitors;
    if (pt.visitors > maxPoint) {
      maxPoint = pt.visitors;
      peakIdx = idx;
    }
  });

  const avgNum = Math.round(totalNum / Math.max(1, divisorDays));
  const peakPoint = points[peakIdx];

  return {
    total: totalNum.toLocaleString('id-ID'),
    avg: `${avgNum.toLocaleString('id-ID')} / hari`,
    max: formatNiceMax(Math.max(maxPoint, 0)),
    granularity,
    peak: peakPoint
      ? {
          date: peakPoint.date,
          day: peakPoint.day,
          visitors: peakPoint.visitors,
          index: peakIdx,
        }
      : null,
    points,
  };
}

export function getFallbackDashboardAnalytics(): DashboardAnalyticsData {
  const today = parseIsoDate(getTodayIsoJakarta()) ?? new Date();
  const start7d = addUtcDays(today, -6);
  const start30d = addUtcDays(today, -29);
  const start1y = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11, 1));

  const series7d = buildSimulatedSeries(start7d, today, 'daily');
  const series30d = buildSimulatedSeries(start30d, today, 'daily');
  const series1y = buildSimulatedSeries(start1y, today, 'monthly');

  const raw30dTotal = series30d.points.reduce((sum, pt) => sum + pt.visitors, 0);
  const monthlyVisitors = Math.round(raw30dTotal * 0.65);

  return {
    isConfigured: false,
    monthlyVisitors,
    chartData: {
      '7d': series7d,
      '30d': series30d,
      '1y': series1y,
    },
    popularNews: [
      {
        title: 'Pemkot Sukabumi Luncurkan Layanan Perizinan Digital Terpadu',
        views: '1.200x dilihat',
        rawViews: 1200,
      },
      {
        title: 'Wali Kota Sukabumi Resmikan Revitalisasi Alun-Alun Kota',
        views: '980x dilihat',
        rawViews: 980,
      },
      {
        title: 'Dishub Benahi Tata Kelola Parkir Untuk Mendukung Peningkatan PAD',
        views: '845x dilihat',
        rawViews: 845,
      },
      {
        title:
          'Peringatan Harhubnas Merupakan Momentum Untuk Memperkuat Peran Transportasi',
        views: '710x dilihat',
        rawViews: 710,
      },
      {
        title:
          'Pendaftaran Seleksi Calon Dewas dan Direksi BPR Kota Sukabumi Dibuka',
        views: '655x dilihat',
        rawViews: 655,
      },
    ],
  };
}

function cleanNewsTitle(pageTitle: string, pagePath: string): string {
  const cleaned = pageTitle
    .replace(/\s*\|\s*Pemerintah Kota Sukabumi.*$/i, '')
    .trim();
  if (cleaned) return cleaned;

  const slug = pagePath.replace(/^\/berita\//, '').replace(/\/$/, '');
  return slug
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export async function getDashboardAnalytics(): Promise<DashboardAnalyticsData> {
  const fallback = getFallbackDashboardAnalytics();
  const config = getGa4Config();

  if (!config) {
    return fallback;
  }

  try {
    const client = new BetaAnalyticsDataClient({
      credentials: {
        client_email: config.clientEmail,
        private_key: config.privateKey,
      },
    });

    const property = `properties/${config.propertyId}`;
    const today = parseIsoDate(getTodayIsoJakarta()) ?? new Date();
    const start7d = addUtcDays(today, -6);
    const start30d = addUtcDays(today, -29);
    const start1y = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11, 1));
    const start1yIso = formatIsoDate(start1y);
    const todayIso = formatIsoDate(today);

    const [
      [monthlyRes],
      [trend7dRes],
      [trend30dRes],
      [trend1yRes],
      [popularNewsRes],
    ] = await Promise.all([
      client.runReport({
        property,
        dateRanges: [{ startDate: '30daysAgo', endDate: 'today' }],
        metrics: [{ name: 'activeUsers' }],
      }),
      client.runReport({
        property,
        dateRanges: [{ startDate: formatIsoDate(start7d), endDate: todayIso }],
        dimensions: [{ name: 'date' }],
        metrics: [{ name: 'activeUsers' }],
        orderBys: [{ dimension: { dimensionName: 'date' } }],
      }),
      client.runReport({
        property,
        dateRanges: [{ startDate: formatIsoDate(start30d), endDate: todayIso }],
        dimensions: [{ name: 'date' }],
        metrics: [{ name: 'activeUsers' }],
        orderBys: [{ dimension: { dimensionName: 'date' } }],
      }),
      client.runReport({
        property,
        dateRanges: [{ startDate: start1yIso, endDate: todayIso }],
        dimensions: [{ name: 'yearMonth' }],
        metrics: [{ name: 'activeUsers' }],
        orderBys: [{ dimension: { dimensionName: 'yearMonth' } }],
      }),
      client.runReport({
        property,
        dateRanges: [{ startDate: '30daysAgo', endDate: 'today' }],
        dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }],
        metrics: [{ name: 'screenPageViews' }],
        dimensionFilter: {
          filter: {
            fieldName: 'pagePath',
            stringFilter: {
              matchType: 'BEGINS_WITH',
              value: '/berita/',
            },
          },
        },
        orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
        limit: 5,
      }),
    ]);

    const monthlyVisitors = Number(
      monthlyRes.rows?.[0]?.metricValues?.[0]?.value ?? 0
    );

    const map7d = new Map<string, number>();
    for (const row of trend7dRes.rows ?? []) {
      const iso = parseGaDateToIso(row.dimensionValues?.[0]?.value ?? '');
      if (iso) map7d.set(iso, Number(row.metricValues?.[0]?.value ?? 0));
    }

    const map30d = new Map<string, number>();
    for (const row of trend30dRes.rows ?? []) {
      const iso = parseGaDateToIso(row.dimensionValues?.[0]?.value ?? '');
      if (iso) map30d.set(iso, Number(row.metricValues?.[0]?.value ?? 0));
    }

    const map1y = new Map<string, number>();
    for (const row of trend1yRes.rows ?? []) {
      const ym = row.dimensionValues?.[0]?.value ?? '';
      if (/^\d{6}$/.test(ym)) {
        map1y.set(
          `${ym.slice(0, 4)}-${ym.slice(4, 6)}`,
          Number(row.metricValues?.[0]?.value ?? 0)
        );
      }
    }

    const points7d = fillDailyRange(start7d, today, map7d);
    const points30d = fillDailyRange(start30d, today, map30d);
    const points1y = fillMonthlyRange(start1y, today, map1y);
    const days1y = diffDaysInclusive(start1y, today);

    const popularNews: PopularNewsItem[] = (popularNewsRes.rows ?? [])
      .map((row) => {
        const pagePath = row.dimensionValues?.[0]?.value ?? '';
        const pageTitle = row.dimensionValues?.[1]?.value ?? '';
        const rawViews = Number(row.metricValues?.[0]?.value ?? 0);
        return {
          title: cleanNewsTitle(pageTitle, pagePath),
          path: pagePath,
          views: `${rawViews.toLocaleString('id-ID')}x dilihat`,
          rawViews,
        };
      })
      .filter((item) => Boolean(item.title));

    return {
      isConfigured: true,
      monthlyVisitors,
      chartData: {
        '7d': buildSeries(points7d, 7, 'daily'),
        '30d': buildSeries(points30d, 30, 'daily'),
        '1y': buildSeries(points1y, days1y, 'monthly'),
      },
      popularNews,
    };
  } catch (error) {
    console.error('[GA4] Gagal mengambil data analitik, menggunakan fallback:', error);
    return fallback;
  }
}

export async function getCustomVisitorAnalytics(
  startDate: string,
  endDate: string
): Promise<CustomVisitorAnalyticsResult> {
  const trimmedStart = startDate.trim();
  const trimmedEnd = endDate.trim();
  const start = parseIsoDate(trimmedStart);
  const end = parseIsoDate(trimmedEnd);

  if (!start || !end) {
    return {
      ok: false,
      error: 'Format tanggal tidak valid. Gunakan format YYYY-MM-DD.',
      isConfigured: Boolean(getGa4Config()),
      startDate: trimmedStart,
      endDate: trimmedEnd,
    };
  }

  if (start.getTime() > end.getTime()) {
    return {
      ok: false,
      error: 'Tanggal mulai tidak boleh lebih besar dari tanggal akhir.',
      isConfigured: Boolean(getGa4Config()),
      startDate: trimmedStart,
      endDate: trimmedEnd,
    };
  }

  const today = parseIsoDate(getTodayIsoJakarta());
  if (today && end.getTime() > today.getTime()) {
    return {
      ok: false,
      error: 'Tanggal akhir tidak boleh melebihi hari ini.',
      isConfigured: Boolean(getGa4Config()),
      startDate: trimmedStart,
      endDate: trimmedEnd,
    };
  }

  const totalDays = diffDaysInclusive(start, end);
  if (totalDays > MAX_CUSTOM_RANGE_DAYS) {
    return {
      ok: false,
      error: 'Rentang tanggal maksimal adalah 730 hari (2 tahun).',
      isConfigured: Boolean(getGa4Config()),
      startDate: trimmedStart,
      endDate: trimmedEnd,
    };
  }

  const granularity: ChartGranularity =
    totalDays > DAILY_GRANULARITY_MAX_DAYS ? 'monthly' : 'daily';

  const config = getGa4Config();
  if (!config) {
    return {
      ok: true,
      isConfigured: false,
      startDate: trimmedStart,
      endDate: trimmedEnd,
      series: buildSimulatedSeries(start, end, granularity),
    };
  }

  try {
    const client = new BetaAnalyticsDataClient({
      credentials: {
        client_email: config.clientEmail,
        private_key: config.privateKey,
      },
    });

    const property = `properties/${config.propertyId}`;
    const dimensionName = granularity === 'monthly' ? 'yearMonth' : 'date';

    const [reportRes] = await client.runReport({
      property,
      dateRanges: [{ startDate: trimmedStart, endDate: trimmedEnd }],
      dimensions: [{ name: dimensionName }],
      metrics: [{ name: 'activeUsers' }],
      orderBys: [{ dimension: { dimensionName } }],
    });

    if (granularity === 'daily') {
      const countByIso = new Map<string, number>();
      for (const row of reportRes.rows ?? []) {
        const iso = parseGaDateToIso(row.dimensionValues?.[0]?.value ?? '');
        if (iso) countByIso.set(iso, Number(row.metricValues?.[0]?.value ?? 0));
      }
      const points = fillDailyRange(start, end, countByIso);
      return {
        ok: true,
        isConfigured: true,
        startDate: trimmedStart,
        endDate: trimmedEnd,
        series: buildSeries(points, totalDays, 'daily'),
      };
    }

    const countByYm = new Map<string, number>();
    for (const row of reportRes.rows ?? []) {
      const ym = row.dimensionValues?.[0]?.value ?? '';
      if (/^\d{6}$/.test(ym)) {
        countByYm.set(
          `${ym.slice(0, 4)}-${ym.slice(4, 6)}`,
          Number(row.metricValues?.[0]?.value ?? 0)
        );
      }
    }
    const points = fillMonthlyRange(start, end, countByYm);
    return {
      ok: true,
      isConfigured: true,
      startDate: trimmedStart,
      endDate: trimmedEnd,
      series: buildSeries(points, totalDays, 'monthly'),
    };
  } catch (error) {
    console.error('[GA4] Gagal mengambil data rentang kustom, menggunakan fallback:', error);
    return {
      ok: true,
      isConfigured: false,
      startDate: trimmedStart,
      endDate: trimmedEnd,
      series: buildSimulatedSeries(start, end, granularity),
    };
  }
}
