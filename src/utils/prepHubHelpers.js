/**
 * Pure state & badge helpers for the Unified AI Career Prep Hub.
 */

export const PREP_HUB_TABS = [
  { id: 'resume', label: 'Smart Resume Score' },
  { id: 'interview', label: 'AI Interview Prep' },
  { id: 'aptitude', label: 'Aptitude Practice' },
];

export function isValidPrepTab(tabId) {
  return PREP_HUB_TABS.some((t) => t.id === tabId);
}

export function buildPrepHubBadges({ resumeMeta, sessionsCount, aptitudeSummary }) {
  const score = resumeMeta?.analysis?.overall_score;
  const resumeLabel =
    typeof score === 'number'
      ? `${score}/100`
      : resumeMeta?.has_uploaded_resume
      ? 'Ready'
      : 'Not Analysed';

  const interviewLabel =
    typeof sessionsCount === 'number' && sessionsCount > 0
      ? `${sessionsCount} ${sessionsCount === 1 ? 'Set' : 'Sets'}`
      : 'Generator';

  const testsCount = aptitudeSummary?.tests_completed;
  const weakCount = Array.isArray(aptitudeSummary?.weak_topics) ? aptitudeSummary.weak_topics.length : 0;
  const aptitudeLabel =
    typeof testsCount === 'number' && testsCount > 0
      ? weakCount > 0
        ? `${testsCount} Done • ${weakCount} Weak`
        : `${testsCount} Done`
      : 'Practice';

  return {
    resume: resumeLabel,
    interview: interviewLabel,
    aptitude: aptitudeLabel,
  };
}
