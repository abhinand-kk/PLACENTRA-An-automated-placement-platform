import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Eye,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import api from '../../services/api';
import {
  extractFitRankerError,
  filterRankedApplicants,
  getFitTier,
} from '../../utils/recruiterFitHelpers';
import './RecruiterFitRankerPanel.css';

export default function RecruiterFitRankerPanel({
  jobs = [],
  applications = [],
  isDemoMode = false,
  onViewApplication,
  onUpdateStatus,
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [filterMode, setFilterMode] = useState('all');
  const [rankingData, setRankingData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedJobId && jobs.length > 0) {
      setSelectedJobId(String(jobs[0].id));
    }
  }, [jobs, selectedJobId]);

  const runRanking = useCallback(
    async (jobIdToRank, forceRefresh = false) => {
      if (!jobIdToRank) return;
      setError('');

      if (isDemoMode) {
        setError('AI Candidate Fit Ranker evaluates real student profiles & uploaded PDF resumes on live recruiter accounts.');
        setIsExpanded(true);
        return;
      }

      try {
        setLoading(true);
        setIsExpanded(true);
        const res = forceRefresh
          ? await api.post(`/api/v1/applications/job/${jobIdToRank}/fit-ranking/`, { force: true })
          : await api.get(`/api/v1/applications/job/${jobIdToRank}/fit-ranking/`);
        setRankingData(res.data);
      } catch (err) {
        setError(extractFitRankerError(err));
      } finally {
        setLoading(false);
      }
    },
    [isDemoMode]
  );

  if (!jobs || jobs.length === 0) {
    return null;
  }

  // Merge latest status updates made from main table into ranked list seamlessly
  const liveStatusMap = new Map(
    (applications || []).map((a) => [a.id, a.application_status || a.status])
  );

  const rankedList = (rankingData?.ranked_applicants || []).map((item) => ({
    ...item,
    application_status: liveStatusMap.get(item.application_id) || item.application_status,
  }));

  const visibleList = filterRankedApplicants(rankedList, filterMode);

  return (
    <section className="rec-fit-card" aria-labelledby="rec-fit-heading">
      <div className="rec-fit-top">
        <div>
          <div className="rec-fit-title-row">
            <h4 id="rec-fit-heading">AI Candidate-to-Job Fit Ranker</h4>
            <span className="rec-fit-badge">
              <Sparkles size={12} />
              <span>Explainable Skill &amp; Eligibility Match</span>
            </span>
          </div>
          <p className="rec-fit-sub">
            Compare applicants objectively by required skill match, academic eligibility, projects, and experience.
          </p>
        </div>

        <button
          type="button"
          className="rec-fit-toggle-btn"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
        >
          <span>{isExpanded ? 'Collapse Ranker' : 'Open Fit Ranker'}</span>
          {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>

      <div className="rec-fit-controls">
        <select
          className="rec-fit-select"
          value={selectedJobId}
          onChange={(e) => setSelectedJobId(e.target.value)}
          aria-label="Select posted job to rank applicants"
        >
          {jobs.map((job) => (
            <option key={job.id} value={String(job.id)}>
              {job.job_title} ({job.status || 'Open'})
            </option>
          ))}
        </select>

        <button
          type="button"
          className="rec-fit-run-btn"
          disabled={loading || !selectedJobId}
          onClick={() => runRanking(selectedJobId, false)}
        >
          <Sparkles size={15} />
          <span>{loading ? 'Ranking Applicants...' : 'Rank Applicants'}</span>
        </button>

        {rankingData && !isDemoMode && (
          <button
            type="button"
            className="btn-action-view"
            disabled={loading}
            onClick={() => runRanking(selectedJobId, true)}
            title="Re-evaluate skill matches from updated candidate resumes"
          >
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
        )}
      </div>

      {isExpanded && (
        <div className="rec-fit-body">
          {error && (
            <div className="rec-alert-error" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', borderRadius: '8px', background: '#FEF2F2', color: '#B91C1C', fontSize: '13px' }}>
              <AlertTriangle size={16} />
              <span>{error}</span>
            </div>
          )}

          {loading && (
            <div style={{ padding: '20px', textAlign: 'center', color: '#64748B', fontSize: '13.5px' }}>
              Evaluating applicant skills, resumes, and academic eligibility...
            </div>
          )}

          {!loading && rankingData && (
            <>
              <div className="rec-fit-stats">
                <div className="rec-fit-stat">
                  <span>Applicants</span>
                  <strong>{rankingData.stats?.total_applicants ?? 0}</strong>
                </div>
                <div className="rec-fit-stat">
                  <span>Eligible</span>
                  <strong>{rankingData.stats?.eligible_count ?? 0}</strong>
                </div>
                <div className="rec-fit-stat">
                  <span>Strong Fit (70%+)</span>
                  <strong>{rankingData.stats?.strong_fit_count ?? 0}</strong>
                </div>
                <div className="rec-fit-stat">
                  <span>Avg Skill Match</span>
                  <strong>
                    {rankingData.stats?.average_match_percentage !== null &&
                    rankingData.stats?.average_match_percentage !== undefined
                      ? `${rankingData.stats.average_match_percentage}%`
                      : 'N/A'}
                  </strong>
                </div>
              </div>

              <div className="rec-fit-filters">
                <div className="rec-fit-filter-pills">
                  {[
                    { id: 'all', label: `All (${rankedList.length})` },
                    { id: 'eligible', label: 'Eligible Only' },
                    { id: 'strong', label: 'Strong Fit (70%+)' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`rec-fit-filter-btn ${filterMode === f.id ? 'active' : ''}`}
                      onClick={() => setFilterMode(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {visibleList.length === 0 ? (
                <div style={{ padding: '18px', textAlign: 'center', color: '#64748B', background: '#F8FAFC', borderRadius: '10px', fontSize: '13px' }}>
                  No applicants match the selected filter for this job posting yet.
                </div>
              ) : (
                <div className="rec-fit-list">
                  {visibleList.map((cand) => {
                    const tier = getFitTier(cand.overall_match_percentage);
                    const isAlreadyShortlisted =
                      cand.application_status === 'Shortlisted' ||
                      cand.application_status === 'Interview Scheduled' ||
                      cand.application_status === 'Selected';

                    return (
                      <div key={cand.application_id} className="rec-rank-row">
                        <div className="rec-rank-head">
                          <div className="rec-rank-left">
                            <span className="rec-rank-num">#{cand.rank}</span>
                            <div>
                              <strong style={{ fontSize: '14.5px', color: '#0A192F' }}>
                                {cand.student_name}
                              </strong>
                              <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                                Reg: {cand.register_number} • {cand.program || 'N/A'} {cand.branch ? `(${cand.branch})` : ''} • CGPA: {cand.cgpa ?? 'N/A'} • Projects: {cand.project_count} • Exp: {cand.experience_count}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span className={`rec-rank-score ${tier.tone}`}>
                              {cand.overall_match_percentage !== null &&
                              cand.overall_match_percentage !== undefined
                                ? `${cand.overall_match_percentage}% Fit • ${tier.label}`
                                : tier.label}
                            </span>
                            <span className={`rec-elig-pill ${cand.eligibility_passed ? 'pass' : 'fail'}`}>
                              {cand.eligibility_passed ? 'Eligible' : cand.eligibility_notes?.[0] || 'Eligibility Alert'}
                            </span>
                            <span className={`status-pill pill-${(cand.application_status || 'Applied').toLowerCase().replace(/\s+/g, '-')}`}>
                              {cand.application_status}
                            </span>
                          </div>
                        </div>

                        <div style={{ fontSize: '12.5px', color: '#334155' }}>
                          {cand.fit_summary}
                        </div>

                        <div className="rec-skill-chips">
                          {cand.matched_required_skills?.length > 0 && (
                            <>
                              <span className="rec-chip-label">Matched:</span>
                              {cand.matched_required_skills.slice(0, 6).map((sk) => (
                                <span key={`m-${sk}`} className="rec-chip-match">✓ {sk}</span>
                              ))}
                            </>
                          )}
                          {cand.missing_required_skills?.length > 0 && (
                            <>
                              <span className="rec-chip-label" style={{ marginLeft: '6px' }}>Missing:</span>
                              {cand.missing_required_skills.slice(0, 5).map((sk) => (
                                <span key={`x-${sk}`} className="rec-chip-miss">{sk}</span>
                              ))}
                            </>
                          )}
                        </div>

                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '2px' }}>
                          {onViewApplication && (
                            <button
                              type="button"
                              className="btn-action-view"
                              onClick={() => onViewApplication(cand.application_id)}
                            >
                              <Eye size={14} />
                              <span>View App</span>
                            </button>
                          )}
                          {onUpdateStatus && !isAlreadyShortlisted && (
                            <button
                              type="button"
                              className="btn-action-shortlist"
                              onClick={() => onUpdateStatus(cand.application_id, 'Shortlisted')}
                            >
                              <CheckCircle2 size={14} />
                              <span>Shortlist Candidate</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="rec-fit-disclaimer">
                <ShieldCheck size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />
                {rankingData.disclaimer}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
