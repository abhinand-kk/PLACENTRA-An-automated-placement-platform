export const CATEGORY_ORDER = [
  'technical_skills',
  'projects',
  'education',
  'experience',
  'structure_completeness',
  'achievements_certifications',
];

export const CATEGORY_FALLBACK_META = {
  technical_skills: { label: 'Technical & Professional Skills', max_score: 25 },
  projects: { label: 'Projects', max_score: 20 },
  education: { label: 'Education', max_score: 15 },
  experience: { label: 'Internship & Experience', max_score: 10 },
  structure_completeness: { label: 'Resume Structure & Completeness', max_score: 20 },
  achievements_certifications: { label: 'Achievements & Certifications', max_score: 10 },
};

export function getScoreTier(score) {
  const numeric = Number(score) || 0;
  if (numeric >= 80) return { label: 'Strong', tone: 'strong' };
  if (numeric >= 60) return { label: 'Good', tone: 'good' };
  if (numeric >= 40) return { label: 'Fair', tone: 'fair' };
  return { label: 'Needs Improvement', tone: 'weak' };
}

export function extractResumeScoreError(err) {
  if (!err) return 'Unable to analyse resume right now. Please try again.';
  if (err.code === 'ECONNABORTED') {
    return 'The resume analysis request timed out. Please try again in a moment.';
  }
  const data = err.response?.data;
  if (data) {
    if (typeof data.error === 'string' && data.error.trim()) return data.error.trim();
    if (typeof data.message === 'string' && data.message.trim()) return data.message.trim();
    if (typeof data.detail === 'string' && data.detail.trim()) return data.detail.trim();
  }
  if (err.response?.status === 429) {
    return 'AI service is temporarily rate-limited. Please wait a moment and try again.';
  }
  if (err.response?.status === 409) {
    return 'An analysis for this resume is already in progress. Please wait a moment.';
  }
  if (typeof err.message === 'string' && err.message.trim()) {
    return err.message.trim();
  }
  return 'Unable to analyse resume right now. Please try again.';
}

export function formatAnalyzedTimestamp(isoString) {
  if (!isoString) return 'Not analysed yet';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Not analysed yet';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function deriveResumeScoreViewState({
  loadingInitial = false,
  analyzing = false,
  error = '',
  scoreMeta = null,
}) {
  if (loadingInitial) {
    return {
      viewState: 'loading',
      canAnalyze: false,
      buttonLabel: 'Loading...',
    };
  }

  if (analyzing) {
    return {
      viewState: 'analyzing',
      canAnalyze: false,
      buttonLabel: 'Analysing Resume...',
    };
  }

  const hasAnalysis = Boolean(scoreMeta?.analysis);
  const hasUploadedResume = Boolean(scoreMeta?.has_uploaded_resume);
  const isOutdated = Boolean(scoreMeta?.is_outdated);

  if (error && !hasAnalysis) {
    return {
      viewState: 'error',
      canAnalyze: hasUploadedResume,
      buttonLabel: hasUploadedResume ? 'Retry Analysis' : 'Upload PDF Resume',
    };
  }

  if (!hasUploadedResume && !hasAnalysis) {
    return {
      viewState: 'no_resume',
      canAnalyze: false,
      buttonLabel: 'Upload PDF Resume',
    };
  }

  if (!hasAnalysis) {
    return {
      viewState: 'ready_unanalysed',
      canAnalyze: true,
      buttonLabel: 'Analyse My Resume',
    };
  }

  return {
    viewState: 'result',
    canAnalyze: hasUploadedResume,
    buttonLabel: isOutdated ? 'Analyse Updated Resume' : 'Re-analyse Resume',
  };
}
