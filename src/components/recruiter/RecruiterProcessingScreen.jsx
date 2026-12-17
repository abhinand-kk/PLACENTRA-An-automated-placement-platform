import React from 'react';
import Onboarding3DLoader from '../common/Onboarding3DLoader';

export default function RecruiterProcessingScreen({ onComplete }) {
  return <Onboarding3DLoader role="recruiter" onComplete={onComplete} />;
}
