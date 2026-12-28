import React from 'react';
import { ShieldCheck, CheckCircle2, AlertTriangle, AlertOctagon } from 'lucide-react';
import { getTrustBadgeMeta } from '../../utils/officerTrustHelpers';

export default function TrustChecklistCard({
  title = 'Trust Verification Checklist',
  trustCheck,
}) {
  if (!trustCheck) return null;

  const meta = getTrustBadgeMeta(trustCheck);
  const checks = Array.isArray(trustCheck.checks) ? trustCheck.checks : [];

  return (
    <div className={`trust-checklist-box tone-${meta.tone}`}>
      <div className="trust-checklist-head">
        <div className="trust-checklist-title">
          <ShieldCheck size={17} />
          <span>{title}</span>
        </div>
        <span className={`trust-pill tone-${meta.tone}`}>
          {meta.label} ({trustCheck.score ?? 0}/100)
        </span>
      </div>

      {trustCheck.summary && (
        <p className="trust-checklist-summary">{trustCheck.summary}</p>
      )}

      <div className="trust-items-list">
        {checks.map((item) => {
          const Icon =
            item.status === 'pass'
              ? CheckCircle2
              : item.status === 'flag'
              ? AlertOctagon
              : AlertTriangle;
          return (
            <div key={item.key} className={`trust-item-row tone-${item.status}`}>
              <Icon size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div className="trust-item-text">
                <strong>{item.label}</strong>
                <span>{item.detail}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
