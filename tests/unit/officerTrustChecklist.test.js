import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getTrustBadgeMeta,
  computeDemoRecruiterTrust,
  computeDemoJobTrust,
} from '../../src/utils/officerTrustHelpers.js';

test('Officer Trust Checklist - Badge Meta Mapping', () => {
  assert.deepEqual(
    getTrustBadgeMeta({ overall_status: 'verified_signals', score: 100 }),
    { status: 'verified_signals', label: 'Verified Signals', shortLabel: 'Trusted (100%)', tone: 'pass' }
  );
  assert.deepEqual(
    getTrustBadgeMeta({ overall_status: 'needs_review', score: 75 }),
    { status: 'needs_review', label: 'Needs Review', shortLabel: 'Review (75%)', tone: 'warn' }
  );
  assert.deepEqual(
    getTrustBadgeMeta({ overall_status: 'caution_flags', score: 50 }),
    { status: 'caution_flags', label: 'Caution Flags', shortLabel: 'Caution (50%)', tone: 'flag' }
  );
});

test('Officer Trust Checklist - Demo Recruiter & Job Trust Evaluation', () => {
  const corp = computeDemoRecruiterTrust({
    company_name: 'Experion Technologies',
    recruiter_name: 'Anjali Nair',
    official_email: 'careers@experionglobal.com',
    mobile_number: '9876543210',
    hiring_preference: { package_lpa: 7.0 },
  });
  assert.equal(corp.overall_status, 'verified_signals');
  assert.equal(corp.score, 100);

  const gmail = computeDemoRecruiterTrust({
    company_name: 'QuickHire',
    recruiter_name: 'HR',
    official_email: 'hiring99@gmail.com',
    mobile_number: '9876543210',
  });
  assert.equal(gmail.overall_status, 'caution_flags');

  const riskyJob = computeDemoJobTrust({
    company_name: 'QuickHire',
    job_title: 'Trainee',
    job_description: 'Small registration fee required via WhatsApp only to schedule onboarding.',
    package_lpa: 4.0,
  });
  assert.equal(riskyJob.overall_status, 'caution_flags');
});
