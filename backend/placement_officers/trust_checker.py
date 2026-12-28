import re
from datetime import date
from typing import Any

from jobs.models import Job
from recruiters.models import RecruiterProfile
from students.skill_matcher import extract_job_skills_and_corpus

FREE_WEBMAIL_DOMAINS: set[str] = {
    'gmail.com',
    'googlemail.com',
    'yahoo.com',
    'yahoo.co.in',
    'ymail.com',
    'outlook.com',
    'hotmail.com',
    'live.com',
    'msn.com',
    'icloud.com',
    'me.com',
    'protonmail.com',
    'proton.me',
    'rediffmail.com',
    'aol.com',
    'mail.com',
}

_GIBBERISH_RE = re.compile(r'(.)\1{4,}')
_SCAM_KEYWORDS_RE = re.compile(
    r'\b(?:'
    r'registration\s+fee|security\s+deposit|training\s+fee|refundable\s+deposit|'
    r'pay\s+to\s+apply|processing\s+fee|joining\s+fee|fee\s+required|'
    r'whatsapp\s+only|telegram\s+only|guaranteed\s+job\s+for\s+fee|upi\s+payment'
    r')\b',
    re.IGNORECASE,
)


def _extract_email_domain(email: str) -> str:
    raw = str(email or '').strip().lower()
    if '@' not in raw:
        return ''
    return raw.split('@', 1)[1].strip()


def _looks_placeholder(text: str) -> bool:
    cleaned = str(text or '').strip()
    if len(cleaned) < 2:
        return True
    alpha_count = sum(1 for ch in cleaned if ch.isalpha())
    if alpha_count < 2:
        return True
    if _GIBBERISH_RE.search(cleaned.lower()):
        return True
    if cleaned.lower() in {'test', 'demo', 'na', 'n/a', 'none', 'xyz', 'abc', 'company', 'asdf'}:
        return True
    return False


def _finalize_trust_result(checks: list[dict[str, str]]) -> dict[str, Any]:
    pass_count = sum(1 for c in checks if c['status'] == 'pass')
    warn_count = sum(1 for c in checks if c['status'] == 'warn')
    flag_count = sum(1 for c in checks if c['status'] == 'flag')

    # Deterministic score out of 100
    total = max(len(checks), 1)
    earned = (pass_count * 1.0) + (warn_count * 0.5)
    score = int(round((earned / total) * 100))

    if flag_count > 0:
        overall_status = 'caution_flags'
        badge_label = 'Caution Flags'
        summary = f'{flag_count} verification concern(s) flagged for careful manual review.'
    elif warn_count > 0:
        overall_status = 'needs_review'
        badge_label = 'Needs Review'
        summary = f'{pass_count}/{total} trust signals passed; {warn_count} item(s) need quick verification.'
    else:
        overall_status = 'verified_signals'
        badge_label = 'Verified Signals'
        summary = 'All employer/posting verification checks look clean.'

    return {
        'overall_status': overall_status,
        'badge_label': badge_label,
        'score': score,
        'pass_count': pass_count,
        'warn_count': warn_count,
        'flag_count': flag_count,
        'checks': checks,
        'summary': summary,
    }


def evaluate_recruiter_trust(recruiter: RecruiterProfile) -> dict[str, Any]:
    """
    Produce an explainable deterministic verification checklist for a recruiter onboarding profile.
    Assists Placement Officers during manual approval; never auto-rejects accounts.
    """
    checks: list[dict[str, str]] = []

    # 1. Corporate Work Email Check
    official_email = str(getattr(recruiter, 'official_email', '') or '').strip().lower()
    domain = _extract_email_domain(official_email)
    if not domain:
        checks.append({
            'key': 'corporate_email',
            'label': 'Corporate Work Email',
            'status': 'flag',
            'detail': 'Official email address is missing or malformed.',
        })
    elif domain in FREE_WEBMAIL_DOMAINS:
        checks.append({
            'key': 'corporate_email',
            'label': 'Corporate Work Email',
            'status': 'flag',
            'detail': f'Uses public webmail domain ({domain}) rather than a corporate company domain.',
        })
    else:
        checks.append({
            'key': 'corporate_email',
            'label': 'Corporate Work Email',
            'status': 'pass',
            'detail': f'Registered with corporate email domain ({domain}).',
        })

    # 2. Organization & Contact Identity Quality
    comp_name = str(getattr(recruiter, 'company_name', '') or '').strip()
    rec_name = str(getattr(recruiter, 'recruiter_name', '') or '').strip()
    designation = str(getattr(recruiter, 'designation', '') or '').strip()
    mobile = re.sub(r'\D', '', str(getattr(recruiter, 'mobile_number', '') or ''))

    missing_fields = []
    if _looks_placeholder(comp_name):
        missing_fields.append('company name')
    if _looks_placeholder(rec_name):
        missing_fields.append('contact lead name')
    if len(designation) < 2:
        missing_fields.append('designation')
    if len(mobile) < 10:
        missing_fields.append('valid mobile number')

    if missing_fields:
        checks.append({
            'key': 'profile_identity',
            'label': 'Organization & Lead Details',
            'status': 'flag' if ('company name' in missing_fields or 'valid mobile number' in missing_fields) else 'warn',
            'detail': f"Verify incomplete/placeholder field(s): {', '.join(missing_fields)}.",
        })
    else:
        checks.append({
            'key': 'profile_identity',
            'label': 'Organization & Lead Details',
            'status': 'pass',
            'detail': f'Complete employer & HR lead details provided ({designation}).',
        })

    # 3. Hiring Preferences Configured
    hp = getattr(recruiter, 'hiring_preference', None)
    if hp is None:
        checks.append({
            'key': 'hiring_preferences',
            'label': 'Campus Hiring Preferences',
            'status': 'warn',
            'detail': 'Recruiter has not completed campus hiring preferences yet.',
        })
    else:
        checks.append({
            'key': 'hiring_preferences',
            'label': 'Campus Hiring Preferences',
            'status': 'pass',
            'detail': f'Hiring plan configured ({hp.expected_students} target hires, {hp.package_lpa} LPA).',
        })

    # 4. Login Email vs Official Email Consistency
    user_email = str(getattr(getattr(recruiter, 'user', None), 'email', '') or '').strip().lower()
    user_domain = _extract_email_domain(user_email)
    if user_email and official_email and user_domain and domain and user_domain != domain:
        checks.append({
            'key': 'account_consistency',
            'label': 'Account Domain Alignment',
            'status': 'warn',
            'detail': f'Account login domain ({user_domain}) differs from official contact domain ({domain}).',
        })
    else:
        checks.append({
            'key': 'account_consistency',
            'label': 'Account Domain Alignment',
            'status': 'pass',
            'detail': 'Login account email and official recruiter email domain match.',
        })

    return _finalize_trust_result(checks)


def evaluate_job_trust(job: Job) -> dict[str, Any]:
    """
    Produce an explainable verification & student-safety checklist for a posted campus job.
    """
    checks: list[dict[str, str]] = []
    recruiter = getattr(job, 'recruiter', None)

    # 1. Employer Verification Status
    if recruiter and recruiter.approval_status == RecruiterProfile.ApprovalStatus.APPROVED:
        email_domain = _extract_email_domain(recruiter.official_email)
        if email_domain and email_domain in FREE_WEBMAIL_DOMAINS:
            checks.append({
                'key': 'verified_employer',
                'label': 'Employer Account Trust',
                'status': 'warn',
                'detail': f'Employer is approved, though registered email uses {email_domain}.',
            })
        else:
            checks.append({
                'key': 'verified_employer',
                'label': 'Employer Account Trust',
                'status': 'pass',
                'detail': f'Posted by verified recruiter ({recruiter.company_name}).',
            })
    elif recruiter and recruiter.approval_status == RecruiterProfile.ApprovalStatus.REJECTED:
        checks.append({
            'key': 'verified_employer',
            'label': 'Employer Account Trust',
            'status': 'flag',
            'detail': 'Employer account was previously marked Rejected.',
        })
    else:
        checks.append({
            'key': 'verified_employer',
            'label': 'Employer Account Trust',
            'status': 'warn',
            'detail': 'Employer recruiter account is still Pending verification.',
        })

    # 2. Job Description & Skill Clarity
    desc = str(getattr(job, 'job_description', '') or '').strip()
    job_skills = extract_job_skills_and_corpus(job=job)
    req_skill_count = len(job_skills.get('required_map') or {})
    if len(desc) < 40 or _looks_placeholder(job.job_title):
        checks.append({
            'key': 'jd_completeness',
            'label': 'JD & Skill Clarity',
            'status': 'flag',
            'detail': 'Job title or description is too brief/incomplete for students to evaluate.',
        })
    elif req_skill_count == 0:
        checks.append({
            'key': 'jd_completeness',
            'label': 'JD & Skill Clarity',
            'status': 'warn',
            'detail': 'Description provided, though no explicit technical/role skills were detected.',
        })
    else:
        checks.append({
            'key': 'jd_completeness',
            'label': 'JD & Skill Clarity',
            'status': 'pass',
            'detail': f'Clear role description with {req_skill_count} identifiable required skills.',
        })

    # 3. Package & Application Deadline Sanity
    pkg = float(job.package_lpa) if job.package_lpa is not None else 0.0
    deadline = getattr(job, 'application_deadline', None)
    if deadline and deadline < date.today():
        checks.append({
            'key': 'deadline_package',
            'label': 'Package & Deadline Validity',
            'status': 'flag',
            'detail': f'Application deadline ({deadline.isoformat()}) has already passed.',
        })
    elif pkg <= 0 or pkg > 60.0:
        checks.append({
            'key': 'deadline_package',
            'label': 'Package & Deadline Validity',
            'status': 'warn',
            'detail': (
                'Package is set to 0 LPA; confirm stipend/CTC.'
                if pkg <= 0
                else f'Unusually high campus package ({pkg} LPA); confirm CTC details.'
            ),
        })
    else:
        checks.append({
            'key': 'deadline_package',
            'label': 'Package & Deadline Validity',
            'status': 'pass',
            'detail': f'Realistic CTC ({pkg} LPA) and active deadline ({deadline.isoformat() if deadline else "Open"}).',
        })

    # 4. Anti-Scam / Student Safety Keyword Scan
    combined_text = f'{job.job_title or ""}\n{desc}'
    matched_scam = _SCAM_KEYWORDS_RE.findall(combined_text)
    if matched_scam:
        unique_terms = sorted({m.strip().lower() for m in matched_scam})
        checks.append({
            'key': 'safety_scan',
            'label': 'Fee & Student Safety Scan',
            'status': 'flag',
            'detail': f"Detected suspicious fee/off-platform contact terms: {', '.join(unique_terms[:4])}.",
        })
    else:
        checks.append({
            'key': 'safety_scan',
            'label': 'Fee & Student Safety Scan',
            'status': 'pass',
            'detail': 'No upfront-fee or off-platform solicitation keywords detected.',
        })

    return _finalize_trust_result(checks)
