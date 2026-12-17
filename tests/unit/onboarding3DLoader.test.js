import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ONBOARDING_ROLE_PRESETS,
  resolveOnboardingStageState,
} from '../../src/utils/onboardingLoaderHelpers.js';

test('Onboarding 3D Loader - Presets Exist for All Three Registration Roles', () => {
  for (const role of ['student', 'officer', 'recruiter']) {
    const preset = ONBOARDING_ROLE_PRESETS[role];
    assert.ok(preset);
    assert.equal(preset.stages.length, 4);
    assert.ok(preset.totalDurationMs > preset.completeAtMs);
    assert.ok(preset.stages.every((s) => s.title && s.activeSub && s.doneSub));
  }
});

test('Onboarding 3D Loader - Stage State Transitions Accurately', () => {
  assert.equal(resolveOnboardingStageState(1, 2, false), 'completed');
  assert.equal(resolveOnboardingStageState(2, 2, false), 'active');
  assert.equal(resolveOnboardingStageState(3, 2, false), 'pending');
  assert.equal(resolveOnboardingStageState(4, 2, true), 'completed');
});
