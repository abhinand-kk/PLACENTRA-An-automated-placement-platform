import test from 'node:test';
import assert from 'node:assert/strict';

import {
  INTERVIEW_CATEGORIES,
  INTERVIEW_DIFFICULTIES,
  QUESTION_COUNT_OPTIONS,
  deriveInterviewPrepViewState,
  extractInterviewPrepError,
  validateInterviewPrepConfig,
} from '../../src/utils/interviewPrepHelpers.js';

test('AI Interview Prep - Supported Categories, Difficulties, and Counts', () => {
  assert.deepEqual(INTERVIEW_CATEGORIES, ['Technical', 'Project-Based', 'HR', 'Behavioural']);
  assert.deepEqual(INTERVIEW_DIFFICULTIES, ['Easy', 'Medium', 'Hard']);
  assert.ok(QUESTION_COUNT_OPTIONS.every((n) => n >= 1 && n <= 15));
});

test('AI Interview Prep - Config Validation Rules', () => {
  assert.equal(
    validateInterviewPrepConfig({
      selectionMode: 'job',
      selectedJobValue: '',
      manualRole: '',
      categories: ['Technical'],
      difficulty: 'Medium',
      questionCount: 8,
    }),
    'Please select an available job or switch to manual role entry.'
  );

  assert.equal(
    validateInterviewPrepConfig({
      selectionMode: 'manual',
      selectedJobValue: '',
      manualRole: 'A',
      categories: ['Technical'],
      difficulty: 'Medium',
      questionCount: 8,
    }),
    'Please enter or select a target job role (at least 2 characters).'
  );

  assert.equal(
    validateInterviewPrepConfig({
      selectionMode: 'manual',
      selectedJobValue: '',
      manualRole: 'Backend Developer',
      categories: [],
      difficulty: 'Medium',
      questionCount: 8,
    }),
    'Select at least one question category (Technical, Project-Based, HR, or Behavioural).'
  );

  assert.equal(
    validateInterviewPrepConfig({
      selectionMode: 'manual',
      selectedJobValue: '',
      manualRole: 'Backend Developer',
      categories: ['Technical', 'HR'],
      difficulty: 'Hard',
      questionCount: 10,
    }),
    ''
  );
});

test('AI Interview Prep - View State Transitions (Loading, Generating, Error, Empty, Ready)', () => {
  assert.equal(
    deriveInterviewPrepViewState({ loading: true, generating: false, error: '', session: null }),
    'loading'
  );
  assert.equal(
    deriveInterviewPrepViewState({ loading: false, generating: true, error: '', session: null }),
    'generating'
  );
  assert.equal(
    deriveInterviewPrepViewState({ loading: false, generating: false, error: 'Request failed', session: null }),
    'error'
  );
  assert.equal(
    deriveInterviewPrepViewState({ loading: false, generating: false, error: '', session: null }),
    'empty'
  );
  assert.equal(
    deriveInterviewPrepViewState({
      loading: false,
      generating: false,
      error: '',
      session: { questions: [{ question_id: 'q_1', question_text: 'Explain REST APIs.' }] },
    }),
    'ready'
  );
});

test('AI Interview Prep - Error Extraction Handles Throttle 429, Validation, and Network Errors', () => {
  assert.equal(
    extractInterviewPrepError({ response: { status: 429 } }),
    'You have reached the hourly interview generation limit. Please wait a bit before generating again.'
  );
  assert.equal(
    extractInterviewPrepError({ response: { status: 400, data: { error: 'Invalid interview generation parameters.' } } }),
    'Invalid interview generation parameters.'
  );
  assert.equal(
    extractInterviewPrepError({ response: { status: 500, data: { message: 'An internal server error occurred.' } } }),
    'An internal server error occurred.'
  );
  assert.equal(
    extractInterviewPrepError({ response: { status: 502, data: '<html>502 Bad Gateway</html>' } }),
    'Interview service is temporarily busy or restarting. Please wait a few seconds and click Retry.'
  );
  assert.equal(
    extractInterviewPrepError({ code: 'ECONNABORTED' }),
    'Interview generation timed out. Please try again.'
  );
  assert.equal(
    extractInterviewPrepError({ message: 'Network Error' }),
    'Network error while contacting interview preparation service.'
  );
});
