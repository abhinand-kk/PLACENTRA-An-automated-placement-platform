/**
 * Pure helper utilities and validation rules for Aptitude Practice & Improvement UI.
 */

export const APTITUDE_CATEGORIES = ['Quantitative', 'Logical', 'Verbal', 'Technical'];
export const APTITUDE_DIFFICULTIES = ['Mixed', 'Easy', 'Medium', 'Hard'];
export const APTITUDE_QUESTION_COUNTS = [5, 10, 15, 20];

export function validateAptitudeConfig({ mode, categories, difficulty, questionCount }) {
  if (!['practice', 'weak_topics', 'mock'].includes(mode)) {
    return 'Select a valid practice mode.';
  }
  if (mode !== 'mock' && (!Array.isArray(categories) || categories.length === 0)) {
    return 'Select at least one category (Quantitative, Logical, Verbal, or Technical).';
  }
  if (!APTITUDE_DIFFICULTIES.includes(difficulty)) {
    return 'Select a valid difficulty level.';
  }
  const count = Number(questionCount);
  if (!Number.isInteger(count) || count < 1 || count > 20) {
    return 'Question count must be between 1 and 20.';
  }
  return '';
}

export function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getScoreTier(accuracyPercentage) {
  const pct = Number(accuracyPercentage) || 0;
  if (pct >= 80) {
    return { label: 'Placement Ready', tone: 'strong' };
  }
  if (pct >= 60) {
    return { label: 'Good Progress', tone: 'good' };
  }
  return { label: 'Needs Improvement', tone: 'needs_work' };
}

export function deriveAptitudeViewState({ loading, starting, submitting, error, activeAttempt }) {
  if (loading) return 'loading';
  if (starting) return 'starting';
  if (submitting) return 'submitting';
  if (error) return 'error';
  if (activeAttempt?.status === 'in_progress') return 'taking';
  if (activeAttempt?.status === 'completed') return 'review';
  return 'setup';
}

export function extractAptitudeError(err) {
  if (!err) return 'Unable to load aptitude practice service.';
  const status = err.response?.status;
  const data = err.response?.data;
  if (status === 429) {
    return 'Too many requests in a short window. Please wait a moment and try again.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return 'Aptitude service is temporarily busy or restarting. Please try again in a few seconds.';
  }
  if (data && typeof data === 'object') {
    if (typeof data.error === 'string' && data.error.trim()) return data.error;
    if (typeof data.detail === 'string' && data.detail.trim()) return data.detail;
    if (typeof data.message === 'string' && data.message.trim()) return data.message;
    if (data.errors && typeof data.errors.detail === 'string' && data.errors.detail.trim()) {
      return data.errors.detail;
    }
  }
  if (err.code === 'ECONNABORTED') {
    return 'Request timed out. Please try again.';
  }
  if (!err.response && err.message) {
    return 'Network error while contacting aptitude practice service.';
  }
  return 'Unable to complete aptitude request right now. Please try again.';
}
