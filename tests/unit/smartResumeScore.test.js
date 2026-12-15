import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CATEGORY_FALLBACK_META,
  CATEGORY_ORDER,
  deriveResumeScoreViewState,
  extractResumeScoreError,
  formatAnalyzedTimestamp,
  getScoreTier,
} from '../../src/utils/resumeScoreHelpers.js';

test('Smart Resume Score - Rubric Metadata Totals 100', () => {
  assert.equal(CATEGORY_ORDER.length, 6);
  const totalMax = CATEGORY_ORDER.reduce(
    (sum, key) => sum + CATEGORY_FALLBACK_META[key].max_score,
    0
  );
  assert.equal(totalMax, 100);
});

test('Smart Resume Score - View State Transitions (Loading, Empty, Success, Outdated, Error)', () => {
  // Initial loading
  const loadingState = deriveResumeScoreViewState({ loadingInitial: true });
  assert.equal(loadingState.viewState, 'loading');
  assert.equal(loadingState.canAnalyze, false);

  // Active Gemini analysis loading
  const analyzingState = deriveResumeScoreViewState({
    loadingInitial: false,
    analyzing: true,
    scoreMeta: { has_uploaded_resume: true },
  });
  assert.equal(analyzingState.viewState, 'analyzing');
  assert.equal(analyzingState.canAnalyze, false);
  assert.equal(analyzingState.buttonLabel, 'Analysing Resume...');

  // Empty state: no PDF resume uploaded yet
  const noResumeState = deriveResumeScoreViewState({
    loadingInitial: false,
    analyzing: false,
    scoreMeta: { has_uploaded_resume: false, analysis: null },
  });
  assert.equal(noResumeState.viewState, 'no_resume');
  assert.equal(noResumeState.canAnalyze, false);

  // Ready state: PDF uploaded, not yet analysed
  const readyState = deriveResumeScoreViewState({
    loadingInitial: false,
    analyzing: false,
    scoreMeta: { has_uploaded_resume: true, resume_file_name: 'resume.pdf', analysis: null },
  });
  assert.equal(readyState.viewState, 'ready_unanalysed');
  assert.equal(readyState.canAnalyze, true);
  assert.equal(readyState.buttonLabel, 'Analyse My Resume');

  // Success state: result present
  const resultState = deriveResumeScoreViewState({
    loadingInitial: false,
    analyzing: false,
    scoreMeta: {
      has_uploaded_resume: true,
      is_outdated: false,
      analysis: { overall_score: 84 },
    },
  });
  assert.equal(resultState.viewState, 'result');
  assert.equal(resultState.canAnalyze, true);
  assert.equal(resultState.buttonLabel, 'Re-analyse Resume');

  // Outdated resume uploaded after previous analysis
  const outdatedState = deriveResumeScoreViewState({
    loadingInitial: false,
    analyzing: false,
    scoreMeta: {
      has_uploaded_resume: true,
      is_outdated: true,
      analysis: { overall_score: 72 },
    },
  });
  assert.equal(outdatedState.viewState, 'result');
  assert.equal(outdatedState.buttonLabel, 'Analyse Updated Resume');

  // Error state without prior result
  const errorState = deriveResumeScoreViewState({
    loadingInitial: false,
    analyzing: false,
    error: 'PDF appears to be image-only.',
    scoreMeta: { has_uploaded_resume: true, analysis: null },
  });
  assert.equal(errorState.viewState, 'error');
  assert.equal(errorState.canAnalyze, true);
  assert.equal(errorState.buttonLabel, 'Retry Analysis');
});

test('Smart Resume Score - Error Extraction Handles API, Rate Limit, Conflict, and Timeout Errors', () => {
  assert.equal(
    extractResumeScoreError({
      response: { status: 422, data: { error: 'Insufficient readable text found.' } },
    }),
    'Insufficient readable text found.'
  );
  assert.equal(
    extractResumeScoreError({ response: { status: 429, data: {} } }),
    'AI service is temporarily rate-limited. Please wait a moment and try again.'
  );
  assert.equal(
    extractResumeScoreError({ response: { status: 409, data: {} } }),
    'An analysis for this resume is already in progress. Please wait a moment.'
  );
  assert.equal(
    extractResumeScoreError({ code: 'ECONNABORTED' }),
    'The resume analysis request timed out. Please try again in a moment.'
  );
  assert.equal(
    extractResumeScoreError({
      response: { status: 403, data: { message: 'Permission denied' } },
    }),
    'Permission denied'
  );
});

test('Smart Resume Score - Score Tiers & Timestamp Formatting', () => {
  assert.deepEqual(getScoreTier(85), { label: 'Strong', tone: 'strong' });
  assert.deepEqual(getScoreTier(68), { label: 'Good', tone: 'good' });
  assert.deepEqual(getScoreTier(45), { label: 'Fair', tone: 'fair' });
  assert.deepEqual(getScoreTier(25), { label: 'Needs Improvement', tone: 'weak' });

  assert.equal(formatAnalyzedTimestamp(null), 'Not analysed yet');
  assert.equal(formatAnalyzedTimestamp('invalid-date'), 'Not analysed yet');
  const formatted = formatAnalyzedTimestamp('2026-12-15T04:00:00Z');
  assert.notEqual(formatted, 'Not analysed yet');
});
