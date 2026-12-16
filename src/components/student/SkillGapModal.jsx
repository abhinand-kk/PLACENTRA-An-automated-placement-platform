import React, { useEffect, useState, useCallback } from 'react';
import {
  X,
  Target,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  RefreshCw,
  Info,
  BookOpen,
  ShieldAlert,
} from 'lucide-react';
import api from '../../services/api';
import {
  deriveSkillMatchViewState,
  extractSkillMatchError,
  formatPercentageValue,
  getSkillMatchTier,
} from '../../utils/skillMatchHelpers';
import './SkillGapModal.css';

export default function SkillGapModal({ target, isDemoMode = false, onClose }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [cached, setCached] = useState(false);

  const runMatchAnalysis = useCallback(
    async (forceRefresh = false) => {
      if (!target?.item?.id) return;
      if (isDemoMode) {
        setLoading(false);
        setError('Skill-Gap Checker analyzes authenticated student profiles and uploaded PDFs against live jobs.');
        return;
      }

      setError('');
      if (forceRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const payload =
        target.type === 'public_job'
          ? { public_job_id: target.item.id, force_refresh: forceRefresh }
          : { job_id: target.item.id, force_refresh: forceRefresh };

      try {
        const res = await api.post('/api/v1/students/skill-match/', payload);
        setAnalysis(res.data?.analysis || null);
        setCached(Boolean(res.data?.cached));
      } catch (err) {
        setError(extractSkillMatchError(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [target, isDemoMode]
  );

  useEffect(() => {
    runMatchAnalysis(false);
  }, [runMatchAnalysis]);

  if (!target) return null;

  const jobItem = target.item || {};
  const jobTitle = jobItem.job_title || 'Selected Position';
  const companyName =
    target.type === 'public_job'
      ? jobItem.company_name || 'Partner Organization'
      : jobItem.recruiter_detail?.company_name || 'Partner Company';

  const viewState = deriveSkillMatchViewState({ loading: loading || refreshing, error, analysis });
  const overallTier = getSkillMatchTier(analysis?.overall_match_percentage);

  return (
    <div className="skillgap-overlay" role="dialog" aria-modal="true" aria-labelledby="skillgap-modal-title">
      <div className="skillgap-modal">
        {/* Header */}
        <div className="skillgap-header">
          <div className="skillgap-title-group">
            <div className="skillgap-kicker">
              <Target size={15} />
              <span>Skill-Gap Checker &amp; Match Breakdown</span>
            </div>
            <h3 id="skillgap-modal-title">{jobTitle}</h3>
            <p className="skillgap-company">{companyName}</p>
          </div>
          <button type="button" className="skillgap-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="skillgap-body">
          {viewState === 'loading' && (
            <div className="skillgap-state-box">
              <div className="skillgap-spinner" />
              <p className="skillgap-state-title">
                {refreshing ? 'Recalculating Skill Match...' : 'Analyzing Job Requirements & Your Profile...'}
              </p>
              <p className="skillgap-state-sub">
                Extracting verified skills from your profile, experiences, projects, and uploaded resume.
              </p>
            </div>
          )}

          {viewState === 'error' && (
            <div className="skillgap-error-box">
              <AlertTriangle size={28} color="#DC2626" />
              <div>
                <h4>Unable to Load Skill Match</h4>
                <p>{error}</p>
              </div>
              {!isDemoMode && (
                <button type="button" className="btn-skillgap-retry" onClick={() => runMatchAnalysis(false)}>
                  Try Again
                </button>
              )}
            </div>
          )}

          {analysis && viewState !== 'loading' && viewState !== 'error' && (
            <>
              {/* Insufficient Requirements or Incomplete Profile Notices */}
              {viewState === 'insufficient_requirements' && (
                <div className="skillgap-notice-banner warning">
                  <ShieldAlert size={18} />
                  <div>
                    <strong>Required Skills Not Specified on This Job</strong>
                    <p>
                      {analysis.explanation?.summary ||
                        'This job posting does not list specific required technical skills, so a required-skill match percentage is marked unavailable rather than returning an arbitrary score.'}
                    </p>
                  </div>
                </div>
              )}

              {viewState === 'incomplete_profile' && (
                <div className="skillgap-notice-banner warning">
                  <AlertTriangle size={18} />
                  <div>
                    <strong>Incomplete Profile / Resume Skills</strong>
                    <p>
                      {analysis.explanation?.summary ||
                        'No technical skills were detected from your profile or uploaded PDF resume yet. Add skills in My Resume or Experience and click Recalculate.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Metrics Grid */}
              <div className="skillgap-metrics-grid">
                <div className={`skillgap-metric-card primary tone-${overallTier.tone}`}>
                  <div className="metric-top">
                    <span className="metric-label">Overall Match</span>
                    <span className={`metric-tier-pill tone-${overallTier.tone}`}>{overallTier.label}</span>
                  </div>
                  <div className="metric-value">{formatPercentageValue(analysis.overall_match_percentage)}</div>
                  <div className="metric-foot">
                    {cached ? 'Cached from latest unchanged data' : 'Freshly calculated'}
                  </div>
                </div>

                <div className="skillgap-metric-card">
                  <span className="metric-label">Required Skills Match</span>
                  <div className="metric-value dark">{formatPercentageValue(analysis.required_match_percentage)}</div>
                  <div className="metric-foot">
                    {analysis.matched_required_skills?.length || 0} of{' '}
                    {(analysis.matched_required_skills?.length || 0) +
                      (analysis.missing_required_skills?.length || 0)}{' '}
                    matched
                  </div>
                </div>

                <div className="skillgap-metric-card">
                  <span className="metric-label">Preferred Skills</span>
                  <div className="metric-value dark">
                    {analysis.preferred_match_percentage !== null &&
                    analysis.preferred_match_percentage !== undefined
                      ? formatPercentageValue(analysis.preferred_match_percentage)
                      : 'None Listed'}
                  </div>
                  <div className="metric-foot">
                    {(analysis.matched_preferred_skills?.length || 0) +
                      (analysis.missing_preferred_skills?.length || 0) >
                    0
                      ? `${analysis.matched_preferred_skills?.length || 0} of ${
                          (analysis.matched_preferred_skills?.length || 0) +
                          (analysis.missing_preferred_skills?.length || 0)
                        } bonus skills`
                      : 'No preferred skills listed'}
                  </div>
                </div>

                <div className="skillgap-metric-card">
                  <span className="metric-label">TF-IDF Text Similarity</span>
                  <div className="metric-value dark">{formatPercentageValue(analysis.text_similarity_score)}</div>
                  <div className="metric-foot">Supplementary corpus overlap</div>
                </div>
              </div>

              {/* Matched & Missing Skills Breakdown */}
              <div className="skillgap-skills-grid">
                <div className="skillgap-panel">
                  <h4 className="panel-heading good">
                    <CheckCircle2 size={15} />
                    <span>Matched Required Skills ({analysis.matched_required_skills?.length || 0})</span>
                  </h4>
                  {analysis.matched_required_skills?.length > 0 ? (
                    <div className="skill-chips-wrap">
                      {analysis.matched_required_skills.map((skill) => (
                        <span key={skill} className="skill-chip chip-matched">
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="skillgap-empty-line">No required skills matched yet.</p>
                  )}
                </div>

                <div className="skillgap-panel">
                  <h4 className="panel-heading gap">
                    <AlertTriangle size={15} />
                    <span>Missing Required Skills ({analysis.missing_required_skills?.length || 0})</span>
                  </h4>
                  {analysis.missing_required_skills?.length > 0 ? (
                    <div className="skill-chips-wrap">
                      {analysis.missing_required_skills.map((skill) => (
                        <span key={skill} className="skill-chip chip-missing">
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="skillgap-empty-line">
                      {viewState === 'insufficient_requirements'
                        ? 'No required skills specified.'
                        : 'All detected required skills matched.'}
                    </p>
                  )}
                </div>
              </div>

              {/* Preferred Skills Breakdown (shown when job specifies preferred skills) */}
              {((analysis.matched_preferred_skills?.length || 0) > 0 ||
                (analysis.missing_preferred_skills?.length || 0) > 0) && (
                <div className="skillgap-skills-grid">
                  <div className="skillgap-panel">
                    <h4 className="panel-heading pref">
                      <Sparkles size={15} />
                      <span>Matched Preferred Skills ({analysis.matched_preferred_skills?.length || 0})</span>
                    </h4>
                    {analysis.matched_preferred_skills?.length > 0 ? (
                      <div className="skill-chips-wrap">
                        {analysis.matched_preferred_skills.map((skill) => (
                          <span key={skill} className="skill-chip chip-pref-matched">
                            {skill}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="skillgap-empty-line">None of the preferred skills matched yet.</p>
                    )}
                  </div>

                  <div className="skillgap-panel">
                    <h4 className="panel-heading neutral">
                      <span>Missing Preferred Skills ({analysis.missing_preferred_skills?.length || 0})</span>
                    </h4>
                    {analysis.missing_preferred_skills?.length > 0 ? (
                      <div className="skill-chips-wrap">
                        {analysis.missing_preferred_skills.map((skill) => (
                          <span key={skill} className="skill-chip chip-pref-missing">
                            {skill}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="skillgap-empty-line">All preferred skills matched.</p>
                    )}
                  </div>
                </div>
              )}

              {/* Student Identified Skills */}
              <div className="skillgap-panel">
                <h4 className="panel-heading neutral">
                  <span>
                    Skills Identified in Your Profile &amp; Resume ({analysis.identified_student_skills?.length || 0})
                  </span>
                </h4>
                {analysis.identified_student_skills?.length > 0 ? (
                  <div className="skill-chips-wrap">
                    {analysis.identified_student_skills.map((skill) => (
                      <span key={skill} className="skill-chip chip-student">
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="skillgap-empty-line">No technical skills extracted from your profile or resume yet.</p>
                )}
              </div>

              {/* Actionable Recommendations */}
              {analysis.recommendations?.length > 0 && (
                <div className="skillgap-panel">
                  <h4 className="panel-heading info">
                    <BookOpen size={15} />
                    <span>Recommended Focus Areas</span>
                  </h4>
                  <ul className="skillgap-rec-list">
                    {analysis.recommendations.map((rec, idx) => (
                      <li key={`${rec.skill}-${idx}`} className="skillgap-rec-item">
                        <span className={`rec-priority priority-${rec.priority || 'required'}`}>
                          {rec.priority === 'preferred'
                            ? 'Preferred'
                            : rec.priority === 'info'
                            ? 'Profile Tip'
                            : 'Required Gap'}
                        </span>
                        <div className="rec-content">
                          <strong>{rec.skill}:</strong> {rec.advice}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Transparent Formula & Disclaimer */}
              <div className="skillgap-formula-box">
                <div className="formula-title">
                  <Info size={14} />
                  <span>How Your Match Score Was Calculated</span>
                </div>
                <p>{analysis.explanation?.summary}</p>
                <p className="formula-detail">{analysis.explanation?.formula}</p>
                <p className="formula-detail">{analysis.explanation?.tfidf_note}</p>
                <p className="formula-disclaimer">{analysis.explanation?.disclaimer}</p>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="skillgap-footer">
          <button
            type="button"
            className="btn-skillgap-recalc"
            onClick={() => runMatchAnalysis(true)}
            disabled={loading || refreshing || isDemoMode}
          >
            <RefreshCw size={14} className={refreshing ? 'spin-icon' : ''} />
            <span>{refreshing ? 'Recalculating...' : 'Recalculate'}</span>
          </button>
          <button type="button" className="btn-skillgap-close" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
