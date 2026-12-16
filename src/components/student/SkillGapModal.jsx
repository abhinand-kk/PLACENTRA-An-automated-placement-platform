import React, { useEffect, useState, useCallback } from 'react';
import {
  X,
  AlertTriangle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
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
  const [showDetails, setShowDetails] = useState(false);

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
    setShowDetails(false);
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
  const pct = analysis?.overall_match_percentage;
  const overallTier = getSkillMatchTier(pct);

  const matchedAll = Array.from(
    new Set([
      ...(analysis?.matched_required_skills || []),
      ...(analysis?.matched_preferred_skills || []),
    ])
  );
  const missingRequired = analysis?.missing_required_skills || [];
  const missingPreferred = analysis?.missing_preferred_skills || [];
  const progressWidth = pct !== null && pct !== undefined ? `${Math.max(0, Math.min(100, Number(pct)))}%` : '0%';

  return (
    <div className="skillgap-overlay" role="dialog" aria-modal="true" aria-labelledby="skillgap-modal-title">
      <div className="skillgap-modal">
        {/* Clean Header matching example: Job Title – Company */}
        <div className="skillgap-header">
          <h3 id="skillgap-modal-title">
            {jobTitle} <span className="skillgap-dash">&ndash;</span>{' '}
            <span className="skillgap-company-inline">{companyName}</span>
          </h3>
          <button type="button" className="skillgap-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="skillgap-body">
          {viewState === 'loading' && (
            <div className="skillgap-state-box">
              <div className="skillgap-spinner" />
              <p className="skillgap-state-title">
                {refreshing ? 'Recalculating Skill Match...' : 'Checking Skills & Match Percentage...'}
              </p>
              <p className="skillgap-state-sub">
                Comparing job requirements against your profile skills, projects, and uploaded resume.
              </p>
            </div>
          )}

          {viewState === 'error' && (
            <div className="skillgap-error-box">
              <AlertTriangle size={24} color="#DC2626" />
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
              {viewState === 'insufficient_requirements' && (
                <div className="skillgap-notice-banner warning">
                  <ShieldAlert size={18} />
                  <div>
                    <strong>No Specific Technical Skills Listed on This Job</strong>
                    <p>
                      {analysis.explanation?.summary ||
                        'Required skill percentage is unavailable because this job does not specify technical skills yet.'}
                    </p>
                  </div>
                </div>
              )}

              {viewState === 'incomplete_profile' && (
                <div className="skillgap-notice-banner warning">
                  <AlertTriangle size={18} />
                  <div>
                    <strong>Add Your Skills or Upload a Resume PDF</strong>
                    <p>
                      {analysis.explanation?.summary ||
                        'No technical skills were found in your profile or resume yet.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Hero Match Percentage + Pill + Progress Bar */}
              <div className="skillgap-hero-score">
                <div className="skillgap-score-row">
                  <span className={`skillgap-big-pct tone-${overallTier.tone}`}>
                    {formatPercentageValue(pct)}
                  </span>
                  <span className={`skillgap-status-pill tone-${overallTier.tone}`}>
                    {overallTier.label}
                  </span>
                </div>
                <div className="skillgap-progress-track">
                  <div
                    className={`skillgap-progress-fill tone-${overallTier.tone}`}
                    style={{ width: progressWidth }}
                  />
                </div>
              </div>

              {/* Clean 2-Metric Count Row */}
              <div className="skillgap-counts-row">
                <div className="skillgap-count-item">
                  <div className="count-num good">{matchedAll.length}</div>
                  <div className="count-label">Matched skills</div>
                </div>
                <div className="skillgap-count-item">
                  <div className="count-num gap">{missingRequired.length}</div>
                  <div className="count-label">Missing required skills</div>
                </div>
              </div>

              {/* Matched skills */}
              <div className="skillgap-simple-section">
                <h4>Matched skills</h4>
                {matchedAll.length > 0 ? (
                  <div className="skill-chips-wrap">
                    {matchedAll.map((skill) => (
                      <span key={skill} className="skill-chip chip-matched">
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="skillgap-empty-line">No matched skills found yet.</p>
                )}
              </div>

              {/* Skills to improve */}
              <div className="skillgap-simple-section">
                <h4>Skills to improve</h4>
                {missingRequired.length > 0 || missingPreferred.length > 0 ? (
                  <div className="skill-chips-wrap">
                    {missingRequired.map((skill) => (
                      <span key={`req-${skill}`} className="skill-chip chip-missing">
                        {skill}
                      </span>
                    ))}
                    {missingPreferred.map((skill) => (
                      <span key={`pref-${skill}`} className="skill-chip chip-pref-missing" title="Preferred skill">
                        {skill} (Preferred)
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="skillgap-empty-line">
                    {viewState === 'insufficient_requirements'
                      ? 'No required skill gaps detected.'
                      : 'Great coverage — no missing skills detected!'}
                  </p>
                )}
              </div>

              {/* Recommendations */}
              {analysis.recommendations?.length > 0 && (
                <div className="skillgap-simple-section">
                  <h4>Recommendations</h4>
                  <ul className="skillgap-simple-rec-list">
                    {analysis.recommendations.slice(0, 5).map((rec, idx) => (
                      <li key={`${rec.skill}-${idx}`}>{rec.advice}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Subtle Collapsible Technical Details */}
              <div className="skillgap-details-toggle-wrap">
                <button
                  type="button"
                  className="btn-skillgap-details-toggle"
                  onClick={() => setShowDetails((prev) => !prev)}
                >
                  <span>
                    Score formula, TF-IDF similarity &amp; your detected skills (
                    {analysis.identified_student_skills?.length || 0})
                  </span>
                  {showDetails ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>

                {showDetails && (
                  <div className="skillgap-details-drawer">
                    <div className="details-metrics-inline">
                      <span>
                        <strong>Required Match:</strong> {formatPercentageValue(analysis.required_match_percentage)}
                      </span>
                      <span>
                        <strong>Preferred Match:</strong>{' '}
                        {analysis.preferred_match_percentage !== null &&
                        analysis.preferred_match_percentage !== undefined
                          ? formatPercentageValue(analysis.preferred_match_percentage)
                          : 'None Listed'}
                      </span>
                      <span>
                        <strong>TF-IDF Similarity:</strong> {formatPercentageValue(analysis.text_similarity_score)}
                      </span>
                      <span>
                        <strong>Status:</strong> {cached ? 'Cached' : 'Freshly calculated'}
                      </span>
                    </div>

                    {analysis.identified_student_skills?.length > 0 && (
                      <div className="details-student-skills">
                        <div className="details-sublabel">Detected from your profile &amp; resume:</div>
                        <div className="skill-chips-wrap">
                          {analysis.identified_student_skills.map((skill) => (
                            <span key={skill} className="skill-chip chip-student">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <p className="details-formula-text">{analysis.explanation?.summary}</p>
                    <p className="details-formula-text">{analysis.explanation?.formula}</p>
                    <p className="details-formula-text">{analysis.explanation?.tfidf_note}</p>
                  </div>
                )}
              </div>

              <p className="skillgap-bottom-disclaimer">
                {analysis.explanation?.disclaimer ||
                  'Calculated from your profile skills, resume, and this job’s requirements. Advisory use only.'}
              </p>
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
