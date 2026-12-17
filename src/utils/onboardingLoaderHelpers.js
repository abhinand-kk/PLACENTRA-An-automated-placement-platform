/**
 * Shared stage definitions and state helpers for 3D Registration Onboarding Loaders.
 */

export const ONBOARDING_ROLE_PRESETS = {
  student: {
    roleLabel: 'Student Onboarding',
    title: 'Creating your PLACENTRA Profile...',
    completeTitle: 'Profile Created Successfully!',
    subtitle: 'Please wait while we validate your information and set up your account.',
    completeSubtitle: 'Redirecting to your Student Dashboard...',
    securityNote: 'Your data is secure with us. We never share your information.',
    totalDurationMs: 5500,
    stages: [
      {
        id: 1,
        delayMs: 0,
        percent: 25,
        title: 'Validating Details',
        activeSub: 'Checking personal and academic entries...',
        doneSub: 'All your information looks good!',
      },
      {
        id: 2,
        delayMs: 1000,
        percent: 50,
        title: 'Verifying Documents',
        activeSub: 'Inspecting uploaded resume & certificates...',
        doneSub: 'Your documents have been verified successfully.',
      },
      {
        id: 3,
        delayMs: 2200,
        percent: 75,
        title: 'Setting up Your Profile',
        activeSub: 'Creating your student placement profile...',
        doneSub: 'Student profile and dashboard configured.',
      },
      {
        id: 4,
        delayMs: 3400,
        percent: 95,
        title: 'Finalizing Setup',
        activeSub: 'Almost done! Preparing your workspace...',
        doneSub: 'Everything is ready!',
      },
    ],
    completeAtMs: 4500,
  },
  officer: {
    roleLabel: 'Placement Officer Setup',
    title: 'Setting up your Placement Officer Account...',
    completeTitle: 'Institution Workspace Ready!',
    subtitle: 'Please wait while we validate your information and configure your institutional workspace.',
    completeSubtitle: 'Redirecting to your Placement Officer Dashboard...',
    securityNote: 'Your institutional data is protected with institutional-grade security.',
    totalDurationMs: 4400,
    stages: [
      {
        id: 1,
        delayMs: 0,
        percent: 25,
        title: 'Validating Information',
        activeSub: 'Checking officer credentials & campus registry...',
        doneSub: 'All personal and institution details verified!',
      },
      {
        id: 2,
        delayMs: 1000,
        percent: 50,
        title: 'Creating Placement Officer Profile',
        activeSub: 'Configuring officer permissions and contact card...',
        doneSub: 'Officer credentials configured cleanly.',
      },
      {
        id: 3,
        delayMs: 2200,
        percent: 75,
        title: 'Configuring Institution Workspace',
        activeSub: 'Setting up student verification & placement drive portal...',
        doneSub: 'Campus placement drive controls activated.',
      },
      {
        id: 4,
        delayMs: 3400,
        percent: 100,
        title: 'Registration Complete',
        activeSub: 'Finalizing institution setup...',
        doneSub: 'Redirecting to your Placement Officer Dashboard...',
      },
    ],
    completeAtMs: 3400,
  },
  recruiter: {
    roleLabel: 'Recruiter Onboarding',
    title: 'Setting up your Recruiter Profile...',
    completeTitle: 'Registration Complete!',
    subtitle: 'Please wait while we validate your company details and create your employer account.',
    completeSubtitle: 'Redirecting to your Recruiter Dashboard...',
    securityNote: 'Your company data is secure with us. We protect employer confidentiality.',
    totalDurationMs: 4400,
    stages: [
      {
        id: 1,
        delayMs: 0,
        percent: 25,
        title: 'Validating Company Details',
        activeSub: 'Verifying company organization & work domain...',
        doneSub: 'All company details verified successfully!',
      },
      {
        id: 2,
        delayMs: 1000,
        percent: 50,
        title: 'Saving Recruiter Profile',
        activeSub: 'Configuring hiring preferences and domain details...',
        doneSub: 'Hiring preferences and company profile saved.',
      },
      {
        id: 3,
        delayMs: 2200,
        percent: 75,
        title: 'Creating Recruiter Account',
        activeSub: 'Establishing employer portal & credentials...',
        doneSub: 'Dashboard access and employer portal configured.',
      },
      {
        id: 4,
        delayMs: 3400,
        percent: 100,
        title: 'Registration Complete',
        activeSub: 'Finalizing setup...',
        doneSub: 'Redirecting to your Recruiter Dashboard...',
      },
    ],
    completeAtMs: 3400,
  },
};

export function resolveOnboardingStageState(stageId, activeStep, isComplete) {
  if (isComplete || activeStep > stageId) return 'completed';
  if (activeStep === stageId) return 'active';
  return 'pending';
}
