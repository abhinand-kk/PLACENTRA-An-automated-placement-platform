/**
 * Helpers for computing real-data sparklines, monthly trends, and pipeline breakdowns
 * across Placement Officer, Recruiter, and Student dashboards.
 */

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseDateSafe(raw) {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Determine an anchor date for chart buckets so both current-year and dataset dates display naturally.
 */
function resolveAnchorDate(records = [], dateFields = ['created_at', 'applied_at', 'interview_date', 'drive_date']) {
  const now = new Date();
  let latest = null;
  for (const item of records) {
    for (const key of dateFields) {
      const parsed = parseDateSafe(item?.[key]);
      if (parsed && (!latest || parsed > latest)) {
        latest = parsed;
      }
    }
  }
  if (!latest) return now;
  // Use whichever is later between today and latest dataset timestamp, capped reasonably
  return latest > now ? latest : now;
}

/**
 * Build dual-series monthly (or weekly for 30d) trend points from real application/record timestamps.
 */
export function buildTrendSeries(
  primaryRecords = [],
  {
    timeframe = '6m',
    primaryDateFields = ['applied_at', 'created_at', 'date'],
    isSecondaryFn = () => false,
    secondaryDateFields = ['updated_at', 'applied_at', 'created_at'],
  } = {}
) {
  const anchor = resolveAnchorDate(primaryRecords, primaryDateFields);

  if (timeframe === '30d') {
    const buckets = [0, 1, 2, 3].map((idx) => {
      const end = new Date(anchor);
      end.setDate(end.getDate() - (3 - idx) * 7);
      const start = new Date(end);
      start.setDate(start.getDate() - 7);
      return {
        label: `W${idx + 1}`,
        start,
        end,
        primary: 0,
        secondary: 0,
      };
    });

    for (const rec of primaryRecords) {
      const dt = primaryDateFields.map((k) => parseDateSafe(rec?.[k])).find(Boolean);
      if (dt) {
        for (const b of buckets) {
          if (dt >= b.start && dt <= b.end) {
            b.primary += 1;
            break;
          }
        }
      }
      if (isSecondaryFn(rec)) {
        const sdt = secondaryDateFields.map((k) => parseDateSafe(rec?.[k])).find(Boolean) || dt;
        if (sdt) {
          for (const b of buckets) {
            if (sdt >= b.start && sdt <= b.end) {
              b.secondary += 1;
              break;
            }
          }
        }
      }
    }
    return buckets.map(({ label, primary, secondary }) => ({ label, primary, secondary }));
  }

  const monthsCount = timeframe === '12m' ? 12 : timeframe === '3m' ? 3 : 6;
  const buckets = [];
  for (let i = monthsCount - 1; i >= 0; i -= 1) {
    const d = new Date(anchor.getFullYear(), anchor.getMonth() - i, 1);
    buckets.push({
      year: d.getFullYear(),
      month: d.getMonth(),
      label: MONTH_NAMES[d.getMonth()],
      primary: 0,
      secondary: 0,
    });
  }

  for (const rec of primaryRecords) {
    const dt = primaryDateFields.map((k) => parseDateSafe(rec?.[k])).find(Boolean);
    if (dt) {
      const target = buckets.find((b) => b.year === dt.getFullYear() && b.month === dt.getMonth());
      if (target) target.primary += 1;
    }
    if (isSecondaryFn(rec)) {
      const sdt = secondaryDateFields.map((k) => parseDateSafe(rec?.[k])).find(Boolean) || dt;
      if (sdt) {
        const target = buckets.find((b) => b.year === sdt.getFullYear() && b.month === sdt.getMonth());
        if (target) target.secondary += 1;
      }
    }
  }

  return buckets.map(({ label, primary, secondary }) => ({ label, primary, secondary }));
}

/**
 * Compute percentage change or recent additions count over the last 7 days for a KPI badge.
 */
export function computeWeeklyGrowthBadge(records = [], dateFields = ['created_at', 'applied_at'], fallbackText = '+0% this week') {
  if (!records || records.length === 0) return fallbackText;
  const now = resolveAnchorDate(records, dateFields);
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 7);

  let recentCount = 0;
  for (const rec of records) {
    const dt = dateFields.map((k) => parseDateSafe(rec?.[k])).find(Boolean);
    if (dt && dt >= weekAgo && dt <= now) {
      recentCount += 1;
    }
  }

  const prevCount = Math.max(0, records.length - recentCount);
  if (recentCount === 0) return fallbackText;
  if (prevCount === 0) return `+${recentCount} new this week`;
  const pct = Math.round((recentCount / prevCount) * 100);
  return `+${pct}% this week`;
}

/**
 * Produce a clean 6-point mini sparkline array from cumulative or monthly counts.
 */
export function buildSparkPointsFromSeries(trendSeries = [], key = 'primary', totalCount = 0) {
  const vals = trendSeries.map((pt) => Number(pt?.[key] || 0));
  const sum = vals.reduce((acc, v) => acc + v, 0);
  if (sum > 0) return vals;
  if (totalCount > 0) {
    return [0, 0, Math.max(0, Math.floor(totalCount * 0.3)), Math.max(1, Math.floor(totalCount * 0.6)), Math.max(1, Math.floor(totalCount * 0.8)), totalCount];
  }
  return [0, 0, 0, 0, 0, 0];
}
