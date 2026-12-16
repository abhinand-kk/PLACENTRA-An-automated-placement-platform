/**
 * Pure helper utilities for Skill-Gap Checker & Match Percentage UI states.
 */

export function getSkillMatchTier(percentage) {
  if (percentage === null || percentage === undefined || Number.isNaN(Number(percentage))) {
    return { label: 'Insufficient data', tone: 'slate' };
  }
  const num = Number(percentage);
  if (num >= 75) return { label: 'Strong match', tone: 'emerald' };
  if (num >= 50) return { label: 'Good match', tone: 'emerald' };
  if (num >= 25) return { label: 'Partial match', tone: 'amber' };
  return { label: 'Low match', tone: 'rose' };
}

export function formatPercentageValue(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 'Unavailable';
  }
  const num = Math.max(0, Math.min(100, Number(value)));
  return Number.isInteger(num) ? `${num}%` : `${num.toFixed(1)}%`;
}

export function deriveSkillMatchViewState({ loading, error, analysis }) {
  if (loading) return 'loading';
  if (error) return 'error';
  if (!analysis) return 'empty';
  if (analysis.match_status === 'insufficient_requirements') return 'insufficient_requirements';
  if (analysis.match_status === 'incomplete_profile') return 'incomplete_profile';
  return 'ready';
}

export function extractSkillMatchError(err) {
  if (!err) return 'Unable to calculate skill match right now.';
  const data = err.response?.data;
  if (data && typeof data === 'object') {
    if (typeof data.error === 'string' && data.error.trim()) return data.error;
    if (typeof data.detail === 'string' && data.detail.trim()) return data.detail;
  }
  if (err.code === 'ECONNABORTED') {
    return 'Skill-gap analysis timed out. Please try again.';
  }
  if (!err.response && err.message) {
    return 'Network error while checking job skill match. Please verify your connection.';
  }
  return 'Could not complete job skill-gap check. Please try again.';
}
