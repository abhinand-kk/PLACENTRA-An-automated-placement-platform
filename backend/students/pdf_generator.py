import datetime
import io
import re
from xml.sax.saxutils import escape
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, HRFlowable, KeepTogether
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle


def _esc(value):
    """Escape XML special characters before embedding text in ReportLab Paragraphs."""
    return escape(("" if value is None else str(value)).strip())


def _clean_link_display(url):
    """Strip URL scheme and trailing slashes for compact ATS header links."""
    text = str(url or "").strip()
    text = re.sub(r'^https?://(www\.)?', '', text, flags=re.IGNORECASE)
    return text.rstrip('/')


def _format_month_year(date_val):
    """Format a date/YYYY-MM-DD value as 'Mon YYYY' (e.g. 'Jun 2026')."""
    if not date_val:
        return "Present"
    if hasattr(date_val, 'strftime'):
        return date_val.strftime('%b %Y')
    raw = str(date_val).strip()
    if len(raw) >= 7:
        try:
            parsed = datetime.date.fromisoformat(raw[:10])
            return parsed.strftime('%b %Y')
        except ValueError:
            pass
    return raw


def _split_description_bullets(text):
    """Turn multiline or multi-sentence text into clean ATS bullet strings."""
    raw = str(text or "").strip()
    if not raw:
        return []
    lines = [line.strip().replace('\r', '') for line in raw.splitlines()]
    lines = [re.sub(r'^[•\-*]\s*', '', line).strip() for line in lines if line.strip()]
    if len(lines) > 1:
        return lines
    sentences = re.split(r'(?<=[.!?])\s+(?=[A-Z0-9])', lines[0])
    return [s.strip() for s in sentences if s.strip()]


def build_resolved_skills_groups(resume_profile, experiences):
    """Return categorized skills from resume_profile or fall back cleanly to experience skills."""
    if resume_profile and isinstance(resume_profile.technical_skills, list) and resume_profile.technical_skills:
        cleaned = []
        for entry in resume_profile.technical_skills:
            if not isinstance(entry, dict):
                continue
            cat = str(entry.get('category') or 'Technical Skills').strip()
            items = [str(item).strip() for item in (entry.get('items') or []) if str(item).strip()]
            if items:
                cleaned.append({'category': cat, 'items': items})
        if cleaned:
            return cleaned

    deduped = []
    seen = set()
    for exp in experiences:
        for skill in (getattr(exp, 'skills', None) or []):
            s = str(skill or '').strip()
            if s and s.lower() not in seen:
                seen.add(s.lower())
                deduped.append(s)
    if deduped:
        return [{'category': 'Technical Skills', 'items': deduped}]
    return []


def build_default_summary(profile, current_edu, experiences, skills_groups):
    """Build a rich, strictly factual summary from verified student DB records."""
    parts = []
    flat_skills = []
    for grp in skills_groups:
        flat_skills.extend(grp.get('items', []))
    top_skills = flat_skills[:6]

    if current_edu:
        prog_name = current_edu.program.name if current_edu.program else ""
        branch_name = current_edu.branch.name if current_edu.branch else ""
        field_name = getattr(current_edu, 'field_of_study', '') or ''
        inst_obj = getattr(profile, 'institution', None)
        inst_name = inst_obj.institution_name if inst_obj else ""

        degree_label = prog_name or "Graduate"
        if branch_name and branch_name.lower() not in degree_label.lower():
            degree_label = f"{degree_label} ({branch_name})"

        qual_bits = []
        if current_edu.batch:
            qual_bits.append(f"{current_edu.batch} batch")
        if current_edu.cgpa is not None:
            qual_bits.append(f"CGPA {current_edu.cgpa}")
        if getattr(current_edu, 'active_backlogs', None) == 0:
            qual_bits.append("zero active backlogs")

        sentence = f"{degree_label} candidate"
        if inst_name:
            sentence += f" at {inst_name}"
        if qual_bits:
            sentence += f" ({', '.join(qual_bits)})"
        if top_skills:
            sentence += f" with practical experience in {', '.join(top_skills)}"
        elif field_name:
            sentence += f" focused on {field_name}"
        sentence += "."
        parts.append(sentence)

    if experiences:
        roles_list = []
        for exp in experiences[:2]:
            role_txt = f"{exp.designation} at {exp.company_name}"
            roles_list.append(role_txt)
        parts.append(
            f"Completed hands-on industry experience including {'; '.join(roles_list)}, contributing to structured implementation, testing, and collaborative project delivery."
        )
    elif current_edu:
        parts.append(
            "Equipped with strong academic problem-solving fundamentals and seeking campus placement opportunities to contribute effectively to engineering and software delivery teams."
        )

    return " ".join(parts).strip()


class StudentResumePDFGenerator:
    """
    Generates a clean, well-proportioned single-column ATS-friendly A4 PDF Resume
    for a PLACENTRA student. Strictly consumes real Django DB records.
    """

    def __init__(self, student_profile):
        self.profile = student_profile

    def generate(self):
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            leftMargin=34,
            rightMargin=34,
            topMargin=26,
            bottomMargin=26,
        )

        styles = getSampleStyleSheet()
        INK_BLACK = colors.HexColor('#111827')
        INK_BODY = colors.HexColor('#1F2937')
        INK_MUTED = colors.HexColor('#374151')
        RULE_COLOR = colors.HexColor('#111827')

        styles.add(ParagraphStyle(
            name='ATSNameHeader',
            fontName='Helvetica-Bold',
            fontSize=18.5,
            leading=22,
            alignment=1,
            textColor=INK_BLACK,
            spaceAfter=2,
        ))
        styles.add(ParagraphStyle(
            name='ATSContactLine',
            fontName='Helvetica',
            fontSize=9.3,
            leading=12.8,
            alignment=1,
            textColor=INK_BODY,
        ))
        styles.add(ParagraphStyle(
            name='ATSSectionHeading',
            fontName='Helvetica-Bold',
            fontSize=10.6,
            leading=13.2,
            textColor=INK_BLACK,
            spaceBefore=8,
            spaceAfter=2,
        ))
        styles.add(ParagraphStyle(
            name='ATSSummaryBody',
            fontName='Helvetica',
            fontSize=9.5,
            leading=12.9,
            textColor=INK_BODY,
            spaceAfter=3,
        ))
        styles.add(ParagraphStyle(
            name='ATSEntryHeader',
            fontName='Helvetica',
            fontSize=9.6,
            leading=12.8,
            textColor=INK_BLACK,
            spaceBefore=2,
            spaceAfter=1,
        ))
        styles.add(ParagraphStyle(
            name='ATSEntrySubline',
            fontName='Helvetica-Oblique',
            fontSize=9.2,
            leading=12.2,
            textColor=INK_MUTED,
            spaceAfter=1.5,
        ))
        styles.add(ParagraphStyle(
            name='ATSEntryMeta',
            fontName='Helvetica',
            fontSize=9.0,
            leading=12,
            textColor=INK_MUTED,
            spaceAfter=2.5,
        ))
        styles.add(ParagraphStyle(
            name='ATSBullet',
            fontName='Helvetica',
            fontSize=9.4,
            leading=12.7,
            leftIndent=14,
            firstLineIndent=-9,
            textColor=INK_BODY,
            spaceAfter=1.5,
        ))

        story = []

        def add_section_heading(title):
            story.append(Paragraph(_esc(title.upper()), styles['ATSSectionHeading']))
            story.append(HRFlowable(
                width='100%',
                thickness=0.85,
                color=RULE_COLOR,
                spaceBefore=0,
                spaceAfter=4,
            ))

        resume_profile = getattr(self.profile, 'resume_profile', None)
        contact = getattr(self.profile, 'contact', None)
        current_edu = getattr(self.profile, 'current_education', None)
        prev_edus = list(self.profile.previous_educations.all())
        experiences = list(self.profile.experiences.all())

        # --- CENTERED CANDIDATE HEADER ---
        full_name = " ".join(
            part for part in [self.profile.first_name, self.profile.middle_name, self.profile.last_name] if part
        ).strip()
        story.append(Paragraph(_esc(full_name.upper() or "STUDENT CANDIDATE"), styles['ATSNameHeader']))

        contact_parts = []
        if contact:
            loc_parts = [p for p in [contact.city or contact.district, contact.state, contact.country] if p]
            if loc_parts:
                contact_parts.append(_esc(", ".join(loc_parts)))
            if contact.mobile_number:
                contact_parts.append(_esc(contact.mobile_number))
            email_addr = contact.primary_email or contact.personal_email
            if email_addr:
                contact_parts.append(_esc(email_addr))
        if contact_parts:
            story.append(Paragraph(" &nbsp;|&nbsp; ".join(contact_parts), styles['ATSContactLine']))

        link_parts = []
        if resume_profile:
            for raw_link in [resume_profile.linkedin_url, resume_profile.github_url, resume_profile.portfolio_url]:
                cleaned_link = _clean_link_display(raw_link)
                if cleaned_link:
                    link_parts.append(_esc(cleaned_link))
        if link_parts:
            story.append(Paragraph(" &nbsp;|&nbsp; ".join(link_parts), styles['ATSContactLine']))

        story.append(Spacer(1, 5))

        # --- PROFESSIONAL SUMMARY ---
        skills_groups = build_resolved_skills_groups(resume_profile, experiences)
        custom_summary = (resume_profile.professional_summary or "").strip() if resume_profile else ""
        summary_text = custom_summary or build_default_summary(self.profile, current_edu, experiences, skills_groups)
        if summary_text:
            add_section_heading("PROFESSIONAL SUMMARY")
            story.append(Paragraph(_esc(summary_text), styles['ATSSummaryBody']))

        # --- TECHNICAL SKILLS ---
        if skills_groups:
            add_section_heading("TECHNICAL SKILLS")
            for group in skills_groups:
                cat = _esc(group['category'])
                items = _esc(", ".join(group['items']))
                story.append(Paragraph(f"&bull;&nbsp;&nbsp;<b>{cat}:</b> {items}", styles['ATSBullet']))

        # --- EXPERIENCE ---
        if experiences:
            add_section_heading("EXPERIENCE")
            for exp in experiences:
                start_str = _format_month_year(exp.start_date)
                end_str = _format_month_year(exp.end_date)
                date_range = start_str if start_str == end_str else f"{start_str} – {end_str}"
                emp_type = exp.employment_type.name if getattr(exp, 'employment_type', None) else ""
                loc = str(getattr(exp, 'location', '') or '').strip()

                title_bits = [f"<b>{_esc(exp.designation)}</b>" + (f" ({_esc(emp_type)})" if emp_type else "")]
                title_bits.append(_esc(exp.company_name))
                if loc:
                    title_bits.append(_esc(loc))
                title_bits.append(_esc(date_range))

                block = [Paragraph(" | ".join(title_bits), styles['ATSEntryHeader'])]

                bullets = _split_description_bullets(exp.description)
                for bullet in bullets:
                    block.append(Paragraph(f"&bull;&nbsp;&nbsp;{_esc(bullet)}", styles['ATSBullet']))

                exp_skills = [str(s).strip() for s in (getattr(exp, 'skills', None) or []) if str(s).strip()]
                if exp_skills:
                    block.append(Paragraph(
                        f"&bull;&nbsp;&nbsp;<b>Technologies &amp; Skills:</b> {_esc(', '.join(exp_skills))}",
                        styles['ATSBullet']
                    ))

                block.append(Spacer(1, 4))
                story.append(KeepTogether(block))

        # --- PROJECTS ---
        projects = []
        if resume_profile and isinstance(resume_profile.projects, list):
            projects = [p for p in resume_profile.projects if isinstance(p, dict) and str(p.get('title') or '').strip()]
        if projects:
            add_section_heading("PROJECTS")
            for proj in projects:
                title = _esc(proj.get('title', ''))
                stack = str(proj.get('tech_stack') or '').strip()
                header_line = f"<b>{title}</b>" + (f" | {_esc(stack)}" if stack else "")
                block = [Paragraph(header_line, styles['ATSEntryHeader'])]
                for bullet in (proj.get('bullets') or []):
                    b_text = str(bullet or '').strip()
                    if b_text:
                        block.append(Paragraph(f"&bull;&nbsp;&nbsp;{_esc(b_text)}", styles['ATSBullet']))
                block.append(Spacer(1, 4))
                story.append(KeepTogether(block))

        # --- EDUCATION ---
        if current_edu or prev_edus:
            add_section_heading("EDUCATION")

            if current_edu:
                prog_name = current_edu.program.name if current_edu.program else "Degree Program"
                branch_name = current_edu.branch.name if current_edu.branch else ""
                if branch_name and branch_name.lower() not in prog_name.lower():
                    degree_title = f"{prog_name} ({branch_name})"
                else:
                    degree_title = prog_name

                start_yr = str(current_edu.start_date.year) if current_edu.start_date else ""
                end_yr = str(current_edu.end_date.year) if current_edu.end_date else ""
                years_str = ""
                if start_yr and end_yr:
                    years_str = f"{start_yr} – {end_yr} (Expected)"
                elif current_edu.batch:
                    years_str = str(current_edu.batch)

                line1_parts = [f"<b>{_esc(degree_title)}</b>"]
                if years_str:
                    line1_parts.append(_esc(years_str))
                if current_edu.cgpa is not None:
                    line1_parts.append(f"CGPA: {_esc(current_edu.cgpa)} / 10.00")
                story.append(Paragraph(" | ".join(line1_parts), styles['ATSEntryHeader']))

                inst_obj = getattr(self.profile, 'institution', None)
                inst_name = inst_obj.institution_name if inst_obj else ""
                univ_name = inst_obj.affiliated_university if (inst_obj and inst_obj.affiliated_university) else ""
                sub_parts = [_esc(p) for p in [inst_name, univ_name] if p]
                if sub_parts:
                    story.append(Paragraph(" | ".join(sub_parts), styles['ATSEntrySubline']))

                meta_parts = []
                if getattr(current_edu, 'field_of_study', None):
                    meta_parts.append(f"Field of Study: {_esc(current_edu.field_of_study)}")
                if getattr(current_edu, 'semester', None):
                    meta_parts.append(f"Semester {_esc(current_edu.semester)}")
                if getattr(current_edu, 'active_backlogs', None) is not None:
                    meta_parts.append(f"Active Backlogs: {_esc(current_edu.active_backlogs)}")
                if meta_parts:
                    story.append(Paragraph(" | ".join(meta_parts), styles['ATSEntryMeta']))

            for prev in prev_edus:
                qual_name = prev.qualification_type.name if prev.qualification_type else "Academic Qualification"
                line1_parts = [f"<b>{_esc(qual_name)}</b>"]
                if prev.year_of_passing:
                    line1_parts.append(f"Batch {_esc(prev.year_of_passing)}")
                if prev.percentage is not None:
                    line1_parts.append(f"Score: {_esc(prev.percentage)}%")
                story.append(Paragraph(" | ".join(line1_parts), styles['ATSEntryHeader']))

                sub_parts = [_esc(p) for p in [prev.institution_name, prev.board_or_university] if p]
                if sub_parts:
                    story.append(Paragraph(" | ".join(sub_parts), styles['ATSEntrySubline']))

        # --- CERTIFICATIONS AND ACHIEVEMENTS ---
        certs = []
        if resume_profile and isinstance(resume_profile.certifications_achievements, list):
            certs = [str(c).strip() for c in resume_profile.certifications_achievements if str(c).strip()]
        if certs:
            add_section_heading("CERTIFICATIONS AND ACHIEVEMENTS")
            for cert in certs:
                story.append(Paragraph(f"&bull;&nbsp;&nbsp;{_esc(cert)}", styles['ATSBullet']))

        doc.build(story)
        pdf_value = buffer.getvalue()
        buffer.close()
        return pdf_value
