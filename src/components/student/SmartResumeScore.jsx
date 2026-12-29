import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  FolderGit2,
  GraduationCap,
  History,
  Lightbulb,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import api from '../../services/api';
import {
  CATEGORY_FALLBACK_META,
  CATEGORY_ORDER,
  deriveResumeScoreViewState,
  extractResumeScoreError,
  formatAnalyzedTimestamp,
  getScoreTier,
} from '../../utils/resumeScoreHelpers';
import './SmartResumeScore.css';

export default function SmartResumeScore({ isDemoMode = false, onGoToProfileEdit, embedded = false }) {
  const [loadingInitial, setLoadingInitial] = useState(!isDemoMode);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [scoreMeta, setScoreMeta] = useState(null);
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  const fetchScoreState = useCallback(async () => {
    if (isDemoMode) return;
    setLoadingInitial(true);
    setError('');
    try {
      const [latestRes, historyRes] = await Promise.all([
        api.get('/api/v1/students/resume/score/'),
        api.get('/api/v1/students/resume/score/history/'),
      ]);
      setScoreMeta(latestRes.data);
      setHistory(Array.isArray(historyRes.data?.results) ? historyRes.data.results : []);
    } catch (err) {
      setError(extractResumeScoreError(err));
    } finally {
      setLoadingInitial(false);
    }
  }, [isDemoMode]);

  useEffect(() => {
    fetchScoreState();
  }, [fetchScoreState]);

  const handleAnalyze = async (force = false) => {
    if (isDemoMode || analyzing) return;
    setAnalyzing(true);
    setError('');
    setStatusNotice('');

    try {
      const res = await api.post(
        '/api/v1/students/resume/analyze/',
        { force },
        { timeout: 45000 }
      );
      const returnedAnalysis = res.data?.analysis;
      setScoreMeta((prev) => ({
        ...(prev || {}),
        analysis: returnedAnalysis,
        has_uploaded_resume: true,
        resume_file_name: returnedAnalysis?.resume_file_name || prev?.resume_file_name,
        is_outdated: false,
        in_progress: false,
      }));
      if (res.data?.cached) {
        setStatusNotice('Showing your existing analysis because your uploaded PDF resume has not changed.');
      } else {
        setStatusNotice('Resume analysis completed and saved.');
      }
      try {
        const historyRes = await api.get('/api/v1/students/resume/score/history/');
        setHistory(Array.isArray(historyRes.data?.results) ? historyRes.data.results : []);
      } catch {
        // Non-blocking refresh for history
      }
    } catch (err) {
      setError(extractResumeScoreError(err));
    } finally {
      setAnalyzing(false);
    }
  };

  if (isDemoMode) {
    return (
      <section className={`dashboard-card-panel smart-resume-panel ${embedded ? 'prep-hub-embedded' : ''}`} aria-label="Smart Resume Score">
        <div className="panel-header">
          <div className="srs-header-left">
            <div className="srs-title-row">
              <h3>Smart Resume Score</h3>
              <span className="srs-phase-badge">
                <Sparkles size={13} />
                <span>AI Resume Quality Indicator</span>
              </span>
            </div>
            <p className="panel-subtitle">
              Sign in as a student and upload a PDF resume to run live AI-assisted resume quality scoring.
            </p>
          </div>
        </div>
        <div className="srs-banner srs-banner-info">
          <div className="srs-banner-main">
            <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>
              Smart Resume Score requires an authenticated student account with an uploaded PDF resume and does not fabricate demo AI scores.
            </span>
          </div>
        </div>
      </section>
    );
  }

  const view = deriveResumeScoreViewState({
    loadingInitial,
    analyzing,
    error,
    scoreMeta,
  });
  const analysis = scoreMeta?.analysis || null;
  const tier = analysis ? getScoreTier(analysis.overall_score) : null;

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const pct = analysis ? Math.max(0, Math.min(100, Number(analysis.overall_score) || 0)) : 0;
  const dashOffset = circumference - (pct / 100) * circumference;

  const categoryScores = analysis?.category_scores || {};
  const extracted = analysis?.extracted_data || {};
  const skills = Array.isArray(extracted.skills) ? extracted.skills : [];
  const educationList = Array.isArray(extracted.education) ? extracted.education : [];
  const projectsList = Array.isArray(extracted.projects) ? extracted.projects : [];
  const experienceList = Array.isArray(extracted.experience) ? extracted.experience : [];
  const strengths = Array.isArray(analysis?.strengths) ? analysis.strengths : [];
  const weaknesses = Array.isArray(analysis?.weaknesses) ? analysis.weaknesses : [];
  const suggestions = Array.isArray(analysis?.improvement_suggestions) ? analysis.improvement_suggestions : [];

  return (
    <section className={`dashboard-card-panel smart-resume-panel ${embedded ? 'prep-hub-embedded' : ''}`} aria-label="Smart Resume Score">
      {/* Header */}
      <div className="panel-header" style={{ flexWrap: 'wrap', gap: '14px' }}>
        <div className="srs-header-left">
          <div className="srs-title-row">
            <h3>Smart Resume Score</h3>
            <span className="srs-phase-badge">
              <Sparkles size={13} />
              <span>AI Resume Quality Check</span>
            </span>
          </div>
          <p className="panel-subtitle">
            Evaluates your uploaded PDF resume across skills, projects, education, structure, and readiness.
          </p>
        </div>

        <div className="srs-header-actions">
          {history.length > 1 && !loadingInitial && (
            <button
              type="button"
              className="srs-secondary-btn"
              onClick={() => setShowHistory((prev) => !prev)}
            >
              <History size={15} />
              <span>{showHistory ? 'Hide History' : `History (${history.length})`}</span>
            </button>
          )}

          {scoreMeta?.has_uploaded_resume ? (
            <button
              type="button"
              className="srs-analyze-btn"
              disabled={!view.canAnalyze || analyzing}
              onClick={() => handleAnalyze(Boolean(analysis && !scoreMeta?.is_outdated))}
            >
              {analyzing ? <RefreshCw size={16} className="spin-gear-icon" /> : <Sparkles size={16} />}
              <span>{view.buttonLabel}</span>
            </button>
          ) : (
            !loadingInitial && (
              <button
                type="button"
                className="srs-analyze-btn"
                onClick={onGoToProfileEdit}
              >
                <Upload size={16} />
                <span>Upload PDF Resume</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Notices & Errors */}
      {error && (
        <div className="srs-banner srs-banner-error" role="alert">
          <div className="srs-banner-main">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{error}</span>
          </div>
          {scoreMeta?.has_uploaded_resume && !analyzing && (
            <button
              type="button"
              className="srs-secondary-btn"
              style={{ padding: '5px 10px', fontSize: '12px' }}
              onClick={() => handleAnalyze(true)}
            >
              Retry
            </button>
          )}
        </div>
      )}

      {statusNotice && !error && (
        <div className="srs-banner srs-banner-info">
          <div className="srs-banner-main">
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{statusNotice}</span>
          </div>
        </div>
      )}

      {scoreMeta?.is_outdated && analysis && !analyzing && (
        <div className="srs-banner srs-banner-warn">
          <div className="srs-banner-main">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>
              Your uploaded resume changed since the last analysis. Click <strong>Analyse Updated Resume</strong> to refresh your score.
            </span>
          </div>
        </div>
      )}

      {/* Loading / Analysing / Empty States */}
      {view.viewState === 'loading' && (
        <div className="srs-loading-box">
          <Sparkles size={26} className="spin-gear-icon" color="#10B981" />
          <div className="srs-loading-title">Loading Smart Resume Score...</div>
        </div>
      )}

      {view.viewState === 'analyzing' && (
        <div className="srs-loading-box">
          <RefreshCw size={28} className="spin-gear-icon" color="#10B981" />
          <div className="srs-loading-title">Analysing your uploaded PDF resume...</div>
          <div className="srs-loading-sub">
            Extracting text securely and evaluating skills, projects, education, and resume completeness. This usually takes a few seconds.
          </div>
        </div>
      )}

      {view.viewState === 'no_resume' && (
        <div className="empty-state-box">
          <FileText size={30} color="#64748B" />
          <p>
            No PDF resume uploaded yet. Upload your PDF resume in your profile to receive an AI-powered Smart Resume Score and personalised improvement recommendations.
          </p>
          <button type="button" className="srs-analyze-btn" onClick={onGoToProfileEdit}>
            <Upload size={15} />
            <span>Upload Resume in Profile</span>
          </button>
        </div>
      )}

      {view.viewState === 'ready_unanalysed' && (
        <div className="empty-state-box">
          <Sparkles size={30} color="#10B981" />
          <p>
            Resume ready: <strong>{scoreMeta?.resume_file_name || 'Uploaded PDF'}</strong>. Click <strong>Analyse My Resume</strong> to generate your 100-point rubric breakdown and improvement suggestions.
          </p>
        </div>
      )}

      {/* Analysis Result View */}
      {analysis && view.viewState !== 'analyzing' && view.viewState !== 'loading' && (
        <>
          <div className="srs-score-overview">
            {/* Overall Score Ring */}
            <div className="srs-gauge-card">
              <div className="srs-gauge-ring" aria-label={`Overall resume score ${analysis.overall_score} out of 100`}>
                <svg width="132" height="132" viewBox="0 0 132 132">
                  <circle
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.14)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="srs-gauge-center">
                  <span className="srs-gauge-number">{analysis.overall_score}</span>
                  <span className="srs-gauge-outof">out of 100</span>
                </div>
              </div>

              {tier && (
                <span className={`srs-tier-pill srs-tier-${tier.tone}`}>
                  {tier.label} Resume Quality
                </span>
              )}

              {analysis.is_fresher && (
                <span className="srs-fresher-pill">Fresher-Fair Evaluation Applied</span>
              )}

              <div className="srs-gauge-meta">
                <span>
                  <Clock size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                  Last analysed: {formatAnalyzedTimestamp(analysis.created_at)}
                </span>
                <span className="srs-file-pill">
                  <FileText size={12} />
                  <span>{analysis.resume_file_name}</span>
                </span>
              </div>
            </div>

            {/* 6-Category Breakdown */}
            <div className="srs-categories-card">
              <h4 className="srs-section-heading">Category-Wise Score Breakdown</h4>
              <div className="srs-categories-grid">
                {CATEGORY_ORDER.map((key) => {
                  const item = categoryScores[key];
                  const fallback = CATEGORY_FALLBACK_META[key];
                  const label = item?.label || fallback.label;
                  const maxScore = item?.max_score || fallback.max_score;
                  const score = Number(item?.score ?? 0);
                  const widthPct = maxScore > 0 ? Math.min(100, Math.round((score / maxScore) * 100)) : 0;

                  const barColor =
                    widthPct >= 85 ? '#10B981' : widthPct >= 65 ? '#3B82F6' : '#F59E0B';
                  const scoreColor =
                    widthPct >= 85 ? '#059669' : widthPct >= 65 ? '#2563EB' : '#D97706';
                  const CatIcon =
                    key === 'skills'
                      ? Award
                      : key === 'projects'
                      ? FolderGit2
                      : key === 'education'
                      ? GraduationCap
                      : key === 'experience'
                      ? Briefcase
                      : key === 'achievements'
                      ? Sparkles
                      : FileText;

                  return (
                    <div key={key} className="srs-category-item">
                      <div className="srs-category-top">
                        <span className="srs-category-name">
                          <CatIcon size={14} style={{ color: scoreColor, flexShrink: 0 }} />
                          <span>{label}</span>
                        </span>
                        <span className="srs-category-score" style={{ color: scoreColor }}>
                          {score} / {maxScore}
                        </span>
                      </div>
                      <div className="srs-bar-track">
                        <div
                          className="srs-bar-fill"
                          style={{ width: `${widthPct}%`, backgroundColor: barColor }}
                        />
                      </div>
                      <p className="srs-category-explanation">
                        {item?.explanation || 'Unavailable — category explanation not generated.'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Strengths & Weaknesses + Actionable Suggestions */}
          <div className="srs-details-grid">
            <div className="srs-detail-card srs-card-strengths">
              <h4 className="srs-section-heading">
                <CheckCircle2 size={17} color="#10B981" />
                <span>Strengths</span>
              </h4>
              {strengths.length > 0 ? (
                <ul className="srs-bullet-list">
                  {strengths.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              ) : (
                <p className="srs-unavailable">Unavailable — no specific strengths listed.</p>
              )}
            </div>

            <div className="srs-detail-card srs-card-weaknesses">
              <h4 className="srs-section-heading">
                <AlertCircle size={17} color="#D97706" />
                <span>Missing Information or Weaknesses</span>
              </h4>
              {weaknesses.length > 0 ? (
                <ul className="srs-bullet-list">
                  {weaknesses.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              ) : (
                <p className="srs-unavailable">No major weaknesses identified.</p>
              )}
            </div>
          </div>

          <div className="srs-detail-card srs-card-recommendations">
            <h4 className="srs-section-heading">
              <Lightbulb size={17} color="#059669" />
              <span>Actionable Improvement Recommendations</span>
            </h4>
            {suggestions.length > 0 ? (
              <ol className="srs-recommendation-list">
                {suggestions.map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ol>
            ) : (
              <p className="srs-unavailable">No additional improvement recommendations at this time.</p>
            )}
          </div>

          {/* Extracted Resume Details */}
          <div className="srs-details-grid">
            <div className="srs-detail-card">
              <h4 className="srs-section-heading">
                <Award size={17} color="#0A192F" />
                <span>Identified Technical &amp; Professional Skills</span>
              </h4>
              {skills.length > 0 ? (
                <div className="srs-chips-wrap">
                  {skills.map((skill, idx) => (
                    <span key={idx} className="srs-skill-chip">
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="srs-unavailable">Unavailable — no skills confidently extracted from resume.</p>
              )}
            </div>

            <div className="srs-detail-card">
              <h4 className="srs-section-heading">
                <BookOpen size={17} color="#0A192F" />
                <span>Extracted Education Details</span>
              </h4>
              {educationList.length > 0 ? (
                <div className="srs-sublist">
                  {educationList.map((edu, idx) => (
                    <div key={idx} className="srs-subitem">
                      <p className="srs-subitem-title">{edu.degree || 'Unavailable'}</p>
                      <p className="srs-subitem-meta">
                        {edu.institution || 'Unavailable'} • {edu.year || 'Unavailable'} • Score: {edu.score_or_cgpa || 'Unavailable'}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="srs-unavailable">Unavailable — education details could not be extracted confidently.</p>
              )}
            </div>

            <div className="srs-detail-card">
              <h4 className="srs-section-heading">
                <FolderGit2 size={17} color="#0A192F" />
                <span>Extracted Projects</span>
              </h4>
              {projectsList.length > 0 ? (
                <div className="srs-sublist">
                  {projectsList.map((proj, idx) => (
                    <div key={idx} className="srs-subitem">
                      <p className="srs-subitem-title">{proj.title}</p>
                      <p className="srs-subitem-meta">{proj.description || 'Unavailable'}</p>
                      {Array.isArray(proj.technologies) && proj.technologies.length > 0 && (
                        <div className="srs-chips-wrap" style={{ marginTop: '6px' }}>
                          {proj.technologies.map((tech, tIdx) => (
                            <span key={tIdx} className="srs-tech-chip">
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="srs-unavailable">Unavailable — no projects detected in your uploaded resume.</p>
              )}
            </div>

            <div className="srs-detail-card">
              <h4 className="srs-section-heading">
                <Briefcase size={17} color="#0A192F" />
                <span>Extracted Internship &amp; Experience</span>
              </h4>
              {experienceList.length > 0 ? (
                <div className="srs-sublist">
                  {experienceList.map((exp, idx) => (
                    <div key={idx} className="srs-subitem">
                      <p className="srs-subitem-title">
                        {exp.role} • {exp.organization || 'Unavailable'}
                      </p>
                      <p className="srs-subitem-meta">{exp.duration || 'Unavailable'}</p>
                      {Array.isArray(exp.highlights) && exp.highlights.length > 0 && (
                        <ul className="srs-bullet-list" style={{ marginTop: '6px', fontSize: '12px' }}>
                          {exp.highlights.map((hl, hIdx) => (
                            <li key={hIdx}>{hl}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="srs-unavailable">
                  No internships or work experience detected — evaluated fairly as a fresher candidate based on projects, academics, and skills.
                </p>
              )}
            </div>
          </div>

          {/* History Panel (when toggled) */}
          {showHistory && history.length > 0 && (
            <div className="srs-detail-card">
              <h4 className="srs-section-heading">
                <History size={17} color="#0A192F" />
                <span>Previous Resume Analyses</span>
              </h4>
              <div className="srs-history-list">
                {history.map((item) => (
                  <div key={item.id} className="srs-history-row">
                    <div>
                      <strong>{item.resume_file_name}</strong>
                      <span style={{ color: '#64748B', marginLeft: '10px', fontSize: '12px' }}>
                        {formatAnalyzedTimestamp(item.created_at)}
                      </span>
                    </div>
                    <span className="srs-skill-chip">{item.overall_score} / 100</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Disclaimer Footer */}
          <div className="srs-disclaimer-bar">
            <span>{analysis.disclaimer || scoreMeta?.disclaimer}</span>
            {analysis.model_name && <span>Model: {analysis.model_name}</span>}
          </div>
        </>
      )}
    </section>
  );
}
