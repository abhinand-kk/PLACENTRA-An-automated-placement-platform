/**
 * Pure helper utilities for AI Job Description & Skill-Tag Assistant UI.
 */

export function addSkillTag(existingList = [], rawInput = '', limit = 15) {
  const safeList = Array.isArray(existingList) ? [...existingList] : [];
  const seen = new Set(safeList.map((s) => String(s).trim().toLowerCase()));
  const parts = String(rawInput || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (safeList.length >= limit) break;
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      safeList.push(part.slice(0, 80));
    }
  }
  return safeList;
}

export function removeSkillTag(existingList = [], tagToRemove = '') {
  if (!Array.isArray(existingList)) return [];
  const target = String(tagToRemove || '').trim().toLowerCase();
  return existingList.filter((item) => String(item).trim().toLowerCase() !== target);
}

export function buildDemoJobDraft({ jobTitle = 'Software Engineer', briefNotes = '', location = 'Kochi' }) {
  const title = jobTitle.trim() || 'Software Engineer';
  const notesSkills = String(briefNotes || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 30)
    .slice(0, 5);
  const required = notesSkills.length > 0 ? notesSkills : ['Python', 'SQL', 'REST APIs', 'Git'];
  return {
    job_description: `We are hiring a ${title} in ${location || 'Kochi'} to build and maintain reliable software services.\n\nKey Responsibilities:\n- Develop clean, scalable features using ${required.join(', ')}.\n- Collaborate in code reviews and testing workflows.`,
    requirements_summary: `Foundational mastery of ${required.join(', ')}; good analytical and team communication skills.`,
    required_skills: required,
    preferred_skills: ['Docker', 'Unit Testing'],
    source: 'demo',
    model_name: '',
  };
}

export function extractJobDraftError(err) {
  if (!err) return 'Unable to generate AI job draft right now.';
  const status = err.response?.status;
  const data = err.response?.data;
  if (status === 429) {
    return 'Hourly AI draft limit reached. Please wait a bit before drafting again.';
  }
  if (status === 403) {
    return 'Only registered recruiter accounts can use the AI Job Description Assistant.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return 'AI drafting service is temporarily busy. Please try again in a moment.';
  }
  if (data && typeof data === 'object') {
    if (typeof data.error === 'string' && data.error.trim()) return data.error;
    if (typeof data.detail === 'string' && data.detail.trim()) return data.detail;
    if (typeof data.message === 'string' && data.message.trim()) return data.message;
  }
  if (!err.response && err.message) {
    return 'Network error while contacting AI Job Description Assistant.';
  }
  return 'Could not draft job description right now. Please try again.';
}
