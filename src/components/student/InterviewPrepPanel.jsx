import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  RefreshCw,
  AlertTriangle,
  MessageSquare,
  Database,
  History,
  Info,
  Briefcase,
  Lightbulb,
} from 'lucide-react';
import api from '../../services/api';
import {
  INTERVIEW_CATEGORIES,
  INTERVIEW_DIFFICULTIES,
  QUESTION_COUNT_OPTIONS,
  ROLE_SUGGESTIONS,
  deriveInterviewPrepViewState,
  extractInterviewPrepError,
  validateInterviewPrepConfig,
} from '../../utils/interviewPrepHelpers';
import './InterviewPrepPanel.css';

export default function InterviewPrepPanel({ jobs = [], publicJobs = [], isDemoMode = false, embedded = false }) {
  const [selectionMode, setSelectionMode] = useState(jobs.length > 0 || publicJobs.length > 0 ? 'job' : 'manual');
  const [selectedJobValue, setSelectedJobValue] = useState('');
  const [manualRole, setManualRole] = useState('Software Engineer');
  const [categories, setCategories] = useState(['Technical', 'Project-Based', 'HR', 'Behavioural']);
  const [difficulty, setDifficulty] = useState('Medium');
  const [questionCount, setQuestionCount] = useState(8);

  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [loadingSessions, setLoadingSessions] = useState(!isDemoMode);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  // Auto-select first available job when jobs arrive and nothing selected yet
  useEffect(() => {
    if (selectedJobValue) return;
    if (jobs.length > 0) {
      setSelectedJobValue(`job:${jobs[0].id}`);
      setSelectionMode('job');
    } else if (publicJobs.length > 0) {
      setSelectedJobValue(`public:${publicJobs[0].id}`);
      setSelectionMode('job');
    } else {
      setSelectionMode('manual');
    }
  }, [jobs, publicJobs, selectedJobValue]);

  const fetchSavedSessions = useCallback(async () => {
    if (isDemoMode) {
      setLoadingSessions(false);
      return;
    }
    try {
      setLoadingSessions(true);
      const res = await api.get('/api/v1/students/interview-prep/sessions/');
      const list = Array.isArray(res.data?.sessions) ? res.data.sessions : [];
      setSessions(list);
      if (list.length > 0) {
        setActiveSession((curr) => curr || list[0]);
      }
    } catch {
      // Keep UI usable even if session history fetch fails silently
    } finally {
      setLoadingSessions(false);
    }
  }, [isDemoMode]);

  useEffect(() => {
    fetchSavedSessions();
  }, [fetchSavedSessions]);

  const toggleCategory = (cat) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const handleGenerate = async (e) => {
    if (e) e.preventDefault();
    setError('');

    if (isDemoMode) {
      setError('AI Interview Preparation uses your real authenticated profile, resume, and job context on live student accounts.');
      return;
    }

    const validationErr = validateInterviewPrepConfig({
      selectionMode,
      selectedJobValue,
      manualRole,
      categories,
      difficulty,
      questionCount,
    });
    if (validationErr) {
      setError(validationErr);
      return;
    }

    const payload = {
      categories,
      difficulty,
      question_count: Number(questionCount),
    };
    if (selectionMode === 'job' && selectedJobValue) {
      const [kind, rawId] = selectedJobValue.split(':');
      if (kind === 'job') payload.job_id = Number(rawId);
      if (kind === 'public') payload.public_job_id = Number(rawId);
    } else {
      payload.job_role = manualRole.trim();
    }

    try {
      setGenerating(true);
      const res = await api.post('/api/v1/students/interview-prep/generate/', payload);
      const created = res.data;
      setActiveSession(created);
      setSessions((prev) => [created, ...prev.filter((s) => s.id !== created.id)].slice(0, 15));
    } catch (err) {
      setError(extractInterviewPrepError(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleRegenerate = async () => {
    if (!activeSession?.id || isDemoMode) return;
    setError('');
    try {
      setGenerating(true);
      const res = await api.post(`/api/v1/students/interview-prep/sessions/${activeSession.id}/regenerate/`);
      const fresh = res.data;
      setActiveSession(fresh);
      setSessions((prev) => [fresh, ...prev.filter((s) => s.id !== fresh.id)].slice(0, 15));
    } catch (err) {
      setError(extractInterviewPrepError(err));
    } finally {
      setGenerating(false);
    }
  };

  const viewState = deriveInterviewPrepViewState({
    loading: loadingSessions,
    generating,
    error,
    session: activeSession,
  });

  const hasListedJobs = jobs.length > 0 || publicJobs.length > 0;

  return (
    <section className={`dashboard-card-panel interview-prep-panel ${embedded ? 'prep-hub-embedded' : ''}`} aria-labelledby="interview-prep-heading">
      <div className="panel-header ip-header">
        <div className="srs-header-left">
          <div className="srs-title-row">
            <h3 id="interview-prep-heading">AI Interview Preparation</h3>
            <span className="ip-phase-badge">
              <MessageSquare size={13} />
              <span>Personalised Question Generator</span>
            </span>
          </div>
          <p className="ip-subtitle">
            Generates realistic interview questions from your verified profile, projects, resume, and target role.
          </p>
        </div>

        {activeSession && !isDemoMode && (
          <button
            type="button"
            className="ip-regen-btn"
            onClick={handleRegenerate}
            disabled={generating}
          >
            <RefreshCw size={15} className={generating ? 'ip-spin' : ''} />
            <span>{generating ? 'Regenerating...' : 'Regenerate Questions'}</span>
          </button>
        )}
      </div>

      {/* Configuration Controls */}
      <form className="ip-config-box" onSubmit={handleGenerate}>
        <div className="ip-config-row">
          {/* Job vs Manual Role Selection */}
          <div className="ip-field-group ip-target-col">
            <div className="ip-label-row">
              <label>Target Job or Role</label>
              <div className="ip-mode-switch">
                {hasListedJobs && (
                  <button
                    type="button"
                    className={selectionMode === 'job' ? 'active' : ''}
                    onClick={() => setSelectionMode('job')}
                  >
                    Select Open Job
                  </button>
                )}
                <button
                  type="button"
                  className={selectionMode === 'manual' ? 'active' : ''}
                  onClick={() => setSelectionMode('manual')}
                >
                  Enter Role Manually
                </button>
              </div>
            </div>

            {selectionMode === 'job' && hasListedJobs ? (
              <select
                className="ip-select"
                value={selectedJobValue}
                onChange={(e) => setSelectedJobValue(e.target.value)}
                aria-label="Select available job"
              >
                {jobs.length > 0 && (
                  <optgroup label="Campus Placement Jobs">
                    {jobs.map((j) => (
                      <option key={`job-${j.id}`} value={`job:${j.id}`}>
                        {j.job_title} — {j.recruiter_detail?.company_name || 'Partner Company'}
                      </option>
                    ))}
                  </optgroup>
                )}
                {publicJobs.length > 0 && (
                  <optgroup label="Verified Reference Opportunities">
                    {publicJobs.map((pj) => (
                      <option key={`pub-${pj.id}`} value={`public:${pj.id}`}>
                        {pj.job_title} — {pj.company_name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            ) : (
              <div className="ip-manual-role-wrap">
                <input
                  type="text"
                  className="ip-input"
                  value={manualRole}
                  onChange={(e) => setManualRole(e.target.value)}
                  placeholder="e.g. Python Backend Developer, Full-Stack Engineer..."
                  aria-label="Target job role"
                />
                <div className="ip-role-presets">
                  {ROLE_SUGGESTIONS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`ip-preset-chip ${manualRole === preset ? 'active' : ''}`}
                      onClick={() => setManualRole(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Difficulty & Question Count */}
          <div className="ip-controls-side">
            <div className="ip-field-group">
              <label>Difficulty</label>
              <div className="ip-pill-group">
                {INTERVIEW_DIFFICULTIES.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className={`ip-pill-btn ${difficulty === lvl ? 'active' : ''}`}
                    onClick={() => setDifficulty(lvl)}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="ip-field-group">
              <label htmlFor="ip-question-count">Number of Questions</label>
              <select
                id="ip-question-count"
                className="ip-select"
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
              >
                {QUESTION_COUNT_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n} Questions
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Category Multi-Select + Generate Action */}
        <div className="ip-bottom-controls">
          <div className="ip-field-group">
            <label>Interview Categories</label>
            <div className="ip-pill-group">
              {INTERVIEW_CATEGORIES.map((cat) => {
                const selected = categories.includes(cat);
                const catSlug = cat.toLowerCase().replace(/[^a-z]/g, '');
                return (
                  <button
                    key={cat}
                    type="button"
                    className={`ip-cat-btn cat-${catSlug} ${selected ? 'active' : ''}`}
                    onClick={() => toggleCategory(cat)}
                    aria-pressed={selected}
                  >
                    {selected ? '✓ ' : '+ '}
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <button type="submit" className="ip-generate-btn" disabled={generating}>
            <Sparkles size={16} />
            <span>{generating ? 'Generating Questions...' : 'Generate Questions'}</span>
          </button>
        </div>
      </form>

      {/* Recent Saved Sessions Switcher */}
      {sessions.length > 0 && !isDemoMode && (
        <div className="ip-history-bar">
          <span className="ip-history-label">
            <History size={14} />
            <span>Recent Sessions:</span>
          </span>
          <div className="ip-history-pills">
            {sessions.slice(0, 5).map((sess) => (
              <button
                key={sess.id}
                type="button"
                className={`ip-history-pill ${activeSession?.id === sess.id ? 'active' : ''}`}
                onClick={() => {
                  setError('');
                  setActiveSession(sess);
                }}
              >
                <span>{sess.selected_job_role}</span>
                <span className="ip-hist-meta">({sess.difficulty})</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* States */}
      {viewState === 'loading' && (
        <div className="ip-state-box">
          <div className="ip-spinner" />
          <p>Loading your recent interview preparation sessions...</p>
        </div>
      )}

      {viewState === 'generating' && (
        <div className="ip-state-box">
          <div className="ip-spinner" />
          <p className="ip-state-strong">Crafting your personalised interview questions...</p>
          <span>Aligning with your verified skills, education, projects, and selected role.</span>
        </div>
      )}

      {viewState === 'error' && (
        <div className="ip-error-banner" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
          {!isDemoMode && (
            <button type="button" className="ip-retry-btn" onClick={() => handleGenerate()}>
              Retry
            </button>
          )}
        </div>
      )}

      {viewState === 'empty' && (
        <div className="ip-empty-state">
          <Briefcase size={30} color="#64748B" />
          <h4>Ready When You Are</h4>
          <p>
            Select a job posting or target role above, choose your preferred categories and difficulty, and click{' '}
            <strong>Generate Questions</strong> to build your practice set.
          </p>
        </div>
      )}

      {viewState === 'ready' && activeSession && (
        <div className="ip-results-wrap">
          {/* Source & Personalisation Notices */}
          <div className="ip-session-meta-bar">
            <div className="ip-session-title">
              <strong>{activeSession.selected_job_role}</strong>
              <span className="ip-meta-sep">•</span>
              <span>{activeSession.question_count} Questions</span>
              <span className="ip-meta-sep">•</span>
              <span>{activeSession.difficulty}</span>
            </div>

            {activeSession.generation_source === 'fallback' ? (
              <span className="ip-source-badge fallback">
                <Database size={13} />
                <span>Fallback Question Bank</span>
              </span>
            ) : (
              <span className="ip-source-badge gemini">
                <Sparkles size={13} />
                <span>Gemini AI ({activeSession.model_name || 'Configured Model'})</span>
              </span>
            )}
          </div>

          {activeSession.generation_source === 'fallback' && (
            <div className="ip-notice-banner fallback">
              <Info size={16} />
              <div>
                <strong>Curated Question Bank Used:</strong>{' '}
                {activeSession.fallback_reason ||
                  'Gemini AI is currently unavailable, so questions were selected from PLACENTRA’s curated question bank.'}
              </div>
            </div>
          )}

          {activeSession.personalisation_summary?.summary_text && (
            <div
              className={`ip-notice-banner ${
                activeSession.personalisation_summary.is_limited ? 'limited' : 'personalised'
              }`}
            >
              <Info size={16} />
              <div>{activeSession.personalisation_summary.summary_text}</div>
            </div>
          )}

          {/* Question Cards */}
          <div className="ip-question-list">
            {activeSession.questions.map((q, idx) => (
              <article key={q.question_id || idx} className="ip-question-card">
                <div className="ip-q-top">
                  <span className="ip-q-number">Q{idx + 1}</span>
                  <div className="ip-q-badges">
                    <span className={`ip-cat-pill cat-${(q.category || '').toLowerCase().replace(/[^a-z]/g, '')}`}>
                      {q.category}
                    </span>
                    <span className={`ip-diff-pill diff-${(q.difficulty || '').toLowerCase()}`}>
                      {q.difficulty}
                    </span>
                    {q.related_skill && q.related_skill !== 'General' && (
                      <span className="ip-skill-pill">{q.related_skill}</span>
                    )}
                  </div>
                </div>
                <p className="ip-q-text">{q.question_text}</p>
                {q.context && (
                  <p className="ip-q-context">
                    <Lightbulb size={13} color="#D97706" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      <strong>Tip:</strong> {q.context}
                    </span>
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
