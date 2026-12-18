import test from 'node:test';
import assert from 'node:assert/strict';

import {
  extractFitRankerError,
  filterRankedApplicants,
  getFitTier,
} from '../../src/utils/recruiterFitHelpers.js';

test('Recruiter Fit Ranker - Score Tier Classification', () => {
  assert.deepEqual(getFitTier(88), { label: 'Strong Fit', tone: 'strong' });
  assert.deepEqual(getFitTier(62), { label: 'Good Fit', tone: 'good' });
  assert.deepEqual(getFitTier(35), { label: 'Partial Fit', tone: 'low' });
  assert.deepEqual(getFitTier(null), { label: 'Insufficient Job Skills', tone: 'neutral' });
});

test('Recruiter Fit Ranker - Applicant Filtering Rules', () => {
  const sample = [
    { application_id: 1, eligibility_passed: true, overall_match_percentage: 85 },
    { application_id: 2, eligibility_passed: true, overall_match_percentage: 50 },
    { application_id: 3, eligibility_passed: false, overall_match_percentage: 90 },
  ];

  assert.equal(filterRankedApplicants(sample, 'all').length, 3);
  assert.deepEqual(
    filterRankedApplicants(sample, 'eligible').map((x) => x.application_id),
    [1, 2]
  );
  assert.deepEqual(
    filterRankedApplicants(sample, 'strong').map((x) => x.application_id),
    [1, 3]
  );
});

test('Recruiter Fit Ranker - API & Network Error Formatting', () => {
  assert.equal(
    extractFitRankerError({ response: { status: 403 } }),
    'Only the verified recruiter who owns this job posting can view candidate rankings.'
  );
  assert.equal(
    extractFitRankerError({ response: { status: 404 } }),
    'Selected job posting was not found.'
  );
  assert.equal(
    extractFitRankerError({ message: 'Network Error' }),
    'Network error while contacting fit ranking service.'
  );
});
