/**
 * Pure helper utilities for Recruiter Explainable Candidate-to-Job Fit Ranker UI.
 */

export function getFitTier(score) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return { label: 'Insufficient Job Skills', tone: 'neutral' };
  }
  const num = Number(score);
  if (num >= 75) return { label: 'Strong Fit', tone: 'strong' };
  if (num >= 50) return { label: 'Good Fit', tone: 'good' };
  return { label: 'Partial Fit', tone: 'low' };
}

export function filterRankedApplicants(applicants = [], filterMode = 'all') {
  if (!Array.isArray(applicants)) return [];
  if (filterMode === 'eligible') {
    return applicants.filter((item) => Boolean(item.eligibility_passed));
  }
  if (filterMode === 'strong') {
    return applicants.filter(
      (item) =>
        item.overall_match_percentage !== null &&
        item.overall_match_percentage !== undefined &&
        Number(item.overall_match_percentage) >= 70
    );
  }
  return applicants;
}

export function extractFitRankerError(err) {
  if (!err) return 'Unable to rank applicants right now.';
  const status = err.response?.status;
  const data = err.response?.data;
  if (status === 403) {
    return 'Only the verified recruiter who owns this job posting can view candidate rankings.';
  }
  if (status === 404) {
    return 'Selected job posting was not found.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return 'Ranking service is temporarily busy. Please try again in a few seconds.';
  }
  if (data && typeof data === 'object') {
    if (typeof data.error === 'string' && data.error.trim()) return data.error;
    if (typeof data.detail === 'string' && data.detail.trim()) return data.detail;
    if (typeof data.message === 'string' && data.message.trim()) return data.message;
  }
  if (!err.response && err.message) {
    return 'Network error while contacting fit ranking service.';
  }
  return 'Unable to evaluate applicant fit right now. Please try again.';
}
