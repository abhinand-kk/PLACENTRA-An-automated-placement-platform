import test from 'node:test';
import assert from 'node:assert/strict';

import {
  APTITUDE_CATEGORIES,
  APTITUDE_DIFFICULTIES,
  APTITUDE_QUESTION_COUNTS,
  deriveAptitudeViewState,
  extractAptitudeError,
  formatCountdown,
  getScoreTier,
  validateAptitudeConfig,
} from '../../src/utils/aptitudeHelpers.js';

test('Aptitude Practice - Supported Categories, Difficulties, and Counts', () => {
  assert.deepEqual(APTITUDE_CATEGORIES, ['Quantitative', 'Logical', 'Verbal', 'Technical']);
  assert.deepEqual(APTITUDE_DIFFICULTIES, ['Mixed', 'Easy', 'Medium', 'Hard']);
  assert.ok(APTITUDE_QUESTION_COUNTS.every((n) => n >= 1 && n <= 20));
});

test('Aptitude Practice - Config Validation Rules', () => {
  assert.equal(
    validateAptitudeConfig({
      mode: 'practice',
      categories: [],
      difficulty: 'Mixed',
      questionCount: 10,
    }),
    'Select at least one category (Quantitative, Logical, Verbal, or Technical).'
  );
  assert.equal(
    validateAptitudeConfig({
      mode: 'practice',
      categories: ['Quantitative'],
      difficulty: 'Mixed',
      questionCount: 30,
    }),
    'Question count must be between 1 and 20.'
  );
  assert.equal(
    validateAptitudeConfig({
      mode: 'mock',
      categories: [],
      difficulty: 'Hard',
      questionCount: 15,
    }),
    ''
  );
});

test('Aptitude Practice - Timer Formatting & Score Tiers', () => {
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(95), '01:35');
  assert.equal(formatCountdown(900), '15:00');

  assert.deepEqual(getScoreTier(85), { label: 'Placement Ready', tone: 'strong' });
  assert.deepEqual(getScoreTier(65), { label: 'Good Progress', tone: 'good' });
  assert.deepEqual(getScoreTier(40), { label: 'Needs Improvement', tone: 'needs_work' });
});

test('Aptitude Practice - View State Transitions & Error Extraction', () => {
  assert.equal(
    deriveAptitudeViewState({ loading: true, starting: false, submitting: false, error: '', activeAttempt: null }),
    'loading'
  );
  assert.equal(
    deriveAptitudeViewState({ loading: false, starting: true, submitting: false, error: '', activeAttempt: null }),
    'starting'
  );
  assert.equal(
    deriveAptitudeViewState({ loading: false, starting: false, submitting: true, error: '', activeAttempt: null }),
    'submitting'
  );
  assert.equal(
    deriveAptitudeViewState({ loading: false, starting: false, submitting: false, error: 'Failed', activeAttempt: null }),
    'error'
  );
  assert.equal(
    deriveAptitudeViewState({
      loading: false,
      starting: false,
      submitting: false,
      error: '',
      activeAttempt: { status: 'in_progress' },
    }),
    'taking'
  );
  assert.equal(
    deriveAptitudeViewState({
      loading: false,
      starting: false,
      submitting: false,
      error: '',
      activeAttempt: { status: 'completed' },
    }),
    'review'
  );

  assert.equal(
    extractAptitudeError({ response: { status: 400, data: { error: 'Invalid aptitude test configuration.' } } }),
    'Invalid aptitude test configuration.'
  );
  assert.equal(
    extractAptitudeError({ response: { status: 500, data: { message: 'An internal server error occurred.' } } }),
    'An internal server error occurred.'
  );
  assert.equal(
    extractAptitudeError({ response: { status: 502, data: '<html>502 Bad Gateway</html>' } }),
    'Aptitude service is temporarily busy or restarting. Please try again in a few seconds.'
  );
});
