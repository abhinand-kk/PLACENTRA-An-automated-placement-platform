import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Download,
  AlertTriangle,
  ArrowRight,
  Edit3,
  Plus,
  Trash2,
  Save,
  X,
  CheckCircle2,
  Sparkles,
  FileText,
  Layers,
} from 'lucide-react';
import api from '../../services/api';
import './StudentResume.css';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthYear(dateStr) {
  if (!dateStr) return 'Present';
  const match = /^(\d{4})-(\d{2})/.exec(String(dateStr).trim());
  if (match) {
    const year = match[1];
    const monthIdx = parseInt(match[2], 10) - 1;
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${MONTHS_SHORT[monthIdx]} ${year}`;
    }
  }
  return String(dateStr);
}

function cleanLinkDisplay(url) {
  return String(url || '')
    .trim()
    .replace(/^https?:\/\/(www\.)?/i, '')
    .replace(/\/+$/, '');
}

function splitDescriptionBullets(text) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[•\-*]\s*/, '').trim())
    .filter(Boolean);
  if (lines.length > 1) return lines;
  return lines[0]
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function resolveSkillsGroups(atsResume, experiences) {
  const saved = atsResume?.technical_skills;
  if (Array.isArray(saved) && saved.length > 0) {
    const valid = saved
      .filter((entry) => entry && Array.isArray(entry.items) && entry.items.length > 0)
      .map((entry) => ({
        category: (entry.category || 'Technical Skills').trim(),
        items: entry.items.map((item) => String(item).trim()).filter(Boolean),
      }))
      .filter((entry) => entry.items.length > 0);
    if (valid.length > 0) return valid;
  }

  const deduped = [];
  const seen = new Set();
  (experiences || []).forEach((exp) => {
    (exp?.skills || []).forEach((skill) => {
      const s = String(skill || '').trim();
      if (s && !seen.has(s.toLowerCase())) {
        seen.add(s.toLowerCase());
        deduped.push(s);
      }
    });
  });
  return deduped.length > 0 ? [{ category: 'Technical Skills', items: deduped }] : [];
}

function buildDefaultSummary(profile, currentEducation, experiences, skillsGroups) {
  const parts = [];
  const flatSkills = skillsGroups.flatMap((g) => g.items).slice(0, 6);

  if (currentEducation) {
    const progName = currentEducation.program_detail?.name || currentEducation.degree_name || 'Graduate';
    const branchName = currentEducation.branch_detail?.name || '';
    const fieldName = currentEducation.field_of_study || '';
    const instName = profile?.institution_detail?.institution_name || profile?.institution_name || '';

    const qualBits = [];
    if (currentEducation.batch) qualBits.push(`${currentEducation.batch} batch`);
    if (currentEducation.cgpa !== undefined && currentEducation.cgpa !== null && currentEducation.cgpa !== '') {
      qualBits.push(`CGPA ${currentEducation.cgpa}`);
    }
    if (currentEducation.active_backlogs === 0) qualBits.push('zero active backlogs');

    const qualStr = qualBits.length > 0 ? ` (${qualBits.join(', ')})` : '';
    const degreeLabel =
      branchName && !progName.toLowerCase().includes(branchName.toLowerCase())
        ? `${progName} (${branchName})`
        : progName;

    let firstSentence = `${degreeLabel} candidate`;
    if (instName) firstSentence += ` at ${instName}`;
    firstSentence += qualStr;
    if (flatSkills.length > 0) {
      firstSentence += ` with practical experience in ${flatSkills.join(', ')}`;
    } else if (fieldName) {
      firstSentence += ` focused on ${fieldName}`;
    }
    firstSentence += '.';
    parts.push(firstSentence);
  }

  if (experiences && experiences.length > 0) {
    const rolesList = experiences.slice(0, 2).map((exp) => `${exp.designation} at ${exp.company_name}`);
    parts.push(
      `Completed hands-on industry experience including ${rolesList.join('; ')}, contributing to structured implementation, testing, and collaborative project delivery.`
    );
  } else if (currentEducation) {
    parts.push(
      'Equipped with strong academic problem-solving fundamentals and seeking campus placement opportunities to contribute effectively to engineering and software delivery teams.'
    );
  }

  return parts.join(' ').trim();
}

function createEditorDraft(ats) {
  const skills = Array.isArray(ats?.technical_skills)
    ? ats.technical_skills.map((s) => ({
        category: s.category || '',
        itemsText: Array.isArray(s.items) ? s.items.join(', ') : String(s.items || ''),
      }))
    : [];
  const projects = Array.isArray(ats?.projects)
    ? ats.projects.map((p) => ({
        title: p.title || '',
        tech_stack: p.tech_stack || '',
        bulletsText: Array.isArray(p.bullets) ? p.bullets.join('\n') : String(p.bullets || ''),
      }))
    : [];
  const certsText = Array.isArray(ats?.certifications_achievements)
    ? ats.certifications_achievements.join('\n')
    : '';
  return {
    linkedin_url: ats?.linkedin_url || '',
    github_url: ats?.github_url || '',
    portfolio_url: ats?.portfolio_url || '',
    professional_summary: ats?.professional_summary || '',
    skills,
    projects,
    certsText,
  };
}

export default function StudentResume({ onNavigateTab }) {
  const [searchParams] = useSearchParams();
  const isDemoMode = searchParams.get('demo') === 'panel';

  const [resumeData, setResumeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState(() => createEditorDraft(null));
  const [savingBuilder, setSavingBuilder] = useState(false);
  const [aiDrafting, setAiDrafting] = useState(false);
  const [builderFeedback, setBuilderFeedback] = useState({ type: '', text: '' });

  const fetchResumeData = useCallback(async () => {
    setLoading(true);
    setError(null);

    if (isDemoMode) {
      const demoData = {
        profile: {
          first_name: 'Maya',
          middle_name: '',
          last_name: 'Joseph (Demo)',
          university_reg_no: 'RIT25MCA-1042',
          institution_detail: {
            institution_name: 'Riverstone Institute of Technology (Demo)',
            affiliated_university: 'State Technological University',
          },
        },
        contact: {
          primary_email: 'maya.joseph@example.test',
          mobile_number: '+91 98765 43210',
          city: 'Tech Zone',
          state: 'Kerala',
          country: 'India',
        },
        current_education: {
          program_detail: { name: 'Master of Computer Applications (MCA)' },
          branch_detail: { name: 'Computer Applications' },
          cgpa: '8.72',
          start_date: '2025-08-01',
          end_date: '2027-06-30',
          batch: '2025-2027',
        },
        previous_educations: [
          {
            id: 1,
            qualification_type_detail: { name: 'Bachelor of Computer Applications (BCA)' },
            institution_name: 'Riverstone College of Arts & Science (Demo)',
            board_or_university: 'State Technological University',
            percentage: '85.00',
            year_of_passing: 2025,
          },
        ],
        experiences: [
          {
            id: 1,
            company_name: 'Apex Web Labs (Demo)',
            designation: 'Frontend Engineering Intern',
            employment_type_detail: { name: 'Internship' },
            location: 'Kochi (Remote)',
            start_date: '2026-06-01',
            end_date: '2026-09-30',
            description:
              'Architected modular React component hierarchies with accessible ARIA tokens.\nIntegrated RESTful APIs using Axios interceptors and reduced initial bundle load times by 22%.',
            skills: ['React', 'JavaScript', 'REST APIs', 'CSS3'],
          },
        ],
        ats_resume: {
          linkedin_url: 'linkedin.com/in/maya-joseph-demo',
          github_url: 'github.com/maya-joseph-demo',
          portfolio_url: '',
          professional_summary:
            'MCA candidate (2025–2027 batch, CGPA 8.72) with hands-on experience in React, Python, Django REST Framework, and PostgreSQL web application development.',
          technical_skills: [
            { category: 'Programming Languages', items: ['Python', 'JavaScript', 'SQL', 'HTML5', 'CSS3'] },
            { category: 'Frameworks & Tools', items: ['React', 'Django', 'Django REST Framework', 'PostgreSQL', 'Git'] },
          ],
          projects: [
            {
              title: 'Campus Placement Portal (Sample)',
              tech_stack: 'Python, Django, React, PostgreSQL',
              bullets: [
                'Implemented role-based placement workflows for students, recruiters, and placement officers.',
                'Built ATS-structured PDF resume generation using ReportLab.',
              ],
            },
          ],
          certifications_achievements: [
            'NPTEL Certification – Database Management Systems',
            'Finalist – State Level MCA Coding Hackathon 2025',
          ],
        },
        documents: [],
        completion_percentage: 95,
        missing_sections: [],
      };
      setResumeData(demoData);
      setDraft(createEditorDraft(demoData.ats_resume));
      setLoading(false);
      return;
    }

    try {
      const res = await api.get('/api/v1/students/resume/');
      setResumeData(res.data);
      setDraft(createEditorDraft(res.data?.ats_resume));
    } catch (err) {
      console.error('Error fetching resume data:', err);
      setError('Failed to load resume details. Please ensure your student profile exists.');
    } finally {
      setLoading(false);
    }
  }, [isDemoMode]);

  useEffect(() => {
    fetchResumeData();
  }, [fetchResumeData]);

  const handleDownloadPDF = async () => {
    if (isDemoMode) {
      alert(
        'DEMO MODE: Sample ATS resume preview for Maya Joseph (Demo). Fictional demonstration preview only — no actual PDF download triggered.'
      );
      return;
    }

    try {
      setDownloading(true);
      const response = await api.get('/api/v1/students/resume/download/', {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;

      const firstName = resumeData?.profile?.first_name || 'Student';
      const lastName = resumeData?.profile?.last_name || 'Resume';
      link.setAttribute('download', `${firstName}_${lastName}_Resume.pdf`);

      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('PDF Download error:', err);
      alert('Failed to download PDF resume. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const handleSaveBuilder = async (e) => {
    e.preventDefault();
    setBuilderFeedback({ type: '', text: '' });

    const payload = {
      linkedin_url: draft.linkedin_url.trim(),
      github_url: draft.github_url.trim(),
      portfolio_url: draft.portfolio_url.trim(),
      professional_summary: draft.professional_summary.trim(),
      technical_skills: draft.skills
        .map((s) => ({
          category: s.category.trim() || 'Technical Skills',
          items: s.itemsText
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
        }))
        .filter((s) => s.items.length > 0),
      projects: draft.projects
        .map((p) => ({
          title: p.title.trim(),
          tech_stack: p.tech_stack.trim(),
          bullets: p.bulletsText
            .split(/\r?\n/)
            .map((b) => b.trim().replace(/^[•\-*]\s*/, '').trim())
            .filter(Boolean),
        }))
        .filter((p) => p.title),
      certifications_achievements: draft.certsText
        .split(/\r?\n/)
        .map((c) => c.trim().replace(/^[•\-*]\s*/, '').trim())
        .filter(Boolean),
    };

    if (isDemoMode) {
      setResumeData((prev) => ({ ...prev, ats_resume: payload }));
      setBuilderFeedback({ type: 'success', text: 'Demo preview updated locally.' });
      setEditorOpen(false);
      return;
    }

    try {
      setSavingBuilder(true);
      const res = await api.put('/api/v1/students/resume/builder/', payload);
      setResumeData((prev) => ({ ...prev, ats_resume: res.data }));
      setDraft(createEditorDraft(res.data));
      setBuilderFeedback({
        type: 'success',
        text: 'ATS resume sections saved! Both your preview and PDF download are updated.',
      });
      setEditorOpen(false);
    } catch (err) {
      console.error('Failed to save ATS resume details:', err);
      const detail = err.response?.data ? JSON.stringify(err.response.data) : 'Please check your inputs and retry.';
      setBuilderFeedback({ type: 'error', text: `Could not save ATS sections: ${detail}` });
    } finally {
      setSavingBuilder(false);
    }
  };

  const handleLoadStandardSkillCategories = () => {
    const existingCats = new Set(draft.skills.map((s) => s.category.trim().toLowerCase()));
    const starters = [
      { category: 'Programming Languages', itemsText: '' },
      { category: 'Web Technologies', itemsText: '' },
      { category: 'Databases', itemsText: '' },
      { category: 'Tools & Platforms', itemsText: '' },
    ].filter((row) => !existingCats.has(row.category.toLowerCase()));

    if (starters.length === 0) {
      setBuilderFeedback({ type: 'success', text: 'Standard skill categories are already loaded in your editor.' });
      return;
    }
    setDraft((prev) => ({ ...prev, skills: [...prev.skills, ...starters] }));
    setBuilderFeedback({
      type: 'success',
      text: 'Added standard ATS skill categories. Fill in your technologies and save.',
    });
  };

  const handleImportFromScan = () => {
    const ext = resumeData?.scanned_extract;
    if (!ext?.available) return;

    const extractedSkills = Array.isArray(ext.skills) ? ext.skills.filter(Boolean) : [];
    const extractedProjects = Array.isArray(ext.projects)
      ? ext.projects
          .filter((p) => p && p.title)
          .map((p) => ({
            title: p.title,
            tech_stack: Array.isArray(p.technologies) ? p.technologies.join(', ') : '',
            bulletsText: p.description && p.description !== 'Unavailable' ? p.description : '',
          }))
      : [];

    setDraft((prev) => {
      const existingSkillNames = new Set(
        prev.skills.flatMap((s) =>
          s.itemsText
            .split(',')
            .map((x) => x.trim().toLowerCase())
            .filter(Boolean)
        )
      );
      const missingSkills = extractedSkills.filter((s) => !existingSkillNames.has(s.toLowerCase()));
      const nextSkills =
        missingSkills.length > 0
          ? [...prev.skills, { category: 'Technical Skills', itemsText: missingSkills.join(', ') }]
          : prev.skills;

      const existingTitles = new Set(prev.projects.map((p) => p.title.trim().toLowerCase()));
      const missingProjects = extractedProjects.filter((p) => !existingTitles.has(p.title.trim().toLowerCase()));
      const nextProjects = [...prev.projects, ...missingProjects];

      return {
        ...prev,
        skills: nextSkills,
        projects: nextProjects,
      };
    });

    setBuilderFeedback({
      type: 'success',
      text: 'Imported extracted skills & projects from your Smart Resume Scan. Review below and click Save ATS Sections.',
    });
  };

  const handleAIDraft = async () => {
    setBuilderFeedback({ type: '', text: '' });
    if (isDemoMode) {
      setBuilderFeedback({
        type: 'success',
        text: 'DEMO MODE: AI polish runs against your verified database profile and Gemini in live student accounts.',
      });
      return;
    }

    const reqPayload = {
      professional_summary: draft.professional_summary.trim(),
      technical_skills: draft.skills
        .map((s) => ({
          category: s.category.trim() || 'Technical Skills',
          items: s.itemsText
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
        }))
        .filter((s) => s.items.length > 0),
      projects: draft.projects
        .map((p) => ({
          title: p.title.trim(),
          tech_stack: p.tech_stack.trim(),
          bullets: p.bulletsText
            .split(/\r?\n/)
            .map((b) => b.trim().replace(/^[•\-*]\s*/, '').trim())
            .filter(Boolean),
        }))
        .filter((p) => p.title),
    };

    try {
      setAiDrafting(true);
      const res = await api.post('/api/v1/students/resume/builder/ai-draft/', reqPayload);
      const aiData = res.data || {};
      setDraft((prev) => ({
        ...prev,
        professional_summary: aiData.professional_summary || prev.professional_summary,
        skills:
          Array.isArray(aiData.technical_skills) && aiData.technical_skills.length > 0
            ? aiData.technical_skills.map((s) => ({
                category: s.category || 'Technical Skills',
                itemsText: Array.isArray(s.items) ? s.items.join(', ') : '',
              }))
            : prev.skills,
        projects:
          Array.isArray(aiData.projects) && aiData.projects.length > 0
            ? aiData.projects.map((p) => ({
                title: p.title || '',
                tech_stack: p.tech_stack || '',
                bulletsText: Array.isArray(p.bullets) ? p.bullets.join('\n') : '',
              }))
            : prev.projects,
      }));
      setBuilderFeedback({
        type: 'success',
        text: 'AI draft populated into the editor using your verified profile details. Review carefully and click Save ATS Sections to apply.',
      });
    } catch (err) {
      console.error('AI draft failed:', err);
      const msg = err.response?.data?.error || 'Could not generate AI draft right now. Please edit manually and save.';
      setBuilderFeedback({ type: 'error', text: msg });
    } finally {
      setAiDrafting(false);
    }
  };

  if (loading) {
    return (
      <div className="resume-loading-container">
        <div className="spinner"></div>
        <p>Generating your ATS resume preview...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="resume-error-container">
        <AlertTriangle size={36} className="error-icon" />
        <h3>Resume Preview Unavailable</h3>
        <p>{error}</p>
        <button className="btn-retry" onClick={fetchResumeData}>
          Retry Loading
        </button>
      </div>
    );
  }

  const {
    profile,
    contact,
    current_education,
    previous_educations,
    experiences,
    ats_resume,
    scanned_extract,
    completion_percentage,
    missing_sections,
  } = resumeData || {};

  const fullName = [profile?.first_name, profile?.middle_name, profile?.last_name].filter(Boolean).join(' ');
  const contactParts = [];
  if (contact) {
    const loc = [contact.city || contact.district, contact.state, contact.country].filter(Boolean).join(', ');
    if (loc) contactParts.push(loc);
    if (contact.mobile_number) contactParts.push(contact.mobile_number);
    const emailAddr = contact.primary_email || contact.personal_email;
    if (emailAddr) contactParts.push(emailAddr);
  }

  const linkParts = [ats_resume?.linkedin_url, ats_resume?.github_url, ats_resume?.portfolio_url]
    .map(cleanLinkDisplay)
    .filter(Boolean);

  const skillsGroups = resolveSkillsGroups(ats_resume, experiences);
  const summaryText =
    (ats_resume?.professional_summary || '').trim() ||
    buildDefaultSummary(profile, current_education, experiences, skillsGroups);
  const projectsList = (ats_resume?.projects || []).filter((p) => p && p.title);
  const certsList = (ats_resume?.certifications_achievements || []).filter(Boolean);

  const instObj = profile?.institution_detail;
  const instLine = [
    instObj?.institution_name || profile?.institution_name,
    instObj?.affiliated_university,
  ]
    .filter(Boolean)
    .join(' | ');

  const currentDegreeName = (() => {
    if (!current_education) return '';
    const prog = current_education.program_detail?.name || current_education.degree_name || 'Degree Program';
    const branch = current_education.branch_detail?.name || '';
    if (branch && !prog.toLowerCase().includes(branch.toLowerCase())) {
      return `${prog} (${branch})`;
    }
    return prog;
  })();

  const currentYears = (() => {
    if (!current_education) return '';
    const sy = current_education.start_date ? String(current_education.start_date).slice(0, 4) : '';
    const ey = current_education.end_date ? String(current_education.end_date).slice(0, 4) : '';
    if (sy && ey) return `${sy} – ${ey} (Expected)`;
    return current_education.batch || '';
  })();

  return (
    <div className="student-resume-wrapper">
      {/* Top Header & Actions */}
      <div className="resume-top-banner">
        <div className="resume-header-info">
          <h2>{isDemoMode ? 'Official ATS Resume (Sample Preview)' : 'My ATS-Friendly Placement Resume'}</h2>
          <p>
            {isDemoMode
              ? 'PRESENTATION SAMPLE PREVIEW — Fictional candidate profile for Maya Joseph (Demo). No actual student data or personal documents are shown.'
              : 'Single-column ATS layout generated cleanly from your verified profile and custom ATS sections.'}
          </p>
        </div>

        <div className="resume-header-actions">
          <div className="completion-badge-pill">
            <span className="completion-label">Completeness:</span>
            <div className="progress-bar-small">
              <div className="progress-fill" style={{ width: `${completion_percentage || 0}%` }}></div>
            </div>
            <span className="completion-val">{completion_percentage || 0}%</span>
          </div>

          <button
            type="button"
            className="btn-edit-ats"
            onClick={() => {
              setBuilderFeedback({ type: '', text: '' });
              setEditorOpen((prev) => !prev);
            }}
          >
            {editorOpen ? <X size={16} /> : <Edit3 size={16} />}
            <span>{editorOpen ? 'Close ATS Editor' : 'Customize ATS Sections'}</span>
          </button>

          <button type="button" className="btn-download-pdf" onClick={handleDownloadPDF} disabled={downloading}>
            <Download size={18} />
            <span>{downloading ? 'Generating PDF...' : 'Download ATS PDF'}</span>
          </button>
        </div>
      </div>

      {builderFeedback.text && (
        <div
          className={`ats-feedback-banner ${builderFeedback.type === 'error' ? 'error' : 'success'}`}
          role="status"
        >
          {builderFeedback.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          <span>{builderFeedback.text}</span>
        </div>
      )}

      {/* Collapsible ATS Resume Sections Editor */}
      {editorOpen && (
        <form className="ats-builder-card" onSubmit={handleSaveBuilder}>
          <div className="ats-builder-head">
            <div>
              <h3>Customize ATS Resume Sections</h3>
              <p>
                Education &amp; Work Experience sync automatically from your Student Profile. Add your links, summary,
                categorized skills, projects, and achievements here.
              </p>
            </div>
            <div className="ats-assistant-actions">
              {scanned_extract?.available && (
                <button
                  type="button"
                  className="btn-ats-helper"
                  onClick={handleImportFromScan}
                >
                  <FileText size={14} />
                  <span>Import from Resume Scan</span>
                </button>
              )}
              <button
                type="button"
                className="btn-ats-helper"
                onClick={handleLoadStandardSkillCategories}
              >
                <Layers size={14} />
                <span>Standard Skill Categories</span>
              </button>
              <button
                type="button"
                className="btn-ats-ai-polish"
                onClick={handleAIDraft}
                disabled={aiDrafting}
              >
                <Sparkles size={14} />
                <span>{aiDrafting ? 'Polishing with AI...' : 'Draft & Polish with AI'}</span>
              </button>
            </div>
          </div>

          <div className="ats-builder-grid-3">
            <div className="ats-field">
              <label>LinkedIn Profile URL</label>
              <input
                type="text"
                placeholder="e.g. linkedin.com/in/yourname"
                value={draft.linkedin_url}
                onChange={(e) => setDraft({ ...draft, linkedin_url: e.target.value })}
              />
            </div>
            <div className="ats-field">
              <label>GitHub Profile URL</label>
              <input
                type="text"
                placeholder="e.g. github.com/username"
                value={draft.github_url}
                onChange={(e) => setDraft({ ...draft, github_url: e.target.value })}
              />
            </div>
            <div className="ats-field">
              <label>Portfolio Website (Optional)</label>
              <input
                type="text"
                placeholder="e.g. yourname.dev"
                value={draft.portfolio_url}
                onChange={(e) => setDraft({ ...draft, portfolio_url: e.target.value })}
              />
            </div>
          </div>

          <div className="ats-field">
            <label>Professional Summary (Leave blank to auto-generate from your Education &amp; Experience)</label>
            <textarea
              rows={3}
              placeholder="e.g. MCA candidate (2027 batch, CGPA 8.86) with hands-on experience in Python, Django, React, and PostgreSQL..."
              value={draft.professional_summary}
              onChange={(e) => setDraft({ ...draft, professional_summary: e.target.value })}
            />
          </div>

          <div className="ats-builder-section">
            <div className="ats-section-bar">
              <label>Technical Skills (Grouped by Category)</label>
              <button
                type="button"
                className="btn-ats-add"
                onClick={() =>
                  setDraft({
                    ...draft,
                    skills: [...draft.skills, { category: '', itemsText: '' }],
                  })
                }
              >
                <Plus size={14} /> Add Skill Category
              </button>
            </div>
            {draft.skills.length === 0 && (
              <p className="ats-helper-muted">
                No custom skill groups added yet. Skills from your recorded Experiences will appear automatically unless
                you add categories here.
              </p>
            )}
            {draft.skills.map((row, idx) => (
              <div key={idx} className="ats-repeat-row">
                <input
                  type="text"
                  placeholder="Category (e.g. Programming Languages)"
                  value={row.category}
                  onChange={(e) => {
                    const next = [...draft.skills];
                    next[idx] = { ...next[idx], category: e.target.value };
                    setDraft({ ...draft, skills: next });
                  }}
                />
                <input
                  type="text"
                  placeholder="Comma-separated skills (e.g. Python, SQL, React, Django)"
                  value={row.itemsText}
                  onChange={(e) => {
                    const next = [...draft.skills];
                    next[idx] = { ...next[idx], itemsText: e.target.value };
                    setDraft({ ...draft, skills: next });
                  }}
                />
                <button
                  type="button"
                  className="btn-ats-remove"
                  title="Remove skill group"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      skills: draft.skills.filter((_, i) => i !== idx),
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>

          <div className="ats-builder-section">
            <div className="ats-section-bar">
              <label>Projects</label>
              <button
                type="button"
                className="btn-ats-add"
                onClick={() =>
                  setDraft({
                    ...draft,
                    projects: [...draft.projects, { title: '', tech_stack: '', bulletsText: '' }],
                  })
                }
              >
                <Plus size={14} /> Add Project
              </button>
            </div>
            {draft.projects.length === 0 && (
              <p className="ats-helper-muted">Click &ldquo;Add Project&rdquo; to include academic or personal projects.</p>
            )}
            {draft.projects.map((proj, idx) => (
              <div key={idx} className="ats-project-editor">
                <div className="ats-project-top">
                  <input
                    type="text"
                    placeholder="Project Title (e.g. PLACENTRA – Placement Platform)"
                    value={proj.title}
                    onChange={(e) => {
                      const next = [...draft.projects];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setDraft({ ...draft, projects: next });
                    }}
                  />
                  <input
                    type="text"
                    placeholder="Tech Stack (e.g. Python, Django, React, PostgreSQL)"
                    value={proj.tech_stack}
                    onChange={(e) => {
                      const next = [...draft.projects];
                      next[idx] = { ...next[idx], tech_stack: e.target.value };
                      setDraft({ ...draft, projects: next });
                    }}
                  />
                  <button
                    type="button"
                    className="btn-ats-remove"
                    title="Remove project"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        projects: draft.projects.filter((_, i) => i !== idx),
                      })
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <textarea
                  rows={3}
                  placeholder="Key highlights (one bullet point per line)"
                  value={proj.bulletsText}
                  onChange={(e) => {
                    const next = [...draft.projects];
                    next[idx] = { ...next[idx], bulletsText: e.target.value };
                    setDraft({ ...draft, projects: next });
                  }}
                />
              </div>
            ))}
          </div>

          <div className="ats-field">
            <label>Certifications and Achievements (One item per line)</label>
            <textarea
              rows={4}
              placeholder="NPTEL Certificates – Machine Learning; Blockchain&#10;Smart India Hackathon 2025 (Certificate of Appreciation)"
              value={draft.certsText}
              onChange={(e) => setDraft({ ...draft, certsText: e.target.value })}
            />
          </div>

          <div className="ats-builder-actions">
            <button type="button" className="btn-ats-cancel" onClick={() => setEditorOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-download-pdf" disabled={savingBuilder}>
              <Save size={16} />
              <span>{savingBuilder ? 'Saving...' : 'Save ATS Sections'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Missing Sections Guidance Alert */}
      {missing_sections && missing_sections.length > 0 && (
        <div className="resume-guidance-card">
          <div className="guidance-title">
            <AlertTriangle size={20} className="guidance-icon" />
            <span>Complete your profile for a stronger resume:</span>
          </div>
          <div className="guidance-items">
            {missing_sections.map((item, idx) => (
              <div key={idx} className="guidance-item-chip">
                <span className="chip-sec">{item.section}:</span>
                <span className="chip-msg">{item.message}</span>
                {onNavigateTab && (
                  <button className="btn-chip-action" onClick={() => onNavigateTab('profile')}>
                    <span>Update Profile</span>
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty ATS Section Nudge for New Accounts */}
      {!editorOpen && (projectsList.length === 0 || skillsGroups.length === 0 || certsList.length === 0) && (
        <div className="ats-nudge-strip">
          <span>
            Want a fuller 1-page ATS resume? Add your <strong>Projects</strong>, <strong>Categorized Skills</strong>, or{' '}
            <strong>Achievements</strong> — or polish from your verified profile using AI.
          </span>
          <button
            type="button"
            className="btn-ats-add"
            onClick={() => setEditorOpen(true)}
          >
            <Edit3 size={14} />
            <span>Open ATS Editor</span>
          </button>
        </div>
      )}

      {/* A4 Live ATS Resume Preview Sheet */}
      <div className="resume-sheet-container">
        <div className="a4-resume-sheet ats-sheet">
          {/* Centered Candidate Header */}
          <div className="ats-header">
            <h1 className="ats-name">{(fullName || 'STUDENT CANDIDATE').toUpperCase()}</h1>
            {contactParts.length > 0 && <p className="ats-contact-row">{contactParts.join(' | ')}</p>}
            {linkParts.length > 0 && <p className="ats-contact-row">{linkParts.join(' | ')}</p>}
          </div>

          {/* PROFESSIONAL SUMMARY */}
          {summaryText && (
            <section className="ats-section">
              <h2 className="ats-section-heading">PROFESSIONAL SUMMARY</h2>
              <p className="ats-body-text">{summaryText}</p>
            </section>
          )}

          {/* TECHNICAL SKILLS */}
          {skillsGroups.length > 0 && (
            <section className="ats-section">
              <h2 className="ats-section-heading">TECHNICAL SKILLS</h2>
              <ul className="ats-bullet-list">
                {skillsGroups.map((group, idx) => (
                  <li key={idx}>
                    <strong>{group.category}:</strong> {group.items.join(', ')}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* EXPERIENCE */}
          {experiences && experiences.length > 0 && (
            <section className="ats-section">
              <h2 className="ats-section-heading">EXPERIENCE</h2>
              <div className="ats-entries">
                {experiences.map((exp, idx) => {
                  const startStr = formatMonthYear(exp.start_date);
                  const endStr = formatMonthYear(exp.end_date);
                  const dateRange = startStr === endStr ? startStr : `${startStr} – ${endStr}`;
                  const empType = exp.employment_type_detail?.name || '';
                  const headerParts = [
                    <React.Fragment key="role">
                      <strong>{exp.designation}</strong>
                      {empType ? ` (${empType})` : ''}
                    </React.Fragment>,
                    exp.company_name,
                    ...(exp.location ? [exp.location] : []),
                    dateRange,
                  ];
                  const bullets = splitDescriptionBullets(exp.description);
                  const expSkills = Array.isArray(exp.skills) ? exp.skills.filter(Boolean) : [];
                  return (
                    <div key={idx} className="ats-entry">
                      <div className="ats-entry-title">
                        {headerParts.map((part, pIdx) => (
                          <React.Fragment key={pIdx}>
                            {pIdx > 0 ? ' | ' : ''}
                            {part}
                          </React.Fragment>
                        ))}
                      </div>
                      {(bullets.length > 0 || expSkills.length > 0) && (
                        <ul className="ats-bullet-list">
                          {bullets.map((bullet, bIdx) => (
                            <li key={bIdx}>{bullet}</li>
                          ))}
                          {expSkills.length > 0 && (
                            <li>
                              <strong>Technologies &amp; Skills:</strong> {expSkills.join(', ')}
                            </li>
                          )}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* PROJECTS */}
          {projectsList.length > 0 && (
            <section className="ats-section">
              <h2 className="ats-section-heading">PROJECTS</h2>
              <div className="ats-entries">
                {projectsList.map((proj, idx) => (
                  <div key={idx} className="ats-entry">
                    <div className="ats-entry-title">
                      <strong>{proj.title}</strong>
                      {proj.tech_stack ? ` | ${proj.tech_stack}` : ''}
                    </div>
                    {Array.isArray(proj.bullets) && proj.bullets.length > 0 && (
                      <ul className="ats-bullet-list">
                        {proj.bullets.map((bullet, bIdx) => (
                          <li key={bIdx}>{bullet}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* EDUCATION */}
          {(current_education || (previous_educations && previous_educations.length > 0)) && (
            <section className="ats-section">
              <h2 className="ats-section-heading">EDUCATION</h2>
              <div className="ats-entries">
                {current_education && (
                  <div className="ats-entry">
                    <div className="ats-entry-title">
                      <strong>{currentDegreeName}</strong>
                      {currentYears ? ` | ${currentYears}` : ''}
                      {current_education.cgpa ? ` | CGPA: ${current_education.cgpa} / 10.00` : ''}
                    </div>
                    {instLine && <div className="ats-entry-subline">{instLine}</div>}
                    {(current_education.field_of_study ||
                      current_education.semester ||
                      current_education.active_backlogs !== undefined) && (
                      <div className="ats-entry-meta">
                        {[
                          current_education.field_of_study
                            ? `Field of Study: ${current_education.field_of_study}`
                            : null,
                          current_education.semester ? `Semester ${current_education.semester}` : null,
                          current_education.active_backlogs !== undefined && current_education.active_backlogs !== null
                            ? `Active Backlogs: ${current_education.active_backlogs}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' | ')}
                      </div>
                    )}
                  </div>
                )}

                {previous_educations &&
                  previous_educations.map((prev, idx) => (
                    <div key={idx} className="ats-entry">
                      <div className="ats-entry-title">
                        <strong>
                          {prev.qualification_type_detail?.name || prev.degree_name || 'Academic Qualification'}
                        </strong>
                        {prev.year_of_passing ? ` | Batch ${prev.year_of_passing}` : ''}
                        {prev.percentage ? ` | Score: ${prev.percentage}%` : ''}
                      </div>
                      {(prev.institution_name || prev.board_or_university) && (
                        <div className="ats-entry-subline">
                          {[prev.institution_name, prev.board_or_university].filter(Boolean).join(' | ')}
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            </section>
          )}

          {/* CERTIFICATIONS AND ACHIEVEMENTS */}
          {certsList.length > 0 && (
            <section className="ats-section">
              <h2 className="ats-section-heading">CERTIFICATIONS AND ACHIEVEMENTS</h2>
              <ul className="ats-bullet-list">
                {certsList.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
