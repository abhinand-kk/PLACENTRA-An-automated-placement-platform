import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  MessageSquare,
  Award,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import api from '../../services/api';
import SmartResumeScore from './SmartResumeScore';
import InterviewPrepPanel from './InterviewPrepPanel';
import AptitudePracticePanel from './AptitudePracticePanel';
import { PREP_HUB_TABS, buildPrepHubBadges } from '../../utils/prepHubHelpers';
import './AICareerPrepHub.css';

const TAB_ICONS = {
  resume: Sparkles,
  interview: MessageSquare,
  aptitude: Award,
};

export default function AICareerPrepHub({
  jobs = [],
  publicJobs = [],
  isDemoMode = false,
  onGoToProfileEdit,
}) {
  // Collapsed cleanly by default on initial dashboard load / reload
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [activeTab, setActiveTab] = useState('resume');

  const [badges, setBadges] = useState({
    resume: 'Ready',
    interview: 'Generator',
    aptitude: 'Practice',
  });

  useEffect(() => {
    if (isDemoMode) return undefined;
    let active = true;

    async function preloadHubMetrics() {
      const [resumeRes, sessionsRes, aptRes] = await Promise.allSettled([
        api.get('/api/v1/students/resume/score/'),
        api.get('/api/v1/students/interview-prep/sessions/'),
        api.get('/api/v1/students/aptitude/summary/'),
      ]);
      if (!active) return;

      const resumeMeta = resumeRes.status === 'fulfilled' ? resumeRes.value.data : null;
      const sessionsCount =
        sessionsRes.status === 'fulfilled' && Array.isArray(sessionsRes.value.data?.sessions)
          ? sessionsRes.value.data.sessions.length
          : 0;
      const aptitudeSummary = aptRes.status === 'fulfilled' ? aptRes.value.data : null;

      setBadges(buildPrepHubBadges({ resumeMeta, sessionsCount, aptitudeSummary }));
    }

    preloadHubMetrics();
    return () => {
      active = false;
    };
  }, [isDemoMode]);

  const handleOpenTab = (tabId) => {
    setActiveTab(tabId);
    setHasOpened(true);
    setIsExpanded(true);
  };

  const handleToggleHub = () => {
    setIsExpanded((prev) => {
      const next = !prev;
      if (next) setHasOpened(true);
      return next;
    });
  };

  return (
    <section className="dashboard-card-panel prep-hub-card" aria-labelledby="prep-hub-heading">
      {/* Compact Header Bar (Always Visible) */}
      <div className="prep-hub-top">
        <div className="prep-hub-brand">
          <div className="prep-hub-title-row">
            <h3 id="prep-hub-heading">AI Career &amp; Placement Prep Hub</h3>
            <span className="prep-hub-pill">3 Preparation Tools</span>
          </div>
          <p className="prep-hub-subtitle">
            Resume quality analysis, personalised interview question sets, and timed aptitude practice in one workspace.
          </p>
        </div>

        <button
          type="button"
          className="prep-hub-toggle-btn"
          onClick={handleToggleHub}
          aria-expanded={isExpanded}
        >
          <span>{isExpanded ? 'Collapse Hub' : 'Open Prep Tools'}</span>
          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {/* Unified Tab / Quick-Launch Strip */}
      <div className="prep-hub-tabs-row" role="tablist" aria-label="AI Career Prep Tools">
        {PREP_HUB_TABS.map((tab) => {
          const Icon = TAB_ICONS[tab.id] || Sparkles;
          const isActive = isExpanded && activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`prep-hub-tab-btn ${isActive ? 'active' : ''}`}
              onClick={() => handleOpenTab(tab.id)}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
              <span className="prep-hub-tab-badge">{badges[tab.id]}</span>
            </button>
          );
        })}
      </div>

      {/* Lazy-Mounted & Preserved Tab Panels */}
      {hasOpened && (
        <div className="prep-hub-body" hidden={!isExpanded}>
          <div role="tabpanel" hidden={activeTab !== 'resume'}>
            <SmartResumeScore
              isDemoMode={isDemoMode}
              onGoToProfileEdit={onGoToProfileEdit}
              embedded
            />
          </div>

          <div role="tabpanel" hidden={activeTab !== 'interview'}>
            <InterviewPrepPanel
              jobs={jobs}
              publicJobs={publicJobs}
              isDemoMode={isDemoMode}
              embedded
            />
          </div>

          <div role="tabpanel" hidden={activeTab !== 'aptitude'}>
            <AptitudePracticePanel
              isDemoMode={isDemoMode}
              embedded
            />
          </div>
        </div>
      )}
    </section>
  );
}
