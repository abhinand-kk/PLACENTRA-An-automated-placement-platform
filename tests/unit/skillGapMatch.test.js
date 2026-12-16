import test from 'node:test';
import assert from 'node:assert/strict';

import {
  deriveSkillMatchViewState,
  extractSkillMatchError,
  formatPercentageValue,
  getSkillMatchTier,
} from '../../src/utils/skillMatchHelpers.js';

test('Skill-Gap Match - View State Transitions (Loading, Error, Empty, Insufficient, Incomplete, Ready)', () => {
  assert.equal(
    deriveSkillMatchViewState({ loading: true, error: '', analysis: null }),
    'loading'
  );
  assert.equal(
    deriveSkillMatchViewState({ loading: false, error: 'Failed to connect', analysis: null }),
    'error'
  );
  assert.equal(
    deriveSkillMatchViewState({ loading: false, error: '', analysis: null }),
    'empty'
  );
  assert.equal(
    deriveSkillMatchViewState({
      loading: false,
      error: '',
      analysis: { match_status: 'insufficient_requirements', required_match_percentage: null },
    }),
    'insufficient_requirements'
  );
  assert.equal(
    deriveSkillMatchViewState({
      loading: false,
      error: '',
      analysis: { match_status: 'incomplete_profile', overall_match_percentage: 0 },
    }),
    'incomplete_profile'
  );
  assert.equal(
    deriveSkillMatchViewState({
      loading: false,
      error: '',
      analysis: { match_status: 'completed', overall_match_percentage: 82.5 },
    }),
    'ready'
  );
});

test('Skill-Gap Match - Score Tiers & Bounds Formatting', () => {
  assert.deepEqual(getSkillMatchTier(85), { label: 'Strong match', tone: 'emerald' });
  assert.deepEqual(getSkillMatchTier(60), { label: 'Good match', tone: 'emerald' });
  assert.deepEqual(getSkillMatchTier(35), { label: 'Partial match', tone: 'amber' });
  assert.deepEqual(getSkillMatchTier(10), { label: 'Low match', tone: 'rose' });
  assert.deepEqual(getSkillMatchTier(null), { label: 'Insufficient data', tone: 'slate' });

  assert.equal(formatPercentageValue(null), 'Unavailable');
  assert.equal(formatPercentageValue(75), '75%');
  assert.equal(formatPercentageValue(66.7), '66.7%');
  assert.equal(formatPercentageValue(120), '100%');
  assert.equal(formatPercentageValue(-5), '0%');
});

test('Skill-Gap Match - API & Network Error Extraction', () => {
  assert.equal(
    extractSkillMatchError({ response: { data: { error: 'Job posting not found or unavailable.' } } }),
    'Job posting not found or unavailable.'
  );
  assert.equal(
    extractSkillMatchError({ response: { data: { detail: 'Authentication credentials were not provided.' } } }),
    'Authentication credentials were not provided.'
  );
  assert.equal(
    extractSkillMatchError({ code: 'ECONNABORTED' }),
    'Skill-gap analysis timed out. Please try again.'
  );
  assert.equal(
    extractSkillMatchError({ message: 'Network Error' }),
    'Network error while checking job skill match. Please verify your connection.'
  );
});
