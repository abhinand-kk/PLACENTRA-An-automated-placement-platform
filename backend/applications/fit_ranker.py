from typing import Any

from jobs.models import Job
from students.models import ResumeAnalysis
from students.skill_matcher import extract_job_skills_and_corpus, run_skill_gap_analysis

from .models import Application

FIT_DISCLAIMER = (
    'AI-assisted explainable candidate ranking based on job requirements, student profile skills, '
    'and uploaded resume content. Shortlisting and hiring decisions remain strictly under recruiter control.'
)


def check_candidate_eligibility(
    profile,
    job: Job,
    *,
    eligible_program_ids: set[int] | None = None,
    eligible_branch_ids: set[int] | None = None,
) -> tuple[bool, list[str], dict[str, Any]]:
    """Verify student's academic metrics against objective job posting criteria."""
    edu = getattr(profile, 'current_education', None)
    if not edu:
        return False, ['Current academic profile not completed'], {
            'program': None,
            'branch': None,
            'cgpa': None,
            'active_backlogs': None,
        }

    notes: list[str] = []
    passed = True

    prog_ids = eligible_program_ids if eligible_program_ids is not None else set(
        job.eligible_programs.values_list('id', flat=True)
    )
    br_ids = eligible_branch_ids if eligible_branch_ids is not None else set(
        job.eligible_branches.values_list('id', flat=True)
    )

    cgpa_val = float(edu.cgpa) if edu.cgpa is not None else None
    min_cgpa = float(job.minimum_cgpa or 0)
    if min_cgpa > 0 and (cgpa_val is None or cgpa_val < min_cgpa):
        passed = False
        notes.append(f'CGPA {cgpa_val if cgpa_val is not None else "N/A"} below required {min_cgpa:.2f}')

    backlogs = int(edu.active_backlogs or 0)
    max_backlogs = int(job.maximum_active_backlogs or 0)
    if backlogs > max_backlogs:
        passed = False
        notes.append(f'{backlogs} active backlogs exceed maximum {max_backlogs}')

    if prog_ids and edu.program_id not in prog_ids:
        passed = False
        notes.append('Program not listed in job eligibility')

    if br_ids and edu.branch_id not in br_ids:
        passed = False
        notes.append('Branch not listed in job eligibility')

    if passed:
        notes.append('Meets CGPA, backlog, and academic eligibility criteria')

    acad = {
        'program': edu.program.name if getattr(edu, 'program', None) else None,
        'branch': edu.branch.name if getattr(edu, 'branch', None) else None,
        'cgpa': cgpa_val,
        'active_backlogs': backlogs,
    }
    return passed, notes, acad


def _build_fit_summary(
    *,
    eligibility_passed: bool,
    match_status: str,
    overall_pct: float | None,
    matched_req: list[str],
    missing_req: list[str],
    exp_count: int,
    proj_count: int,
) -> str:
    parts: list[str] = []
    if overall_pct is not None:
        parts.append(f'{overall_pct:.0f}% overall skill fit')
        if matched_req:
            parts.append(f"matches {', '.join(matched_req[:4])}")
        if missing_req:
            parts.append(f"missing {', '.join(missing_req[:3])}")
    elif match_status == 'insufficient_requirements':
        parts.append('Job lacks explicit required skills for weighted % scoring')
    else:
        parts.append('Limited candidate skill/resume data extracted')

    details: list[str] = []
    if proj_count > 0:
        details.append(f'{proj_count} projects')
    if exp_count > 0:
        details.append(f'{exp_count} internships/experiences')
    if not eligibility_passed:
        details.append('academic criteria alert')
    if details:
        parts.append(f"({', '.join(details)})")
    return '; '.join(parts).strip()


def evaluate_applicant_fit(
    application: Application,
    *,
    eligible_program_ids: set[int] | None = None,
    eligible_branch_ids: set[int] | None = None,
    force_refresh: bool = False,
) -> tuple[dict[str, Any], bool]:
    """Compute explainable non-PII skill match + academic eligibility summary for one applicant."""
    profile = application.student
    job = application.job

    eligibility_passed, eligibility_notes, acad = check_candidate_eligibility(
        profile,
        job,
        eligible_program_ids=eligible_program_ids,
        eligible_branch_ids=eligible_branch_ids,
    )

    analysis, cached = run_skill_gap_analysis(profile, job=job, force_refresh=force_refresh)

    exp_count = profile.experiences.count()
    resume_profile = getattr(profile, 'resume_profile', None)
    proj_count = len(resume_profile.projects or []) if resume_profile and isinstance(resume_profile.projects, list) else 0
    if proj_count == 0:
        latest_resume_ai = (
            ResumeAnalysis.objects.filter(student=profile, status=ResumeAnalysis.Status.COMPLETED)
            .order_by('-created_at')
            .first()
        )
        if latest_resume_ai and isinstance(latest_resume_ai.extracted_data, dict):
            proj_count = len(latest_resume_ai.extracted_data.get('projects') or [])

    matched_req = list(analysis.matched_required_skills or [])
    missing_req = list(analysis.missing_required_skills or [])
    matched_pref = list(analysis.matched_preferred_skills or [])
    missing_pref = list(analysis.missing_preferred_skills or [])

    full_name = f'{profile.first_name} {profile.middle_name} {profile.last_name}'.replace('  ', ' ').strip()

    fit_summary = _build_fit_summary(
        eligibility_passed=eligibility_passed,
        match_status=analysis.match_status,
        overall_pct=analysis.overall_match_percentage,
        matched_req=matched_req,
        missing_req=missing_req,
        exp_count=exp_count,
        proj_count=proj_count,
    )

    return {
        'application_id': application.id,
        'student_id': profile.id,
        'student_name': full_name,
        'register_number': profile.register_number,
        'program': acad['program'],
        'branch': acad['branch'],
        'cgpa': acad['cgpa'],
        'active_backlogs': acad['active_backlogs'],
        'application_status': application.application_status,
        'applied_at': application.applied_at.isoformat() if application.applied_at else None,
        'match_status': analysis.match_status,
        'overall_match_percentage': analysis.overall_match_percentage,
        'required_match_percentage': analysis.required_match_percentage,
        'preferred_match_percentage': analysis.preferred_match_percentage,
        'text_similarity_score': analysis.text_similarity_score,
        'matched_required_skills': matched_req,
        'missing_required_skills': missing_req,
        'matched_preferred_skills': matched_pref,
        'missing_preferred_skills': missing_pref,
        'experience_count': exp_count,
        'project_count': proj_count,
        'eligibility_passed': eligibility_passed,
        'eligibility_notes': eligibility_notes,
        'fit_summary': fit_summary,
    }, cached


def rank_job_applicants(job: Job, *, force_refresh: bool = False) -> dict[str, Any]:
    """Evaluate and rank all applicants for a recruiter-owned job posting."""
    apps = list(
        Application.objects.select_related(
            'student',
            'student__current_education',
            'student__current_education__program',
            'student__current_education__branch',
            'student__resume_profile',
            'student__documents',
            'job',
            'job__recruiter',
        )
        .prefetch_related('student__experiences', 'job__target_job_roles')
        .filter(job=job)
    )

    prog_ids = set(job.eligible_programs.values_list('id', flat=True))
    br_ids = set(job.eligible_branches.values_list('id', flat=True))
    job_skills = extract_job_skills_and_corpus(job=job)
    req_labels = [lbl for lbl, _ in job_skills['required_map'].values()]
    pref_labels = list(job_skills['preferred_map'].values())

    evaluated: list[dict[str, Any]] = []
    cached_hits = 0
    for app in apps:
        row, was_cached = evaluate_applicant_fit(
            app,
            eligible_program_ids=prog_ids,
            eligible_branch_ids=br_ids,
            force_refresh=force_refresh,
        )
        if was_cached:
            cached_hits += 1
        evaluated.append(row)

    evaluated.sort(
        key=lambda item: (
            1 if item['eligibility_passed'] else 0,
            float(item['overall_match_percentage']) if item['overall_match_percentage'] is not None else -1.0,
            float(item['required_match_percentage']) if item['required_match_percentage'] is not None else -1.0,
            float(item['cgpa']) if item['cgpa'] is not None else -1.0,
        ),
        reverse=True,
    )

    for idx, item in enumerate(evaluated, start=1):
        item['rank'] = idx

    numeric_scores = [
        float(item['overall_match_percentage'])
        for item in evaluated
        if item['overall_match_percentage'] is not None
    ]
    avg_match = round(sum(numeric_scores) / len(numeric_scores), 1) if numeric_scores else None
    strong_fit_count = sum(1 for s in numeric_scores if s >= 70.0)
    eligible_count = sum(1 for item in evaluated if item['eligibility_passed'])

    return {
        'job': {
            'id': job.id,
            'job_title': job.job_title,
            'minimum_cgpa': float(job.minimum_cgpa or 0),
            'maximum_active_backlogs': int(job.maximum_active_backlogs or 0),
            'required_skills': req_labels,
            'preferred_skills': pref_labels,
        },
        'stats': {
            'total_applicants': len(evaluated),
            'eligible_count': eligible_count,
            'strong_fit_count': strong_fit_count,
            'average_match_percentage': avg_match,
            'cached_count': cached_hits,
        },
        'ranked_applicants': evaluated,
        'disclaimer': FIT_DISCLAIMER,
    }
