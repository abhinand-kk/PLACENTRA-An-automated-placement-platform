import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addSkillTag,
  removeSkillTag,
  buildDemoJobDraft,
  extractJobDraftError,
} from '../../src/utils/jobDraftHelpers.js';

test('Job Draft Assistant - Skill Tag Add, Dedupe, and Remove', () => {
  let tags = addSkillTag(['Python'], 'Django, python, PostgreSQL');
  assert.deepEqual(tags, ['Python', 'Django', 'PostgreSQL']);

  tags = removeSkillTag(tags, 'django');
  assert.deepEqual(tags, ['Python', 'PostgreSQL']);
});

test('Job Draft Assistant - Demo Draft & Error Extraction', () => {
  const demo = buildDemoJobDraft({
    jobTitle: 'Backend Developer',
    briefNotes: 'Python, Django, SQL',
    location: 'Kochi',
  });
  assert.equal(demo.source, 'demo');
  assert.deepEqual(demo.required_skills, ['Python', 'Django', 'SQL']);
  assert.ok(demo.job_description.includes('Backend Developer'));

  assert.equal(
    extractJobDraftError({ response: { status: 429 } }),
    'Hourly AI draft limit reached. Please wait a bit before drafting again.'
  );
  assert.equal(
    extractJobDraftError({ response: { status: 400, data: { error: 'Please enter a valid Job Title.' } } }),
    'Please enter a valid Job Title.'
  );
  assert.equal(
    extractJobDraftError({ message: 'Network Error' }),
    'Network error while contacting AI Job Description Assistant.'
  );
});
