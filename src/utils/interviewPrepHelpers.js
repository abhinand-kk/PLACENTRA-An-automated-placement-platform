/**
 * Pure helper utilities and validation rules for AI Interview Preparation UI.
 */

export const INTERVIEW_CATEGORIES = ['Technical', 'Project-Based', 'HR', 'Behavioural'];
export const INTERVIEW_DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
export const QUESTION_COUNT_OPTIONS = [5, 8, 10, 12, 15];
export const ROLE_SUGGESTIONS = [
  'Software Engineer',
  'Full-Stack Developer',
  'Backend Developer',
  'Frontend Developer',
  'Python / Django Developer',
  'Data Analyst',
  'Cloud / DevOps Engineer',
];

export function validateInterviewPrepConfig({ selectionMode, selectedJobValue, manualRole, categories, difficulty, questionCount }) {
  if (selectionMode === 'job' && !selectedJobValue) {
    return 'Please select an available job or switch to manual role entry.';
  }
  if (selectionMode === 'manual' && String(manualRole || '').trim().length < 2) {
    return 'Please enter or select a target job role (at least 2 characters).';
  }
  if (!Array.isArray(categories) || categories.length === 0) {
    return 'Select at least one question category (Technical, Project-Based, HR, or Behavioural).';
  }
  if (!INTERVIEW_DIFFICULTIES.includes(difficulty)) {
    return 'Select a valid difficulty level (Easy, Medium, or Hard).';
  }
  const countNum = Number(questionCount);
  if (!Number.isInteger(countNum) || countNum < 1 || countNum > 15) {
    return 'Question count must be between 1 and 15.';
  }
  return '';
}

export function deriveInterviewPrepViewState({ loading, generating, error, session }) {
  if (loading) return 'loading';
  if (generating) return 'generating';
  if (error) return 'error';
  if (!session || !Array.isArray(session.questions) || session.questions.length === 0) {
    return 'empty';
  }
  return 'ready';
}

export function extractInterviewPrepError(err) {
  if (!err) return 'Unable to generate interview questions right now.';
  const status = err.response?.status;
  const data = err.response?.data;
  if (status === 429) {
    return 'You have reached the hourly interview generation limit. Please wait a bit before generating again.';
  }
  if (data && typeof data === 'object') {
    if (typeof data.error === 'string' && data.error.trim()) return data.error;
    if (typeof data.detail === 'string' && data.detail.trim()) return data.detail;
  }
  if (err.code === 'ECONNABORTED') {
    return 'Interview generation timed out. Please try again.';
  }
  if (!err.response && err.message) {
    return 'Network error while contacting interview preparation service.';
  }
  return 'Could not generate interview questions right now. Please try again.';
}
