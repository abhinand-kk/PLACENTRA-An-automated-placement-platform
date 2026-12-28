/**
 * Pure helper utilities and demo fallbacks for Officer Recruiter & Job Trust Verification Checklists.
 */

const FREE_WEBMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.in',
  'ymail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'protonmail.com',
  'proton.me',
  'rediffmail.com',
  'aol.com',
]);

const SCAM_KEYWORDS_RE = /\b(registration\s+fee|security\s+deposit|training\s+fee|refundable\s+deposit|pay\s+to\s+apply|processing\s+fee|joining\s+fee|fee\s+required|whatsapp\s+only|telegram\s+only|upi\s+payment)\b/i;

export function getTrustBadgeMeta(trustCheck) {
  const status = trustCheck?.overall_status || 'needs_review';
  const score = typeof trustCheck?.score === 'number' ? trustCheck.score : null;

  if (status === 'verified_signals') {
    return {
      status,
      label: trustCheck?.badge_label || 'Verified Signals',
      shortLabel: score !== null ? `Trusted (${score}%)` : 'Trusted',
      tone: 'pass',
    };
  }
  if (status === 'caution_flags') {
    return {
      status,
      label: trustCheck?.badge_label || 'Caution Flags',
      shortLabel: score !== null ? `Caution (${score}%)` : 'Caution',
      tone: 'flag',
    };
  }
  return {
    status,
    label: trustCheck?.badge_label || 'Needs Review',
    shortLabel: score !== null ? `Review (${score}%)` : 'Review',
    tone: 'warn',
  };
}

function finalizeChecklist(checks) {
  const passCount = checks.filter((c) => c.status === 'pass').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const flagCount = checks.filter((c) => c.status === 'flag').length;
  const total = Math.max(checks.length, 1);
  const score = Math.round(((passCount + warnCount * 0.5) / total) * 100);

  if (flagCount > 0) {
    return {
      overall_status: 'caution_flags',
      badge_label: 'Caution Flags',
      score,
      pass_count: passCount,
      warn_count: warnCount,
      flag_count: flagCount,
      checks,
      summary: `${flagCount} verification concern(s) flagged for careful manual review.`,
    };
  }
  if (warnCount > 0) {
    return {
      overall_status: 'needs_review',
      badge_label: 'Needs Review',
      score,
      pass_count: passCount,
      warn_count: warnCount,
      flag_count: flagCount,
      checks,
      summary: `${passCount}/${total} trust signals passed; ${warnCount} item(s) need quick verification.`,
    };
  }
  return {
    overall_status: 'verified_signals',
    badge_label: 'Verified Signals',
    score,
    pass_count: passCount,
    warn_count: warnCount,
    flag_count: flagCount,
    checks,
    summary: 'All employer/posting verification checks look clean.',
  };
}

export function computeDemoRecruiterTrust(recruiter) {
  if (!recruiter) return null;
  if (recruiter.trust_check) return recruiter.trust_check;

  const email = String(recruiter.official_email || '').trim().toLowerCase();
  const domain = email.includes('@') ? email.split('@')[1] : '';
  const checks = [
    domain && !FREE_WEBMAIL_DOMAINS.has(domain)
      ? {
          key: 'corporate_email',
          label: 'Corporate Work Email',
          status: 'pass',
          detail: `Registered with corporate email domain (${domain}).`,
        }
      : {
          key: 'corporate_email',
          label: 'Corporate Work Email',
          status: 'flag',
          detail: domain
            ? `Uses public webmail domain (${domain}) rather than a corporate company domain.`
            : 'Official email address is missing.',
        },
    recruiter.company_name && recruiter.recruiter_name && recruiter.mobile_number
      ? {
          key: 'profile_identity',
          label: 'Organization & Lead Details',
          status: 'pass',
          detail: 'Complete employer & HR lead details provided.',
        }
      : {
          key: 'profile_identity',
          label: 'Organization & Lead Details',
          status: 'warn',
          detail: 'Some company contact details appear incomplete.',
        },
    recruiter.hiring_preference
      ? {
          key: 'hiring_preferences',
          label: 'Campus Hiring Preferences',
          status: 'pass',
          detail: 'Campus hiring preferences configured.',
        }
      : {
          key: 'hiring_preferences',
          label: 'Campus Hiring Preferences',
          status: 'warn',
          detail: 'Recruiter has not configured detailed campus hiring preferences yet.',
        },
  ];
  return finalizeChecklist(checks);
}

export function computeDemoJobTrust(job) {
  if (!job) return null;
  if (job.trust_check) return job.trust_check;

  const desc = String(job.job_description || '').trim();
  const pkg = Number(job.package_lpa || 0);
  const combined = `${job.job_title || ''}\n${desc}`;
  const hasScamTerm = SCAM_KEYWORDS_RE.test(combined);

  const checks = [
    {
      key: 'verified_employer',
      label: 'Employer Account Trust',
      status: 'pass',
      detail: `Posted by campus employer (${job.company_name || 'Verified Partner'}).`,
    },
    desc.length >= 40
      ? {
          key: 'jd_completeness',
          label: 'JD & Skill Clarity',
          status: 'pass',
          detail: 'Detailed role description available for students.',
        }
      : {
          key: 'jd_completeness',
          label: 'JD & Skill Clarity',
          status: 'warn',
          detail: 'Job description is short; verify role expectations before approval.',
        },
    pkg > 0 && pkg <= 60
      ? {
          key: 'deadline_package',
          label: 'Package & Deadline Validity',
          status: 'pass',
          detail: `Package ${pkg} LPA appears realistic for campus hiring.`,
        }
      : {
          key: 'deadline_package',
          label: 'Package & Deadline Validity',
          status: 'warn',
          detail: 'Confirm compensation package details before approval.',
        },
    hasScamTerm
      ? {
          key: 'safety_scan',
          label: 'Fee & Student Safety Scan',
          status: 'flag',
          detail: 'Detected suspicious fee or off-platform contact keywords in job posting.',
        }
      : {
          key: 'safety_scan',
          label: 'Fee & Student Safety Scan',
          status: 'pass',
          detail: 'No upfront-fee or off-platform solicitation keywords detected.',
        },
  ];
  return finalizeChecklist(checks);
}
