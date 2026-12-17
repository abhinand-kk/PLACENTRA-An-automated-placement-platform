import React, { useState, useEffect } from 'react';
import { CheckCircle2, ShieldCheck, Sparkles, Check } from 'lucide-react';
import { ONBOARDING_ROLE_PRESETS, resolveOnboardingStageState } from '../../utils/onboardingLoaderHelpers';
import './Onboarding3DLoader.css';

export default function Onboarding3DLoader({ role = 'student', onComplete }) {
  const preset = ONBOARDING_ROLE_PRESETS[role] || ONBOARDING_ROLE_PRESETS.student;
  const [activeStep, setActiveStep] = useState(1);
  const [percent, setPercent] = useState(preset.stages[0]?.percent || 25);
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    const timers = [];

    preset.stages.forEach((stage) => {
      if (stage.delayMs > 0) {
        timers.push(
          setTimeout(() => {
            setActiveStep(stage.id);
            setPercent(stage.percent);
          }, stage.delayMs)
        );
      }
    });

    timers.push(
      setTimeout(() => {
        setIsComplete(true);
        setPercent(100);
        setActiveStep(preset.stages.length + 1);
      }, preset.completeAtMs)
    );

    timers.push(
      setTimeout(() => {
        if (onComplete) {
          onComplete();
        }
      }, preset.totalDurationMs)
    );

    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [onComplete, preset]);

  return (
    <div className="onb3d-wrapper" role="status" aria-live="polite">
      <div className="onb3d-card">
        {/* 3D Isometric Glass Cube & Orbital Rings Stage */}
        <div className="onb3d-hero">
          <div className={`onb3d-ambient-glow ${isComplete ? 'complete' : ''}`} />
          <div className="onb3d-scene" aria-hidden="true">
            <div className={`onb3d-orbit onb3d-orbit-outer ${isComplete ? 'complete' : ''}`} />
            <div className={`onb3d-orbit onb3d-orbit-inner ${isComplete ? 'complete' : ''}`} />

            <div className={`onb3d-cube ${isComplete ? 'complete' : ''}`}>
              <div className="onb3d-face onb3d-front">
                {isComplete ? <Check size={24} strokeWidth={2.8} /> : <span>P</span>}
              </div>
              <div className="onb3d-face onb3d-back">
                {isComplete ? <Check size={24} strokeWidth={2.8} /> : <span>P</span>}
              </div>
              <div className="onb3d-face onb3d-right">
                <CheckCircle2 size={22} />
              </div>
              <div className="onb3d-face onb3d-left">
                <ShieldCheck size={22} />
              </div>
              <div className="onb3d-face onb3d-top" />
              <div className="onb3d-face onb3d-bottom" />
            </div>
          </div>

          <span className="onb3d-role-pill">
            <Sparkles size={13} />
            <span>{preset.roleLabel}</span>
          </span>
        </div>

        {/* Dynamic Heading & Subtitle */}
        <div className="onb3d-heading-block">
          <h2 className={`onb3d-title ${isComplete ? 'complete' : ''}`}>
            {isComplete ? preset.completeTitle : preset.title}
          </h2>
          <p className="onb3d-subtitle">
            {isComplete ? preset.completeSubtitle : preset.subtitle}
          </p>
        </div>

        {/* Stepped Verification Checklist */}
        <div className="onb3d-steps-list">
          {preset.stages.map((stage) => {
            const state = resolveOnboardingStageState(stage.id, activeStep, isComplete);
            return (
              <div key={stage.id} className={`onb3d-step-card ${state}`}>
                <div className={`onb3d-step-icon ${state}`}>
                  {state === 'completed' ? (
                    <CheckCircle2 size={18} />
                  ) : state === 'active' ? (
                    <span className="onb3d-step-spinner" />
                  ) : (
                    <span className="onb3d-step-num">{stage.id}</span>
                  )}
                </div>
                <div className="onb3d-step-text">
                  <div className="onb3d-step-header">
                    <span className="onb3d-step-title">{stage.title}</span>
                    {state === 'completed' && <span className="onb3d-badge-done">Done</span>}
                    {state === 'active' && <span className="onb3d-badge-live">Processing</span>}
                  </div>
                  <div className="onb3d-step-sub">
                    {state === 'completed' ? stage.doneSub : stage.activeSub}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Animated Gradient Progress Bar */}
        <div className="onb3d-progress-wrap">
          <div className="onb3d-progress-track">
            <div
              className={`onb3d-progress-fill ${isComplete ? 'complete' : ''}`}
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="onb3d-percent">{percent}%</span>
        </div>

        {/* Security Assurance Notice */}
        <div className="onb3d-security-footer">
          <ShieldCheck size={16} />
          <span>{preset.securityNote}</span>
        </div>
      </div>
    </div>
  );
}
