import React from 'react';
import Onboarding3DLoader from '../common/Onboarding3DLoader';

export default function RegistrationProcessingScreen({ onComplete }) {
  return <Onboarding3DLoader role="student" onComplete={onComplete} />;
}
