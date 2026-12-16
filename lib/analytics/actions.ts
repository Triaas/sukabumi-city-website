'use server';

import { requireRole } from '@/lib/auth';
import {
  getCustomVisitorAnalytics,
  type CustomVisitorAnalyticsResult,
} from './ga4';

export async function fetchCustomVisitorAnalytics(
  startDate: string,
  endDate: string
): Promise<CustomVisitorAnalyticsResult> {
  await requireRole(['SUPER_ADMIN', 'ADMIN_BERITA']);
  return getCustomVisitorAnalytics(startDate, endDate);
}
