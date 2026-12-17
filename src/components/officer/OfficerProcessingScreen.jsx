import React from 'react';
import Onboarding3DLoader from '../common/Onboarding3DLoader';

export default function OfficerProcessingScreen({ onComplete }) {
  return <Onboarding3DLoader role="officer" onComplete={onComplete} />;
}
