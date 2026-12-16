import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PREP_HUB_TABS,
  buildPrepHubBadges,
  isValidPrepTab,
} from '../../src/utils/prepHubHelpers.js';

test('AI Career Prep Hub - Defines All Three Expected Prep Tools', () => {
  assert.deepEqual(
    PREP_HUB_TABS.map((t) => t.id),
    ['resume', 'interview', 'aptitude']
  );
  assert.equal(isValidPrepTab('resume'), true);
  assert.equal(isValidPrepTab('interview'), true);
  assert.equal(isValidPrepTab('aptitude'), true);
  assert.equal(isValidPrepTab('unknown'), false);
});

test('AI Career Prep Hub - Computes Compact Launcher Badges Accurately', () => {
  assert.deepEqual(
    buildPrepHubBadges({
      resumeMeta: { has_uploaded_resume: true, analysis: { overall_score: 95 } },
      sessionsCount: 2,
      aptitudeSummary: { tests_completed: 3, weak_topics: [{ topic: 'Probability' }] },
    }),
    {
      resume: '95/100',
      interview: '2 Sets',
      aptitude: '3 Done • 1 Weak',
    }
  );

  assert.deepEqual(
    buildPrepHubBadges({
      resumeMeta: { has_uploaded_resume: false, analysis: null },
      sessionsCount: 1,
      aptitudeSummary: { tests_completed: 2, weak_topics: [] },
    }),
    {
      resume: 'Not Analysed',
      interview: '1 Set',
      aptitude: '2 Done',
    }
  );

  assert.deepEqual(
    buildPrepHubBadges({
      resumeMeta: null,
      sessionsCount: 0,
      aptitudeSummary: null,
    }),
    {
      resume: 'Not Analysed',
      interview: 'Generator',
      aptitude: 'Practice',
    }
  );
});
