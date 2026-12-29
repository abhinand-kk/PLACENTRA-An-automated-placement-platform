import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTrendSeries,
  computeWeeklyGrowthBadge,
  buildSparkPointsFromSeries,
} from '../../src/utils/dashboardAnalyticsHelpers.js';

test('Dashboard Analytics - buildTrendSeries returns 6 monthly buckets by default', () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const records = [
    { applied_at: `${y}-${m}-05T10:00:00Z`, updated_at: `${y}-${m}-06T10:00:00Z`, application_status: 'Selected' },
    { applied_at: `${y}-${m}-10T10:00:00Z`, updated_at: `${y}-${m}-10T10:00:00Z`, application_status: 'Applied' },
  ];

  const series = buildTrendSeries(records, {
    timeframe: '6m',
    isSecondaryFn: (r) => r.application_status === 'Selected',
  });

  assert.equal(series.length, 6);
  const currentBucket = series[series.length - 1];
  assert.equal(currentBucket.primary, 2);
  assert.equal(currentBucket.secondary, 1);
});

test('Dashboard Analytics - buildTrendSeries supports 30d weekly buckets', () => {
  const todayIso = new Date().toISOString();
  const series = buildTrendSeries([{ applied_at: todayIso, application_status: 'Shortlisted' }], {
    timeframe: '30d',
    isSecondaryFn: (r) => r.application_status === 'Shortlisted',
  });

  assert.equal(series.length, 4);
  assert.deepEqual(
    series.map((s) => s.label),
    ['W1', 'W2', 'W3', 'W4']
  );
  assert.equal(series[3].primary, 1);
  assert.equal(series[3].secondary, 1);
});

test('Dashboard Analytics - computeWeeklyGrowthBadge calculates recent percentage growth', () => {
  const now = Date.now();
  const twoDaysAgo = new Date(now - 2 * 86400000).toISOString();
  const twentyDaysAgo = new Date(now - 20 * 86400000).toISOString();

  const badge = computeWeeklyGrowthBadge([
    { created_at: twoDaysAgo },
    { created_at: twentyDaysAgo },
    { created_at: twentyDaysAgo },
  ]);

  assert.equal(badge, '+50% this week');
  assert.equal(computeWeeklyGrowthBadge([], ['created_at'], '+0% this week'), '+0% this week');
});

test('Dashboard Analytics - buildSparkPointsFromSeries falls back gracefully on non-zero total', () => {
  const pts = buildSparkPointsFromSeries([], 'primary', 5);
  assert.equal(pts.length, 6);
  assert.equal(pts[5], 5);

  const emptyPts = buildSparkPointsFromSeries([], 'primary', 0);
  assert.deepEqual(emptyPts, [0, 0, 0, 0, 0, 0]);
});
