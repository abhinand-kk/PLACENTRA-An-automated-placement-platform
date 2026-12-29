import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Play,
  Target,
  History,
  BookOpen,
  RotateCcw,
  Award,
  XCircle,
  FileCheck,
} from 'lucide-react';
import api from '../../services/api';
import {
  APTITUDE_CATEGORIES,
  APTITUDE_DIFFICULTIES,
  APTITUDE_QUESTION_COUNTS,
  deriveAptitudeViewState,
  extractAptitudeError,
  formatCountdown,
  getScoreTier,
  validateAptitudeConfig,
} from '../../utils/aptitudeHelpers';
import './AptitudePracticePanel.css';

export default function AptitudePracticePanel({ isDemoMode = false, embedded = false }) {
  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(!isDemoMode);

  // Test Config States
  const [mode, setMode] = useState('practice');
  const [categories, setCategories] = useState(['Quantitative', 'Logical', 'Verbal', 'Technical']);
  const [difficulty, setDifficulty] = useState('Mixed');
  const [questionCount, setQuestionCount] = useState(10);

  // Active Attempt & Runner States
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [reviewFilter, setReviewFilter] = useState('all');

  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const autoSubmitFiredRef = useRef(false);
  const elapsedRef = useRef(0);

  const fetchSummary = useCallback(async () => {
    if (isDemoMode) {
      setLoadingSummary(false);
      return;
    }
    try {
      setLoadingSummary(true);
      const res = await api.get('/api/v1/students/aptitude/summary/');
      setSummary(res.data || null);
    } catch {
      // Keep setup usable even if summary preload fails silently
    } finally {
      setLoadingSummary(false);
    }
  }, [isDemoMode]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleSubmitAttempt = useCallback(
    async (explicitAttemptId) => {
      const targetId = explicitAttemptId || activeAttempt?.id;
      if (!targetId || submitting || isDemoMode) return;
      setError('');
      try {
        setSubmitting(true);
        const res = await api.post(`/api/v1/students/aptitude/attempts/${targetId}/submit/`, {
          answers,
          duration_seconds: elapsedRef.current,
        });
        setActiveAttempt(res.data);
        setReviewFilter('all');
        fetchSummary();
      } catch (err) {
        setError(extractAptitudeError(err));
      } finally {
        setSubmitting(false);
      }
    },
    [activeAttempt?.id, answers, fetchSummary, isDemoMode, submitting]
  );

  // Countdown Timer when an attempt is in progress
  useEffect(() => {
    if (activeAttempt?.status !== 'in_progress') return undefined;
    const intervalId = setInterval(() => {
      elapsedRef.current += 1;
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(intervalId);
          if (!autoSubmitFiredRef.current) {
            autoSubmitFiredRef.current = true;
            handleSubmitAttempt(activeAttempt.id);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(intervalId);
  }, [activeAttempt?.id, activeAttempt?.status, handleSubmitAttempt]);

  const toggleCategory = (cat) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const launchTest = async (customOverride = null) => {
    setError('');
    if (isDemoMode) {
      setError('Aptitude tests use live server-side grading and progress tracking on authenticated student accounts.');
      return;
    }

    const cfg = customOverride || {
      mode,
      categories,
      difficulty,
      questionCount,
    };

    const validationErr = validateAptitudeConfig(cfg);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    try {
      setStarting(true);
      const res = await api.post('/api/v1/students/aptitude/start/', {
        mode: cfg.mode,
        categories: cfg.mode === 'mock' ? APTITUDE_CATEGORIES : cfg.categories,
        difficulty: cfg.difficulty,
        question_count: Number(cfg.questionCount),
        target_topics: cfg.targetTopics || [],
      });
      const attempt = res.data;
      setActiveAttempt(attempt);
      setAnswers({});
      setCurrentIdx(0);
      elapsedRef.current = 0;
      autoSubmitFiredRef.current = false;
      setRemainingSeconds(Number(attempt.time_limit_seconds) || 600);
    } catch (err) {
      setError(extractAptitudeError(err));
    } finally {
      setStarting(false);
    }
  };

  const handleLoadPastAttempt = async (attemptId) => {
    if (!attemptId || isDemoMode) return;
    setError('');
    try {
      setLoadingSummary(true);
      const res = await api.get(`/api/v1/students/aptitude/attempts/${attemptId}/`);
      setActiveAttempt(res.data);
      setReviewFilter('all');
    } catch (err) {
      setError(extractAptitudeError(err));
    } finally {
      setLoadingSummary(false);
    }
  };

  const viewState = deriveAptitudeViewState({
    loading: loadingSummary,
    starting,
    submitting,
    error,
    activeAttempt,
  });

  const questions = activeAttempt?.questions || [];
  const currentQuestion = questions[currentIdx] || null;
  const answeredCount = Object.values(answers).filter(Boolean).length;
  const weakTopics = summary?.weak_topics || [];
  const recentAttempts = summary?.recent_attempts || [];

  const filteredReviewQuestions = questions.filter((q) => {
    if (reviewFilter === 'incorrect') return !q.is_correct && !q.is_skipped;
    if (reviewFilter === 'correct') return q.is_correct;
    return true;
  });

  return (
    <section className={`dashboard-card-panel aptitude-panel ${embedded ? 'prep-hub-embedded' : ''}`} aria-labelledby="aptitude-heading">
      <div className="panel-header apt-header">
        <div className="srs-header-left">
          <div className="srs-title-row">
            <h3 id="aptitude-heading">Aptitude Practice & Improvement</h3>
            <span className="apt-badge">
              <Award size={12} />
              <span>Timed Assessment & Analytics</span>
            </span>
          </div>
          <p className="apt-subtitle">
            Attend placement aptitude tests, track topic accuracy, and target weak areas systematically.
          </p>
        </div>

        {(viewState === 'review' || viewState === 'taking') && activeAttempt && (
          <button
            type="button"
            className="apt-secondary-btn"
            onClick={() => {
              setActiveAttempt(null);
              setError('');
            }}
            disabled={submitting}
          >
            <RotateCcw size={14} />
            <span>{viewState === 'taking' ? 'Exit Test' : 'Back to Practice Setup'}</span>
          </button>
        )}
      </div>

      {/* Cumulative KPI Strip */}
      {summary && !isDemoMode && viewState !== 'taking' && (
        <div className="apt-stats-grid">
          <div className="apt-stat-card">
            <div className="apt-stat-icon tone-green">
              <FileCheck size={18} />
            </div>
            <div className="apt-stat-body">
              <span className="apt-stat-label">Tests Completed</span>
              <span className="apt-stat-value">{summary.tests_completed ?? 0}</span>
              <span className="apt-stat-caption">Campus aptitude test</span>
            </div>
          </div>
          <div className="apt-stat-card">
            <div className="apt-stat-icon tone-blue">
              <Target size={18} />
            </div>
            <div className="apt-stat-body">
              <span className="apt-stat-label">Average Accuracy</span>
              <span className="apt-stat-value">{summary.average_accuracy ?? 0}%</span>
              <span className="apt-stat-caption">Based on completed tests</span>
            </div>
          </div>
          <div className="apt-stat-card">
            <div className="apt-stat-icon tone-purple">
              <Award size={18} />
            </div>
            <div className="apt-stat-body">
              <span className="apt-stat-label">Best Score</span>
              <span className="apt-stat-value">{summary.best_accuracy ?? 0}%</span>
              <span className="apt-stat-caption">Highest practice performance</span>
            </div>
          </div>
          <div className="apt-stat-card">
            <div className="apt-stat-icon tone-amber">
              <AlertTriangle size={18} />
            </div>
            <div className="apt-stat-body">
              <span className="apt-stat-label">Weak Topics (&lt;60%)</span>
              <span className="apt-stat-value">{weakTopics.length}</span>
              <span className="apt-stat-caption">Topics needing improvement</span>
            </div>
          </div>
        </div>
      )}

      {/* Weak Topics Highlight & Quick Practice Button */}
      {weakTopics.length > 0 && viewState === 'setup' && !isDemoMode && (
        <div className="apt-weak-banner">
          <div className="apt-weak-info">
            <span className="apt-weak-title">
              <Target size={15} />
              <span>Focus Areas Identified from Previous Tests</span>
            </span>
            <div className="apt-weak-pills">
              {weakTopics.slice(0, 5).map((wt) => (
                <span key={wt.topic} className="apt-weak-chip">
                  {wt.topic} ({wt.accuracy_percentage}%)
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="apt-drill-btn"
            disabled={starting}
            onClick={() =>
              launchTest({
                mode: 'weak_topics',
                categories: APTITUDE_CATEGORIES,
                difficulty: 'Mixed',
                questionCount: Math.min(10, Math.max(5, weakTopics.length * 2)),
                targetTopics: weakTopics.map((w) => w.topic),
              })
            }
          >
            <Target size={15} />
            <span>Practice Weak Topics</span>
          </button>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="srs-error-banner" role="alert">
          <div className="srs-error-content">
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
          <button
            type="button"
            className="srs-retry-btn"
            onClick={() => setError('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Setup View */}
      {viewState === 'setup' && (
        <>
          <form
            className="apt-setup-box"
            onSubmit={(e) => {
              e.preventDefault();
              launchTest();
            }}
          >
            <div className="apt-row-2">
              <div className="apt-field">
                <label>Test Mode</label>
                <div className="apt-pill-group">
                  <button
                    type="button"
                    className={`apt-pill-btn ${mode === 'practice' ? 'active' : ''}`}
                    onClick={() => setMode('practice')}
                  >
                    Topic Practice
                  </button>
                  <button
                    type="button"
                    className={`apt-pill-btn ${mode === 'mock' ? 'active' : ''}`}
                    onClick={() => setMode('mock')}
                  >
                    Full Mixed Mock
                  </button>
                </div>
              </div>

              <div className="apt-field">
                <label>Difficulty</label>
                <div className="apt-pill-group">
                  {APTITUDE_DIFFICULTIES.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`apt-pill-btn ${difficulty === lvl ? 'active' : ''}`}
                      onClick={() => setDifficulty(lvl)}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="apt-field">
                <label htmlFor="apt-question-count">Question Count</label>
                <select
                  id="apt-question-count"
                  className="apt-select"
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                >
                  {APTITUDE_QUESTION_COUNTS.map((cnt) => (
                    <option key={cnt} value={cnt}>
                      {cnt} Questions ({Math.round((cnt * 90) / 60)} mins)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="apt-bottom-bar">
              <div className="apt-field">
                <label>Aptitude Sections</label>
                <div className="apt-pill-group">
                  {APTITUDE_CATEGORIES.map((cat) => {
                    const selected = mode === 'mock' || categories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        disabled={mode === 'mock'}
                        className={`apt-cat-btn ${selected ? 'active' : ''}`}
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

              <button type="submit" className="apt-start-btn" disabled={starting}>
                <Play size={16} />
                <span>{starting ? 'Preparing Test...' : 'Start Aptitude Test'}</span>
              </button>
            </div>
          </form>

          {recentAttempts.length > 0 && !isDemoMode && (
            <div className="apt-history-bar">
              <span className="apt-history-label">
                <History size={14} />
                <span>Recent Attempts:</span>
              </span>
              {recentAttempts.slice(0, 6).map((att) => (
                <button
                  key={att.id}
                  type="button"
                  className="apt-history-pill"
                  onClick={() => handleLoadPastAttempt(att.id)}
                >
                  {att.mode === 'weak_topics' ? 'Weak Drill' : att.mode === 'mock' ? 'Mock' : 'Practice'} —{' '}
                  {att.accuracy_percentage}% ({att.score_obtained}/{att.total_questions})
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Loading / Preparing State */}
      {(viewState === 'loading' || viewState === 'starting' || viewState === 'submitting') && (
        <div className="srs-loading-box">
          <div className="srs-spinner" aria-hidden="true" />
          <div>
            <strong>
              {viewState === 'submitting'
                ? 'Grading your responses...'
                : viewState === 'starting'
                ? 'Preparing your aptitude questions...'
                : 'Loading aptitude analytics...'}
            </strong>
            <p className="srs-muted-text">Please wait a moment.</p>
          </div>
        </div>
      )}

      {/* Active Timed Test Runner */}
      {viewState === 'taking' && currentQuestion && (
        <div className="apt-runner">
          <div className="apt-runner-topbar">
            <div>
              <strong>
                Question {currentIdx + 1} of {questions.length}
              </strong>
              <span style={{ marginLeft: '12px', fontSize: '12.5px', opacity: 0.85 }}>
                Answered: {answeredCount}/{questions.length}
              </span>
            </div>
            <div className={`apt-timer-pill ${remainingSeconds <= 60 ? 'urgent' : ''}`}>
              <Clock size={14} />
              <span>{formatCountdown(remainingSeconds)}</span>
            </div>
          </div>

          <div className="apt-nav-dots" aria-label="Question navigator">
            {questions.map((q, idx) => {
              const isAnswered = Boolean(answers[String(q.id)]);
              return (
                <button
                  key={q.id}
                  type="button"
                  className={`apt-nav-dot ${idx === currentIdx ? 'current' : isAnswered ? 'answered' : ''}`}
                  onClick={() => setCurrentIdx(idx)}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="apt-question-card">
            <div className="apt-q-meta">
              <span className="apt-tag">{currentQuestion.category}</span>
              <span className="apt-tag topic">{currentQuestion.topic}</span>
              <span className="apt-tag diff">{currentQuestion.difficulty}</span>
            </div>

            <p className="apt-q-text">{currentQuestion.question_text}</p>

            <div className="apt-options-list">
              {['A', 'B', 'C', 'D'].map((optKey) => {
                const chosen = answers[String(currentQuestion.id)] === optKey;
                return (
                  <button
                    key={optKey}
                    type="button"
                    className={`apt-option-btn ${chosen ? 'selected' : ''}`}
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [String(currentQuestion.id)]: optKey }))
                    }
                  >
                    <span className="apt-option-key">{optKey}</span>
                    <span>{currentQuestion.options[optKey]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="apt-runner-footer">
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="apt-secondary-btn"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="apt-secondary-btn"
                disabled={currentIdx >= questions.length - 1}
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
              >
                Next
              </button>
            </div>

            <button
              type="button"
              className="apt-start-btn"
              disabled={submitting}
              onClick={() => handleSubmitAttempt(activeAttempt.id)}
            >
              <CheckCircle2 size={16} />
              <span>{submitting ? 'Submitting...' : 'Submit Test'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Score & Improvement Review */}
      {viewState === 'review' && activeAttempt && (
        <div className="apt-review-wrap">
          {(() => {
            const tier = getScoreTier(activeAttempt.accuracy_percentage);
            return (
              <div className="apt-score-hero">
                <div>
                  <div style={{ fontSize: '12px', opacity: 0.8, textTransform: 'uppercase', fontWeight: 700 }}>
                    Assessment Result ({activeAttempt.difficulty})
                  </div>
                  <div className="apt-score-pct">
                    {activeAttempt.accuracy_percentage}%{' '}
                    <span style={{ fontSize: '15px', fontWeight: 600, opacity: 0.85 }}>
                      ({activeAttempt.score_obtained} / {activeAttempt.total_questions} Correct)
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span className={`apt-tier-pill ${tier.tone}`}>{tier.label}</span>
                  {(activeAttempt.weak_topics || []).length > 0 && (
                    <button
                      type="button"
                      className="apt-drill-btn"
                      onClick={() =>
                        launchTest({
                          mode: 'weak_topics',
                          categories: APTITUDE_CATEGORIES,
                          difficulty: 'Mixed',
                          questionCount: Math.min(10, Math.max(5, activeAttempt.weak_topics.length * 2)),
                          targetTopics: activeAttempt.weak_topics,
                        })
                      }
                    >
                      <Target size={14} />
                      <span>Improve Weak Topics</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="apt-breakdown-grid">
            <div className="apt-subcard">
              <h4>Topic-Wise Accuracy</h4>
              {(activeAttempt.topic_breakdown || []).map((tb) => (
                <div key={tb.topic} className="apt-topic-row">
                  <div className="apt-topic-head">
                    <span>
                      {tb.topic} ({tb.category})
                    </span>
                    <span>
                      {tb.correct}/{tb.total} ({tb.accuracy_percentage}%)
                    </span>
                  </div>
                  <div className="apt-bar-track">
                    <div
                      className={`apt-bar-fill ${tb.is_weak ? 'weak' : ''}`}
                      style={{ width: `${Math.min(100, Math.max(4, tb.accuracy_percentage))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="apt-subcard">
              <h4>Improvement Action Plan</h4>
              {(activeAttempt.improvement_plan || []).map((item, idx) => (
                <div key={`${item.topic}-${idx}`} className="apt-tip-item">
                  <strong>{item.topic}</strong> ({item.current_accuracy}%): {item.recommendation}
                </div>
              ))}
            </div>
          </div>

          <div className="apt-bottom-bar" style={{ alignItems: 'center' }}>
            <h4 style={{ margin: 0, fontSize: '14.5px', color: '#0A192F', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <BookOpen size={15} />
              <span>Answer Key & Step-by-Step Explanations</span>
            </h4>
            <div className="apt-pill-group">
              {[
                { id: 'all', label: `All (${questions.length})` },
                { id: 'incorrect', label: 'Incorrect Only' },
                { id: 'correct', label: 'Correct Only' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`apt-pill-btn ${reviewFilter === f.id ? 'active' : ''}`}
                  onClick={() => setReviewFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {filteredReviewQuestions.map((q, idx) => {
              const cardClass = q.is_correct ? 'correct' : q.is_skipped ? 'skipped' : 'incorrect';
              return (
                <div key={q.id} className={`apt-review-card ${cardClass}`}>
                  <div className="apt-q-meta">
                    <strong style={{ fontSize: '13px', color: '#0A192F' }}>#{idx + 1}</strong>
                    <span className="apt-tag">{q.category}</span>
                    <span className="apt-tag topic">{q.topic}</span>
                    <span style={{ marginLeft: 'auto', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px', color: q.is_correct ? '#059669' : q.is_skipped ? '#64748B' : '#DC2626' }}>
                      {q.is_correct ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                      {q.is_correct ? 'Correct' : q.is_skipped ? 'Skipped' : 'Incorrect'}
                    </span>
                  </div>

                  <p className="apt-q-text" style={{ fontSize: '14px' }}>
                    {q.question_text}
                  </p>

                  <div style={{ fontSize: '12.5px', color: '#475569', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                    <span>
                      <strong>Your Answer:</strong>{' '}
                      {q.selected_option ? `${q.selected_option}) ${q.options[q.selected_option]}` : 'Not answered'}
                    </span>
                    <span style={{ color: '#047857' }}>
                      <strong>Correct Answer:</strong> {q.correct_option}) {q.options[q.correct_option]}
                    </span>
                  </div>

                  <div className="apt-explanation-box">
                    <strong>Explanation:</strong> {q.explanation}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
