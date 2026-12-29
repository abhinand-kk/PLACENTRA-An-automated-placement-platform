import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Building2, 
  Briefcase, 
  Users, 
  Sliders, 
  Calendar, 
  Bell, 
  Settings, 
  LogOut, 
  PlusCircle, 
  FileCheck, 
  Clock, 
  UserCheck, 
  CheckCircle2, 
  ShieldCheck, 
  AlertCircle, 
  Sparkles, 
  Search, 
  X, 
  FileText, 
  GraduationCap, 
  ChevronRight, 
  Eye, 
  Edit, 
  UserX, 
  Menu, 
  ExternalLink 
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import ChangePasswordCard from '../common/ChangePasswordCard';
import ScheduleInterviewModal from './ScheduleInterviewModal';
import RecruiterInterviewCalendar from './RecruiterInterviewCalendar';
import RecruiterFitRankerPanel from './RecruiterFitRankerPanel';
import { addSkillTag, removeSkillTag, buildDemoJobDraft, extractJobDraftError } from '../../utils/jobDraftHelpers';
import DatePicker from '../common/DatePicker';
import DemoModeBanner from '../common/DemoModeBanner';
import PlacentraLoader from '../common/PlacentraLoader';
import {
  FloatingKpiCard,
  PastelPipeline,
  RecruitmentAnalyticsCard,
} from '../common/DashboardAnalytics';
import {
  buildTrendSeries,
  computeWeeklyGrowthBadge,
  buildSparkPointsFromSeries,
} from '../../utils/dashboardAnalyticsHelpers';
import { getRecruiterDemoData, getRelativeDate } from '../../demo/panelDemoData';
import '../common/SpotlightLayout.css';
import './RecruiterDashboard.css';

export default function RecruiterDashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [searchParams] = useSearchParams();
  const isDemoMode = searchParams.get('demo') === 'panel';
  const [demoToast, setDemoToast] = useState('');

  // Navigation & UI States
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [analyticsTimeframe, setAnalyticsTimeframe] = useState('6m');
  const [loading, setLoading] = useState(true);

  // Schedule Interview Modal States
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [schedulingApp, setSchedulingApp] = useState(null);

  const handleOpenScheduleModal = (app) => {
    const appStatus = app.application_status || app.status;
    if (appStatus !== 'Shortlisted' && appStatus !== 'Interview Scheduled') {
      alert("Only shortlisted candidates can be scheduled for an interview. Please shortlist the candidate first.");
      return;
    }
    setSchedulingApp(app);
    setShowScheduleModal(true);
  };


  // Modal & Form States
  const [showJobModal, setShowJobModal] = useState(false);
  const [submittingJob, setSubmittingJob] = useState(false);
  const [jobFormError, setJobFormError] = useState(null);
  const [jobSuccessMsg, setJobSuccessMsg] = useState('');
  
  const [jobFormData, setJobFormData] = useState({
    job_title: '',
    location: '',
    package_lpa: '',
    work_mode: 'Hybrid',
    job_description: '',
    requirements: '',
    application_deadline: '',
    required_skills: [],
    preferred_skills: []
  });
  const [aiBriefNotes, setAiBriefNotes] = useState('');
  const [draftingJd, setDraftingJd] = useState(false);
  const [aiDraftNotice, setAiDraftNotice] = useState('');
  const [reqSkillInput, setReqSkillInput] = useState('');
  const [prefSkillInput, setPrefSkillInput] = useState('');

  // Backend Data States
  const [profile, setProfile] = useState(null);
  const [hiringPreferences, setHiringPreferences] = useState(null);
  const [recruiterStats, setRecruiterStats] = useState(null);
  const [appStats, setAppStats] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [publicJobs, setPublicJobs] = useState([]);
  const [jobsTabMode, setJobsTabMode] = useState('mine'); // 'mine' | 'reference'
  const [applications, setApplications] = useState([]);
  const [drives, setDrives] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [actionMessage, setActionMessage] = useState('');

  // Reset fictional demo records to baseline
  const handleResetDemo = () => {
    if (!isDemoMode) return;
    const demo = getRecruiterDemoData();
    setProfile(demo.profile);
    setRecruiterStats(demo.recruiterStats);
    setJobs(demo.jobs);
    setApplications(demo.applications);
    setInterviews(demo.interviews);
    setDrives(demo.drives);
    setNotifications(demo.notifications);
    setPublicJobs([]);
    setDemoToast('Fictional demo data reset to baseline.');
    setTimeout(() => setDemoToast(''), 4000);
  };

  // Fetch recruiter data on mount
  const fetchRecruiterDashboardData = async () => {
    setLoading(true);

    if (isDemoMode) {
      const demo = getRecruiterDemoData();
      setProfile(demo.profile);
      setRecruiterStats(demo.recruiterStats);
      setJobs(demo.jobs);
      setApplications(demo.applications);
      setInterviews(demo.interviews);
      setDrives(demo.drives);
      setNotifications(demo.notifications);
      setPublicJobs([]);
      setLoading(false);
      return;
    }

    try {
      const [
        profRes,
        prefRes,
        dashRes,
        appDashRes,
        jobsRes,
        appsRes,
        drivesRes,
        notifsRes,
        publicJobsRes
      ] = await Promise.allSettled([
        api.get('/api/v1/recruiters/profile/'),
        api.get('/api/v1/recruiters/hiring-preferences/'),
        api.get('/api/v1/recruiters/dashboard/'),
        api.get('/api/v1/applications/recruiter-dashboard/'),
        api.get('/api/v1/jobs/my-jobs/'),
        api.get('/api/v1/applications/'),
        api.get('/api/v1/placement-drives/recruiter/'),
        api.get('/api/v1/notifications/'),
        api.get('/api/v1/jobs/public-reference/')
      ]);

      if (profRes.status === 'fulfilled') setProfile(profRes.value.data);
      if (prefRes.status === 'fulfilled') setHiringPreferences(prefRes.value.data);
      if (dashRes.status === 'fulfilled') setRecruiterStats(dashRes.value.data);
      if (appDashRes.status === 'fulfilled') setAppStats(appDashRes.value.data);
      if (jobsRes.status === 'fulfilled') setJobs(jobsRes.value.data.results || jobsRes.value.data || []);
      if (appsRes.status === 'fulfilled') setApplications(appsRes.value.data.results || appsRes.value.data || []);
      if (drivesRes.status === 'fulfilled') setDrives(drivesRes.value.data.results || drivesRes.value.data || []);
      if (notifsRes.status === 'fulfilled') setNotifications(notifsRes.value.data.results || notifsRes.value.data || []);
      if (publicJobsRes && publicJobsRes.status === 'fulfilled') setPublicJobs(publicJobsRes.value.data.results || publicJobsRes.value.data || []);
    } catch (err) {
      console.warn("Recruiter data fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecruiterDashboardData();
  }, [isDemoMode]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Candidate Review Modal States
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedApp, setSelectedApp] = useState(null);
  const [loadingAppDetail, setLoadingAppDetail] = useState(false);

  // Handle Candidate Status Updates (Shortlist, Interview, Select, Reject)
  const handleUpdateApplicantStatus = async (applicationId, newStatus) => {
    if (isDemoMode) {
      setActionMessage('');
      const updated = applications.map(a => a.id === applicationId ? { ...a, application_status: newStatus } : a);
      setApplications(updated);
      if (selectedApp && selectedApp.id === applicationId) {
        setSelectedApp(prev => prev ? { ...prev, application_status: newStatus } : null);
      }
      setRecruiterStats(prev => ({
        ...prev,
        shortlisted_candidates: updated.filter(a => a.application_status === 'Shortlisted').length,
        selected_candidates: updated.filter(a => a.application_status === 'Selected').length
      }));
      const msg = `Demo action completed — candidate marked as ${newStatus}. No production data was changed.`;
      setActionMessage(msg);
      setDemoToast(msg);
      setTimeout(() => { setActionMessage(''); setDemoToast(''); }, 5000);
      return;
    }

    try {
      setActionMessage('');
      const res = await api.patch(`/api/v1/applications/${applicationId}/status/`, { status: newStatus });
      if (newStatus === 'Selected') {
        if (res.data?.email_sent) {
          setActionMessage(`Candidate marked as Selected! Offer letter email delivered to ${res.data?.recipient_email || 'the student'}.`);
        } else if (res.data?.email_sent === false) {
          setActionMessage(`Candidate marked as Selected, but offer letter email delivery failed. You can retry sending from the review modal.`);
        } else {
          setActionMessage(`Candidate status updated to Selected.`);
        }
      } else {
        setActionMessage(`Candidate status updated to ${newStatus}`);
      }
      if (selectedApp && selectedApp.id === applicationId) {
        setSelectedApp(prev => prev ? { ...prev, ...res.data, application_status: newStatus } : null);
      }
      fetchRecruiterDashboardData();
      setTimeout(() => setActionMessage(''), 5000);
    } catch (err) {
      console.error("Failed to update status:", err);
      setActionMessage(err.response?.data?.error || 'Failed to update candidate status.');
      setTimeout(() => setActionMessage(''), 5000);
    }
  };

  // Handle Secure Candidate Offer Letter Viewing/Downloading
  const handleDownloadOfferLetter = async (appId) => {
    if (isDemoMode) {
      alert("PRESENTATION DEMO MODE: Candidate selection offer letter preview for Northstar Digital Works (Demo). Fictional demonstration record only — no real PDF is downloaded.");
      return;
    }

    try {
      const response = await api.get(`/api/v1/applications/${appId}/offer-letter/`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err) {
      console.error("Failed to fetch offer letter:", err);
      let errorMsg = 'Failed to generate or load offer letter document.';
      if (err.response && err.response.data) {
        if (err.response.data instanceof Blob) {
          try {
            const text = await err.response.data.text();
            const json = JSON.parse(text);
            errorMsg = json.error || json.detail || errorMsg;
          } catch (e) {
            console.warn("Could not parse error blob", e);
          }
        } else if (typeof err.response.data === 'object') {
          errorMsg = err.response.data.error || err.response.data.detail || errorMsg;
        }
      }
      alert(errorMsg);
    }
  };

  // Handle Resending Selection Offer Letter Email
  const handleResendOfferEmail = async (appId) => {
    if (isDemoMode) {
      setActionMessage('Demo action completed — simulated offer letter email dispatched (no actual email sent).');
      setDemoToast('Demo action completed — simulated offer letter email dispatched (no actual email sent).');
      if (selectedApp && selectedApp.id === appId) {
        setSelectedApp(prev => prev ? { ...prev, offer_letter_sent: true } : null);
      }
      setTimeout(() => { setActionMessage(''); setDemoToast(''); }, 5000);
      return;
    }

    try {
      setActionMessage('Sending offer letter email...');
      const res = await api.post(`/api/v1/applications/${appId}/resend-offer-email/`);
      setActionMessage(res.data?.message || 'Offer letter email sent successfully!');
      if (selectedApp && selectedApp.id === appId) {
        setSelectedApp(prev => prev ? { ...prev, offer_letter_sent: true } : null);
      }
      fetchRecruiterDashboardData();
      setTimeout(() => setActionMessage(''), 5000);
    } catch (err) {
      console.error("Failed to resend offer email:", err);
      const msg = err.response?.data?.error || 'Failed to send offer letter email.';
      setActionMessage(msg);
      setTimeout(() => setActionMessage(''), 5000);
    }
  };

  // Handle Opening Candidate Application Review Modal
  const handleViewApplication = async (appId) => {
    if (isDemoMode) {
      const found = applications.find(a => a.id === appId);
      setSelectedApp(found || null);
      setShowReviewModal(true);
      return;
    }

    setLoadingAppDetail(true);
    setShowReviewModal(true);
    try {
      const res = await api.get(`/api/v1/applications/${appId}/`);
      setSelectedApp(res.data);
    } catch (err) {
      console.error("Failed to fetch application detail:", err);
      alert(err.response?.data?.error || "Could not load candidate application details.");
      setShowReviewModal(false);
    } finally {
      setLoadingAppDetail(false);
    }
  };

  // Handle Secure Candidate Resume Viewing/Downloading
  const handleViewResume = async (appId) => {
    if (isDemoMode) {
      alert("PRESENTATION DEMO MODE: Viewing simulated resume preview for " + (selectedApp?.student_name || 'candidate') + ". Fictional applicant document only.");
      return;
    }

    try {
      const response = await api.get(`/api/v1/applications/${appId}/resume/`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err) {
      console.error("Failed to fetch resume:", err);
      let errorMsg = 'Failed to load resume document.';
      if (err.response && err.response.data) {
        if (err.response.data instanceof Blob) {
          try {
            const text = await err.response.data.text();
            const json = JSON.parse(text);
            errorMsg = json.error || json.detail || errorMsg;
          } catch (e) {}
        } else if (typeof err.response.data === 'object') {
          errorMsg = err.response.data.error || err.response.data.detail || errorMsg;
        }
      }
      alert(errorMsg);
    }
  };

  // Handle Post New Job Submit
  const handleCreateJobSubmit = async (e) => {
    e.preventDefault();
    setSubmittingJob(true);
    setJobFormError(null);
    setJobSuccessMsg('');

    try {
      let formattedDeadline = jobFormData.application_deadline;
      if (formattedDeadline && formattedDeadline.includes('-')) {
        const parts = formattedDeadline.split('-');
        if (parts[0].length === 2 && parts[2].length === 4) {
          // Convert DD-MM-YYYY to YYYY-MM-DD
          formattedDeadline = `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
      }

      if (isDemoMode) {
        const newDemoJob = {
          id: Date.now(),
          job_title: jobFormData.job_title,
          recruiter: 101,
          company_name: 'Northstar Digital Works (Demo)',
          recruiter_detail: {
            id: 101,
            company_name: 'Northstar Digital Works (Demo)',
            company_website: 'https://northstar-digital.example.test',
            industry: 'Software Development'
          },
          description: jobFormData.job_description || 'Full-time software engineering role.',
          location: jobFormData.location || 'Kochi / Hybrid',
          work_mode_detail: { name: jobFormData.work_mode || 'Hybrid' },
          package_lpa: parseFloat(jobFormData.package_lpa) ? parseFloat(jobFormData.package_lpa).toFixed(2) : '5.50',
          min_cgpa: '6.0',
          eligible_branches: 'MCA, B.Tech',
          application_deadline: formattedDeadline || getRelativeDate(30),
          status: 'Approved',
          is_active: true,
          total_applications: 0,
          posted_at: getRelativeDate(0)
        };
        setJobs(prev => [newDemoJob, ...prev]);
        setRecruiterStats(prev => ({ ...prev, active_jobs: (prev?.active_jobs || 0) + 1 }));
        setJobSuccessMsg('Demo action completed — sample job posting added to demonstration view!');
        setDemoToast('Demo action completed — sample job posting created! No production data was changed.');
        setTimeout(() => {
          setShowJobModal(false);
          setJobSuccessMsg('');
          setJobFormData({
            job_title: '',
            location: '',
            package_lpa: '',
            work_mode: 'Hybrid',
            job_description: '',
            requirements: '',
            application_deadline: '',
            required_skills: [],
            preferred_skills: []
          });
          setAiBriefNotes('');
          setAiDraftNotice('');
        }, 1500);
        return;
      }

      const payload = {
        job_title: jobFormData.job_title,
        location: jobFormData.location || 'Remote',
        package_lpa: parseFloat(jobFormData.package_lpa) || 0.0,
        job_description: jobFormData.job_description,
        requirements: jobFormData.requirements,
        required_skills: jobFormData.required_skills || [],
        preferred_skills: jobFormData.preferred_skills || [],
        application_deadline: formattedDeadline || null,
        status: 'Open'
      };

      await api.post('/api/v1/jobs/', payload);
      setJobSuccessMsg('Job posting created successfully!');
      setJobFormData({
        job_title: '',
        location: '',
        package_lpa: '',
        work_mode: 'Hybrid',
        job_description: '',
        requirements: '',
        application_deadline: '',
        required_skills: [],
        preferred_skills: []
      });
      setAiBriefNotes('');
      setAiDraftNotice('');
      fetchRecruiterDashboardData();
      setTimeout(() => {
        setShowJobModal(false);
        setJobSuccessMsg('');
      }, 1500);
    } catch (err) {
      console.error("Job creation error:", err);

      const status = err.response?.status;
      const data = err.response?.data;
      let userFriendlyMessage = 'Failed to post new job. Please check all fields.';

      if (status === 401) {
        userFriendlyMessage = 'Your session has expired. Please log in again to post jobs.';
      } else if (status === 403) {
        userFriendlyMessage = data?.error || data?.message || data?.detail ||
          'Your recruiter account does not have permission to post jobs, or your profile is pending approval by the Placement Officer.';
      } else if (status === 400) {
        const errorsObj = data?.errors || data;
        if (typeof errorsObj === 'string') {
          userFriendlyMessage = errorsObj;
        } else if (errorsObj && typeof errorsObj === 'object') {
          if (typeof errorsObj.error === 'string') {
            userFriendlyMessage = errorsObj.error;
          } else if (typeof errorsObj.detail === 'string') {
            userFriendlyMessage = errorsObj.detail;
          } else {
            const fieldErrorMessages = [];
            for (const [field, messages] of Object.entries(errorsObj)) {
              if (field === 'status' || field === 'code') continue;
              const fieldLabel = field.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
              if (Array.isArray(messages)) {
                fieldErrorMessages.push(`${fieldLabel}: ${messages.join(', ')}`);
              } else if (typeof messages === 'string') {
                fieldErrorMessages.push(`${fieldLabel}: ${messages}`);
              }
            }
            if (fieldErrorMessages.length > 0) {
              userFriendlyMessage = fieldErrorMessages.join(' | ');
            } else if (data?.message && typeof data.message === 'string') {
              userFriendlyMessage = data.message;
            } else {
              userFriendlyMessage = 'Please verify all required job details and try again.';
            }
          }
        }
      } else if (status && status >= 500) {
        userFriendlyMessage = 'A server error occurred while processing your job posting. Please try again later or contact support.';
      } else if (!err.response) {
        userFriendlyMessage = 'Unable to connect to the server. Please check your network connection and try again.';
      }

      setJobFormError(userFriendlyMessage);
    } finally {
      setSubmittingJob(false);
    }
  };

  const handleGenerateAIDraft = async () => {
    setJobFormError(null);
    setAiDraftNotice('');
    if (!jobFormData.job_title || jobFormData.job_title.trim().length < 2) {
      setJobFormError('Please enter a Job Title first so the AI assistant can draft the role.');
      return;
    }

    if (isDemoMode) {
      const demoDraft = buildDemoJobDraft({
        jobTitle: jobFormData.job_title,
        briefNotes: aiBriefNotes,
        location: jobFormData.location,
      });
      setJobFormData((prev) => ({
        ...prev,
        job_description: demoDraft.job_description,
        requirements: demoDraft.requirements_summary,
        required_skills: demoDraft.required_skills,
        preferred_skills: demoDraft.preferred_skills,
      }));
      setAiDraftNotice('Simulated demo JD & skill tags populated. Edit freely before publishing.');
      return;
    }

    try {
      setDraftingJd(true);
      const res = await api.post('/api/v1/jobs/ai-draft/', {
        job_title: jobFormData.job_title.trim(),
        brief_notes: aiBriefNotes.trim(),
        location: jobFormData.location.trim(),
        package_lpa: jobFormData.package_lpa ? parseFloat(jobFormData.package_lpa) : null,
      });
      const draft = res.data;
      setJobFormData((prev) => ({
        ...prev,
        job_description: draft.job_description || prev.job_description,
        requirements: draft.requirements_summary || prev.requirements,
        required_skills: Array.isArray(draft.required_skills) ? draft.required_skills : prev.required_skills,
        preferred_skills: Array.isArray(draft.preferred_skills) ? draft.preferred_skills : prev.preferred_skills,
      }));
      setAiDraftNotice(
        draft.source === 'gemini'
          ? `Drafted with Gemini AI (${draft.model_name}). Review and customize below before publishing.`
          : 'Drafted using deterministic role & skill template. Review and customize below before publishing.'
      );
    } catch (err) {
      setJobFormError(extractJobDraftError(err));
    } finally {
      setDraftingJd(false);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'jobs', label: 'Job Postings', icon: Briefcase },
    { id: 'applications', label: 'Applications', icon: FileText },
    { id: 'candidates', label: 'Candidates', icon: GraduationCap },
    { id: 'interviews', label: 'Interviews', icon: Calendar },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'profile', label: 'Company Profile', icon: Building2 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const primaryNavItems = navItems.filter(item => item.id !== 'notifications' && item.id !== 'settings');

  const subTabMeta = {
    jobs: { title: 'Job Postings & Market Reference', subtitle: 'Create, manage, and track open campus job vacancies' },
    applications: { title: 'Candidate Applications', subtitle: 'Review applicants, shortlist talent, and issue selection offers' },
    candidates: { title: 'Campus Candidates', subtitle: 'Browse eligible students and shortlist top matches' },
    interviews: { title: 'Interview Schedule', subtitle: 'Manage technical and HR interview rounds and calendar slots' },
    notifications: { title: 'Employer Notifications', subtitle: 'Updates on job approvals, applications, and interview schedules' },
    profile: { title: 'Company Profile', subtitle: 'Manage your organization details and hiring preferences' },
    settings: { title: 'Account Settings', subtitle: 'Update your password and recruiter account preferences' },
  };

  const companyName = profile?.company_name || 'Partner Company';
  const recruiterName = profile?.recruiter_name || user?.username || 'Recruiter';
  const isApproved = profile?.approval_status === 'Approved' || profile?.approval_status === 'APPROVED';

  // Derived counts for Overview Cards
  const activeJobsCount = recruiterStats?.active_jobs ?? jobs.filter(j => j.status === 'Open' || j.status === 'Approved').length;
  const totalAppsCount = recruiterStats?.total_applications ?? appStats?.total_applications ?? recruiterStats?.total_applications_received ?? applications.length;
  const shortlistedCount = recruiterStats?.shortlisted_candidates ?? appStats?.shortlisted ?? recruiterStats?.shortlisted_students ?? applications.filter(a => (a.application_status || a.status) === 'Shortlisted').length;
  const selectedCount = recruiterStats?.selected_candidates ?? appStats?.selected ?? applications.filter(a => (a.application_status || a.status) === 'Selected').length;
  const interviewsCount = recruiterStats?.interviews_scheduled ?? appStats?.interview_scheduled ?? applications.filter(a => (a.application_status || a.status) === 'Interview Scheduled').length;

  const upcomingInterviews = applications.filter(a => (a.application_status || a.status) === 'Interview Scheduled');
  const unreadNotifsCount = notifications.filter(n => n.is_read === false).length;

  const recruiterTrendSeries = useMemo(
    () =>
      buildTrendSeries(applications, {
        timeframe: analyticsTimeframe,
        primaryDateFields: ['applied_at', 'created_at'],
        isSecondaryFn: (app) => ['Shortlisted', 'Interview Scheduled', 'Selected'].includes(app.application_status || app.status),
        secondaryDateFields: ['updated_at', 'applied_at'],
      }),
    [applications, analyticsTimeframe]
  );

  const appsGrowthBadge = useMemo(
    () => computeWeeklyGrowthBadge(applications, ['applied_at', 'created_at'], '+0% this week'),
    [applications]
  );

  const shortlistRatePct = totalAppsCount > 0 ? Math.round((shortlistedCount / totalAppsCount) * 100) : 0;
  const selectionRatePct = totalAppsCount > 0 ? Math.round((selectedCount / totalAppsCount) * 100) : 0;
  const underReviewCount = applications.filter(a => ['Applied', 'Under Review'].includes(a.application_status || a.status)).length;

  const recruiterPipelineStages = [
    { key: 'applications', label: 'Applications', count: totalAppsCount, subtext: totalAppsCount > 0 ? '100%' : '0%', tone: 'blue' },
    { key: 'shortlisted', label: 'Shortlisted', count: shortlistedCount, tone: 'purple' },
    { key: 'interviews', label: 'Interview Scheduled', count: interviewsCount, subtext: interviewsCount > 0 ? 'In progress' : undefined, tone: 'indigo' },
    { key: 'selected', label: 'Selected', count: selectedCount, tone: 'green' },
  ];

  const recruiterDonutSegments = [
    { label: 'Under Review', count: underReviewCount, color: '#94A3B8' },
    { label: 'Shortlisted', count: shortlistedCount, color: '#3B82F6' },
    { label: 'Interviews', count: interviewsCount, color: '#7C3AED' },
    { label: 'Selected', count: selectedCount, color: '#10B981' },
  ];

  const activeRecruiterFunnelTotal = underReviewCount + shortlistedCount + interviewsCount + selectedCount;

  const recentRecruiterActivity = useMemo(() => {
    const items = [];
    applications.slice(0, 5).forEach((app) => {
      const sName = app.student_name || app.student_detail?.first_name || 'Candidate';
      const jTitle = app.job_title || app.job_detail?.job_title || 'Open Role';
      const st = app.application_status || app.status || 'Applied';
      items.push({
        id: `app-${app.id}`,
        text: `${sName} — ${st} for ${jTitle}`,
        date: app.updated_at || app.applied_at ? String(app.updated_at || app.applied_at).slice(0, 10) : '',
        tone: st === 'Selected' ? '#10B981' : st === 'Interview Scheduled' ? '#F59E0B' : st === 'Shortlisted' ? '#7C3AED' : st === 'Rejected' ? '#EF4444' : '#3B82F6',
      });
    });
    return items;
  }, [applications]);

  if (loading) {
    return <PlacentraLoader message="Preparing your Recruiter Portal..." />;
  }

  const handleOpenPostJob = () => {
    if (!isApproved) {
      alert("Your company profile is pending verification by the Placement Officer. Job posting will be enabled once approved.");
      return;
    }
    setShowJobModal(true);
  };

  return (
    <div className="recruiter-dashboard-layout spotlight-layout">
      {/* Mobile Drawer Backdrop */}
      {mobileSidebarOpen && (
        <div className="mobile-sidebar-backdrop" onClick={() => setMobileSidebarOpen(false)} />
      )}

      {/* Mobile Slide-Out Navigation Drawer */}
      <aside className={`placentra-mobile-drawer ${mobileSidebarOpen ? 'mobile-open' : ''}`}>
        <div>
          <div className="recruiter-sidebar-brand" style={{ cursor: 'pointer' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }} onClick={() => { setMobileSidebarOpen(false); navigate('/'); }}>
              <div className="brand-icon-purple" style={{ background: 'transparent', boxShadow: 'none' }}>
                <img src="/placentra-logo.png" alt="PLACENTRA Logo" style={{ height: '32px', width: 'auto', objectFit: 'contain' }} />
              </div>
              <span className="brand-title-text">PLACENTRA</span>
            </div>
            <button 
              type="button" 
              className="mobile-sidebar-close-btn" 
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="Close menu"
            >
              <X size={20} />
            </button>
          </div>

          <nav className="recruiter-nav-menu">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  className={`nav-item-btn ${isActive ? 'active' : ''}`}
                  onClick={() => { setActiveTab(item.id); setMobileSidebarOpen(false); }}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-user-footer">
          <button className="btn-sidebar-logout" onClick={() => { setMobileSidebarOpen(false); handleLogout(); }}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Sticky Top Horizontal Navigation Bar */}
      <header className="placentra-topnav-bar">
        <div className="topnav-left">
          <button
            type="button"
            className="spotlight-drawer-toggle"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
          </button>

          <div className="topnav-brand" onClick={() => setActiveTab('dashboard')} role="button" tabIndex={0}>
            <img src="/placentra-logo.png" alt="PLACENTRA Logo" className="topnav-brand-logo" />
            <span className="topnav-brand-text">PLACENTRA</span>
          </div>

          <nav className="topnav-links" aria-label="Recruiter portal navigation">
            {primaryNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`topnav-pill-btn ${isActive ? 'active' : ''}`}
                  onClick={() => setActiveTab(item.id)}
                >
                  <Icon size={15} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="topnav-right">
          <button
            type="button"
            className="topnav-primary-cta"
            disabled={!isApproved}
            style={!isApproved ? { opacity: 0.65, cursor: 'not-allowed' } : {}}
            title={!isApproved ? "Your company profile is pending verification by the Placement Officer." : "Post New Job"}
            onClick={handleOpenPostJob}
          >
            <PlusCircle size={15} />
            <span>Post New Job</span>
          </button>

          <button
            type="button"
            className={`topnav-utility-btn ${activeTab === 'notifications' ? 'active' : ''}`}
            onClick={() => setActiveTab('notifications')}
            title="Notifications"
            aria-label="Notifications"
          >
            <Bell size={16} />
            <span className="topnav-utility-label">Alerts</span>
            {unreadNotifsCount > 0 && <span className="topnav-badge-dot">{unreadNotifsCount}</span>}
          </button>

          <button
            type="button"
            className={`topnav-utility-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
            title="Settings"
            aria-label="Settings"
          >
            <Settings size={16} />
            <span className="topnav-utility-label">Settings</span>
          </button>

          <button
            type="button"
            className="topnav-user-chip"
            onClick={() => setActiveTab('profile')}
            title={`${companyName} — View Company Profile`}
          >
            <div className="topnav-avatar">
              {companyName ? companyName[0].toUpperCase() : 'C'}
            </div>
            <div className="topnav-user-meta">
              <span className="topnav-user-name">{recruiterName}</span>
              <span className="topnav-user-role">Recruiter • {companyName}</span>
            </div>
          </button>

          <button
            type="button"
            className="topnav-logout-btn"
            onClick={handleLogout}
            title="Logout"
          >
            <LogOut size={15} />
            <span className="topnav-utility-label">Logout</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="recruiter-main-content">
        {isDemoMode && (
          <DemoModeBanner 
            role="Recruiter" 
            onReset={handleResetDemo}
            actionToast={demoToast}
            onDismissToast={() => setDemoToast('')}
          />
        )}

        {/* Spotlight Hero Band on Overview Tab / Compact Header on Sub-Tabs */}
        {activeTab === 'dashboard' ? (
          <section className="spotlight-hero-band hero-overlap">
            <div className="spotlight-hero-inner">
              <div className="spotlight-hero-top">
                <div>
                  <h2 className="spotlight-title">{getGreeting()}, {recruiterName} 👋</h2>
                  <p className="spotlight-role-line">Recruiter • {companyName}</p>
                  <p className="spotlight-subtitle">
                    Manage your job postings, applications, candidates and recruitment activities from one place.
                  </p>
                </div>

                <div className="spotlight-hero-actions">
                  <button type="button" className="btn-spotlight-secondary" onClick={() => setActiveTab('applications')}>
                    <FileText size={15} />
                    <span>View Applications</span>
                  </button>
                  <button type="button" className="btn-spotlight-secondary" onClick={() => setActiveTab('candidates')}>
                    <GraduationCap size={15} />
                    <span>View Candidates</span>
                  </button>
                  <button type="button" className="btn-spotlight-secondary" onClick={() => setActiveTab('interviews')}>
                    <Calendar size={15} />
                    <span>Schedule Interview</span>
                  </button>
                  <button
                    type="button"
                    className="btn-spotlight-primary"
                    disabled={!isApproved}
                    style={!isApproved ? { opacity: 0.65, cursor: 'not-allowed' } : {}}
                    onClick={handleOpenPostJob}
                  >
                    <PlusCircle size={16} />
                    <span>+ Post New Job</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="spotlight-subpage-header">
            <div className="spotlight-subpage-inner">
              <div>
                <span className="spotlight-eyebrow">RECRUITER PORTAL • {companyName}</span>
                <h2 className="spotlight-subpage-title">{subTabMeta[activeTab]?.title || 'Recruiter Portal'}</h2>
                <p className="spotlight-subtitle">{subTabMeta[activeTab]?.subtitle || ''}</p>
              </div>
              <div className="spotlight-hero-actions">
                <button
                  type="button"
                  className="btn-spotlight-secondary"
                  onClick={() => setActiveTab('dashboard')}
                >
                  <LayoutDashboard size={15} />
                  <span>Back to Overview</span>
                </button>
                <button
                  type="button"
                  className="btn-spotlight-primary"
                  disabled={!isApproved}
                  style={!isApproved ? { opacity: 0.65, cursor: 'not-allowed' } : {}}
                  onClick={handleOpenPostJob}
                >
                  <PlusCircle size={15} />
                  <span>Post New Job</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Global Notification Banner */}
        {actionMessage && (
          <div
            className="action-toast-banner"
            style={
              actionMessage.includes('active') || actionMessage.includes('already scheduled')
                ? { background: '#FEF3C7', color: '#92400E', border: '1px solid #FCD34D' }
                : actionMessage.includes('could not be sent')
                ? { background: '#FFFBEB', color: '#B45309', border: '1px solid #FDE68A' }
                : {}
            }
          >
            {actionMessage.includes('active') || actionMessage.includes('already scheduled') || actionMessage.includes('could not be sent') ? (
              <AlertCircle size={18} color={actionMessage.includes('active') ? '#D97706' : '#B45309'} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            <span>{actionMessage}</span>
          </div>
        )}

        {/* Dynamic Body Container */}
        <div className="dashboard-body-container spotlight-body">
          {activeTab === 'dashboard' && (
            <div className="floating-kpi-grid">
              <FloatingKpiCard
                idSuffix="rec-jobs"
                label="Active Job Postings"
                value={activeJobsCount}
                subValue={jobs.length}
                badgeText={isApproved ? 'Open roles' : 'Pending'}
                badgeTone={isApproved ? 'green' : 'amber'}
                caption="Currently open for applications"
                icon={Briefcase}
                sparkPoints={buildSparkPointsFromSeries([], 'primary', activeJobsCount)}
                sparkColor="#2563EB"
                onClick={() => setActiveTab('jobs')}
              />
              <FloatingKpiCard
                idSuffix="rec-apps"
                label="Total Applications"
                value={totalAppsCount}
                badgeText={appsGrowthBadge}
                badgeTone="green"
                caption="Candidates applied across roles"
                icon={FileText}
                sparkPoints={buildSparkPointsFromSeries(recruiterTrendSeries, 'primary', totalAppsCount)}
                sparkColor="#10B981"
                onClick={() => setActiveTab('applications')}
              />
              <FloatingKpiCard
                idSuffix="rec-shortlist"
                label="Shortlisted Candidates"
                value={shortlistedCount}
                badgeText={`${shortlistRatePct}% rate`}
                badgeTone="blue"
                caption="Qualified for next rounds"
                icon={UserCheck}
                sparkPoints={buildSparkPointsFromSeries(recruiterTrendSeries, 'secondary', shortlistedCount)}
                sparkColor="#7C3AED"
                onClick={() => setActiveTab('candidates')}
              />
              <FloatingKpiCard
                idSuffix="rec-selected"
                label="Selected Candidates"
                value={selectedCount}
                badgeText={`${selectionRatePct}% offer rate`}
                badgeTone="green"
                caption="Hired & offered roles"
                icon={CheckCircle2}
                progressPct={selectionRatePct}
                sparkColor="#10B981"
                onClick={() => setActiveTab('applications')}
              />
            </div>
          )}
          {!isApproved && (
            <div style={{
              background: profile?.approval_status === 'Rejected' ? '#FEE2E2' : '#FFFBEB',
              border: `1px solid ${profile?.approval_status === 'Rejected' ? '#EF4444' : '#F59E0B'}`,
              color: profile?.approval_status === 'Rejected' ? '#991B1B' : '#92400E',
              padding: '14px 20px',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              fontSize: '14px',
              fontWeight: '600'
            }}>
              <AlertCircle size={20} color={profile?.approval_status === 'Rejected' ? "#DC2626" : "#D97706"} />
              <span>
                {profile?.approval_status === 'Rejected'
                  ? "Your company profile has been rejected by the Placement Officer. Job posting is disabled."
                  : "Your company profile is pending verification by the Placement Officer. Job posting will be enabled once approved."}
              </span>
            </div>
          )}
          {activeTab === 'dashboard' && (
            <>

              {/* Pastel Recruitment Pipeline */}
              <PastelPipeline
                title="Recruitment Pipeline"
                badgeText="Live Status"
                stages={recruiterPipelineStages}
              />

              {/* 2-Column Activity + Analytics Split */}
              <div className="overview-analytics-split">
                <div className="dashboard-card-panel">
                  <div className="panel-header">
                    <h3>Recent Recruitment Activity</h3>
                    <button
                      type="button"
                      className="btn-link-action"
                      onClick={() => setActiveTab('applications')}
                    >
                      View All Applications
                    </button>
                  </div>
                  {recentRecruiterActivity.length === 0 ? (
                    <div className="empty-state-box compact">
                      <Clock size={32} color="#94A3B8" />
                      <p className="empty-state-text">No candidate activity recorded yet.</p>
                    </div>
                  ) : (
                    <div className="overview-activity-timeline">
                      {recentRecruiterActivity.map((act) => (
                        <div key={act.id} className="overview-activity-row">
                          <span className="overview-activity-dot" style={{ background: act.tone }} />
                          <div className="overview-activity-content">
                            <p className="overview-activity-text">{act.text}</p>
                            {act.date && <span className="overview-activity-time">{act.date}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <RecruitmentAnalyticsCard
                  title="Hiring & Recruitment Analytics"
                  trendTitle="Applications & Shortlist Trend"
                  primaryLabel="Applications"
                  secondaryLabel="Progressed"
                  trendSeries={recruiterTrendSeries}
                  donutTitle="Applicant Funnel Status"
                  donutCenterValue={activeRecruiterFunnelTotal}
                  donutCenterLabel="Applicants"
                  donutCenterSub="Total"
                  donutSegments={recruiterDonutSegments}
                  footerLabel="Offer Selection Rate"
                  footerPct={selectionRatePct}
                  timeframe={analyticsTimeframe}
                  onTimeframeChange={setAnalyticsTimeframe}
                />
              </div>

              {/* Active Job Postings Section */}
              <div className="dashboard-card-panel">
                <div className="panel-header">
                  <h3>Active Job Postings</h3>
                  {jobs.length > 0 && (
                    <button className="btn-link-action" onClick={() => setActiveTab('jobs')}>
                      View All Jobs ({jobs.length})
                    </button>
                  )}
                </div>

                {jobs.length === 0 ? (
                  <div className="empty-state-box">
                    <Briefcase size={36} color="#64748B" />
                    <p className="empty-state-text">No active job postings yet.</p>
                    <button className="btn-post-first-job" onClick={() => setShowJobModal(true)}>
                      <PlusCircle size={16} />
                      <span>Post Your First Job</span>
                    </button>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="rec-jobs-table">
                      <thead>
                        <tr>
                          <th>Job Title</th>
                          <th>Company</th>
                          <th>Location</th>
                          <th>Package</th>
                          <th>Applicants</th>
                          <th>Deadline</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {jobs.slice(0, 5).map((job) => (
                          <tr key={job.id}>
                            <td className="job-title-text">{job.job_title}</td>
                            <td>{companyName}</td>
                            <td>{job.location || 'Remote'}</td>
                            <td>{job.package_lpa ? `${job.package_lpa} LPA` : 'Not Specified'}</td>
                            <td>
                              <span className="applicant-count-tag">
                                {job.expected_students || 0} Applied
                              </span>
                            </td>
                            <td>{job.application_deadline || 'Open'}</td>
                            <td>
                            <span className={`status-pill pill-${(job.status || 'Open').toLowerCase().replace(/\s+/g, '-')}`}>
                              {job.status}
                            </span>
                            </td>
                            <td>
                              <div className="table-actions">
                                <button className="btn-table-action" title="View Applications" onClick={() => setActiveTab('applications')}>
                                  <Eye size={15} />
                                  <span>View Apps</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Recent Candidate Applications Section */}
              <div className="dashboard-card-panel">
                <div className="panel-header">
                  <h3>Recent Candidate Applications</h3>
                  {applications.length > 0 && (
                    <button className="btn-link-action" onClick={() => setActiveTab('applications')}>
                      View All Applications ({applications.length})
                    </button>
                  )}
                </div>

                {applications.length === 0 ? (
                  <div className="empty-state-box">
                    <Users size={36} color="#64748B" />
                    <p className="empty-state-text">No applications received yet.</p>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="rec-jobs-table">
                      <thead>
                        <tr>
                          <th>Candidate Name</th>
                          <th>Applied Job</th>
                          <th>Application Date</th>
                          <th>Status</th>
                          <th>Review Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {applications.slice(0, 5).map((app) => (
                          <tr key={app.id}>
                            <td>
                              <div className="candidate-name-cell">
                                <strong>
                                  {app.student_name ||
                                    (app.student_detail ? `${app.student_detail.first_name || ''} ${app.student_detail.middle_name || ''} ${app.student_detail.last_name || ''}`.replace(/\s+/g, ' ').trim() : '') ||
                                    'Name Not Available'}
                                </strong>
                                {(app.register_number || app.student_detail?.register_number) ? (
                                  <span className="sub-text">Reg: {app.register_number || app.student_detail?.register_number}</span>
                                ) : null}
                              </div>
                            </td>
                            <td>{app.job_title || app.job_detail?.job_title || (typeof app.job === 'object' ? app.job?.job_title : '') || 'Job Title Not Available'}</td>
                            <td>{app.applied_at ? new Date(app.applied_at).toLocaleDateString() : 'Recent'}</td>
                            <td>
                              <span className={`status-pill pill-${(app.status || app.application_status || 'Applied').toLowerCase().replace(/\s+/g, '-')}`}>
                                {app.status || app.application_status || 'Applied'}
                              </span>
                            </td>
                            <td>
                              <div className="candidate-action-buttons">
                                <button 
                                  className="btn-action-view" 
                                  title="View Application Details"
                                  onClick={() => handleViewApplication(app.id)}
                                >
                                  <Eye size={14} />
                                  <span>View App</span>
                                </button>

                                <button 
                                  className="btn-action-shortlist" 

                                  title="Shortlist Candidate"
                                  onClick={() => handleUpdateApplicantStatus(app.id, 'Shortlisted')}
                                >
                                  <UserCheck size={14} />
                                  <span>Shortlist</span>
                                </button>

                                <button 
                                  className="btn-action-interview" 
                                  title="Schedule Interview"
                                  onClick={() => handleOpenScheduleModal(app)}
                                >
                                  <Calendar size={14} />
                                  <span>Interview</span>
                                </button>


                                <button 
                                  className="btn-action-select" 
                                  title="Select Candidate"
                                  onClick={() => handleUpdateApplicantStatus(app.id, 'Selected')}
                                >
                                  <CheckCircle2 size={14} />
                                  <span>Select</span>
                                </button>

                                {(app.status === 'Selected' || app.application_status === 'Selected') && (
                                  <button 
                                    className="btn-action-view" 
                                    title="View / Download Candidate Offer Letter PDF"
                                    onClick={() => handleDownloadOfferLetter(app.id)}
                                  >
                                    <FileText size={14} />
                                    <span>Offer Letter</span>
                                  </button>
                                )}

                                <button 
                                  className="btn-action-reject" 
                                  title="Reject Candidate"
                                  onClick={() => handleUpdateApplicantStatus(app.id, 'Rejected')}
                                >
                                  <UserX size={14} />
                                  <span>Reject</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Bottom 2-Column Row: Upcoming Interviews & Company Info */}
              <div className="spotlight-split-2">
                {/* Upcoming Interviews Section */}
                <div className="dashboard-card-panel">
                  <div className="panel-header">
                    <h3>Upcoming Interviews</h3>
                  </div>

                  {upcomingInterviews.length === 0 ? (
                    <div className="empty-state-box">
                      <Calendar size={36} color="#64748B" />
                      <p className="empty-state-text">No upcoming interviews.</p>
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="rec-jobs-table">
                        <thead>
                          <tr>
                            <th>Candidate</th>
                            <th>Job Role</th>
                            <th>Interview Status</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {upcomingInterviews.map((interview) => (
                            <tr key={interview.id}>
                              <td>{interview.student_name || 'Candidate'}</td>
                              <td>{interview.job_title || 'Software Role'}</td>
                              <td>
                                <span className="status-pill pill-interview-scheduled">
                                  Scheduled
                                </span>
                              </td>
                              <td>
                                <button 
                                  className="btn-action-select" 
                                  onClick={() => handleUpdateApplicantStatus(interview.id, 'Selected')}
                                >
                                  Mark Selected
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Recruiter Company Profile Summary Card */}
                <div className="dashboard-card-panel">
                  <div className="panel-header">
                    <h3>Recruiter Company Information</h3>
                    <button className="btn-link-action" onClick={() => setActiveTab('profile')}>
                      View Full Profile
                    </button>
                  </div>
                  <div className="company-info-grid">
                    <div className="info-item">
                      <span className="info-label">Company Name</span>
                      <span className="info-val">{companyName}</span>
                    </div>
                    <div className="info-item">
                      <span className="info-label">Recruiter Lead</span>
                      <span className="info-val">{recruiterName}</span>
                    </div>
                    <div className="info-item">
                      <span className="info-label">Designation</span>
                      <span className="info-val">{profile?.designation || 'Talent Acquisition Manager'}</span>
                    </div>
                    <div className="info-item">
                      <span className="info-label">Official Email</span>
                      <span className="info-val">{profile?.official_email || user?.email}</span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Job Postings Tab */}
          {activeTab === 'jobs' && (
            <div className="dashboard-card-panel">
              <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ margin: 0 }}>Job Postings & Market Reference</h3>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                    <button
                      type="button"
                      className={`notif-filter-btn ${jobsTabMode === 'mine' ? 'active' : ''}`}
                      onClick={() => setJobsTabMode('mine')}
                      style={{ fontSize: '13px', padding: '6px 14px' }}
                    >
                      My Posted Vacancies ({jobs.length})
                    </button>
                    <button
                      type="button"
                      className={`notif-filter-btn ${jobsTabMode === 'reference' ? 'active' : ''}`}
                      onClick={() => setJobsTabMode('reference')}
                      style={{ fontSize: '13px', padding: '6px 14px' }}
                    >
                      Industry Benchmark Reference ({publicJobs.length})
                    </button>
                  </div>
                </div>
                {jobsTabMode === 'mine' && (
                  <button className="btn-post-job-header" onClick={() => setShowJobModal(true)}>
                    <PlusCircle size={16} />
                    <span>Post New Job</span>
                  </button>
                )}
              </div>

              {jobsTabMode === 'mine' ? (
                jobs.length === 0 ? (
                  <div className="empty-state-box">
                    <Briefcase size={36} color="#64748B" />
                    <p className="empty-state-text">No active job postings yet.</p>
                    <button className="btn-post-first-job" onClick={() => setShowJobModal(true)}>
                      <PlusCircle size={16} />
                      <span>Post Your First Job</span>
                    </button>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="rec-jobs-table">
                      <thead>
                        <tr>
                          <th>Job Title</th>
                          <th>Location</th>
                          <th>Package (LPA)</th>
                          <th>Status</th>
                          <th>Application Deadline</th>
                        </tr>
                      </thead>
                      <tbody>
                        {jobs.map((job) => (
                          <tr key={job.id}>
                            <td className="job-title-text">{job.job_title}</td>
                            <td>{job.location || 'Remote'}</td>
                            <td>{job.package_lpa ? `${job.package_lpa} LPA` : 'Competitive'}</td>
                            <td>
                              <span className={`status-pill pill-${(job.status || 'Open').toLowerCase().replace(/\s+/g, '-')}`}>
                                {job.status}
                              </span>
                            </td>
                            <td>{job.application_deadline || 'Open'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : (
                <>
                  <div style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px',
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: '10px',
                    padding: '14px 16px',
                    color: '#334155',
                    fontSize: '13px',
                    lineHeight: '1.5'
                  }}>
                    <ShieldCheck size={20} color="#2563EB" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <div>
                      <strong>Industry Benchmark Vacancies:</strong> Verified corporate graduate technical positions from leading employers.
                      These records provide campus recruitment benchmarks regarding packages, work modes, and qualifications. 
                      They are reference records and are strictly not associated with your recruiter profile.
                    </div>
                  </div>

                  <div className="table-responsive">
                    <table className="rec-jobs-table">
                      <thead>
                        <tr>
                          <th>Employer</th>
                          <th>Role Title</th>
                          <th>Location</th>
                          <th>Package Range</th>
                          <th>Source Verification</th>
                        </tr>
                      </thead>
                      <tbody>
                        {publicJobs.map((refJob) => (
                          <tr key={refJob.id}>
                            <td className="job-title-text">
                              <a href={refJob.company_website} target="_blank" rel="noopener noreferrer" style={{ color: '#2563EB', textDecoration: 'none' }}>
                                {refJob.company_name} ↗
                              </a>
                              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                                {refJob.industry}
                              </div>
                            </td>
                            <td>
                              <strong>{refJob.job_title}</strong>
                              <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
                                Mode: {refJob.work_mode}
                              </div>
                            </td>
                            <td>{refJob.location}</td>
                            <td>
                              <span style={{ fontWeight: 600, color: '#0F172A' }}>
                                {refJob.package_details}
                              </span>
                            </td>
                            <td>
                              <div style={{ fontSize: '12px', color: '#64748B' }}>
                                Verified {refJob.verified_at}
                              </div>
                              <a href={refJob.source_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11px', color: '#2563EB', textDecoration: 'underline' }}>
                                Official Source ↗
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Applications Tab */}
          {activeTab === 'applications' || activeTab === 'candidates' ? (
            <div className="dashboard-card-panel">
              <div className="panel-header">
                <h3>{activeTab === 'candidates' ? 'Candidate Profiles & Applications' : 'All Job Applications'}</h3>
              </div>

              <RecruiterFitRankerPanel
                jobs={jobs}
                applications={applications}
                isDemoMode={isDemoMode}
                onViewApplication={handleViewApplication}
                onUpdateStatus={handleUpdateApplicantStatus}
              />

              {applications.length === 0 ? (
                <div className="empty-state-box">
                  <Users size={36} color="#64748B" />
                  <p className="empty-state-text">No candidate applications recorded yet.</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="rec-jobs-table">
                    <thead>
                      <tr>
                        <th>Candidate Name</th>
                        <th>Applied Position</th>
                        <th>Applied Date</th>
                        <th>Current Status</th>
                        <th>Update Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {applications.map((app) => (
                        <tr key={app.id}>
                          <td>
                            <div className="candidate-name-cell">
                              <strong>
                                {app.student_name ||
                                  (app.student_detail ? `${app.student_detail.first_name || ''} ${app.student_detail.middle_name || ''} ${app.student_detail.last_name || ''}`.replace(/\s+/g, ' ').trim() : '') ||
                                  'Name Not Available'}
                              </strong>
                              {(app.register_number || app.student_detail?.register_number) ? (
                                <span className="sub-text">Reg: {app.register_number || app.student_detail?.register_number}</span>
                              ) : null}
                            </div>
                          </td>
                          <td>{app.job_title || app.job_detail?.job_title || (typeof app.job === 'object' ? app.job?.job_title : '') || 'Job Title Not Available'}</td>
                          <td>{app.applied_at ? new Date(app.applied_at).toLocaleDateString() : 'N/A'}</td>
                          <td>
                            <span className={`status-pill pill-${(app.status || app.application_status || 'Applied').toLowerCase().replace(/\s+/g, '-')}`}>
                              {app.status || app.application_status || 'Applied'}
                            </span>
                          </td>
                          <td>
                            <div className="candidate-action-buttons">
                              <button 
                                className="btn-action-view" 
                                title="View Application Details"
                                onClick={() => handleViewApplication(app.id)}
                              >
                                <Eye size={14} />
                                <span>View App</span>
                              </button>
                              <button 
                                className="btn-action-shortlist" 

                                onClick={() => handleUpdateApplicantStatus(app.id, 'Shortlisted')}
                              >
                                Shortlist
                              </button>
                              <button 
                                className="btn-action-interview" 
                                onClick={() => handleOpenScheduleModal(app)}
                              >
                                Interview
                              </button>
                              <button 
                                className="btn-action-select" 
                                onClick={() => handleUpdateApplicantStatus(app.id, 'Selected')}
                              >
                                Select
                              </button>
                              {(app.status === 'Selected' || app.application_status === 'Selected') && (
                                <button 
                                  className="btn-action-view" 
                                  title="View / Download Candidate Offer Letter PDF"
                                  onClick={() => handleDownloadOfferLetter(app.id)}
                                >
                                  Offer Letter
                                </button>
                              )}
                              <button 
                                className="btn-action-reject" 
                                onClick={() => handleUpdateApplicantStatus(app.id, 'Rejected')}
                              >
                                Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}

          {/* Interviews Tab */}
          {activeTab === 'interviews' && (
            <RecruiterInterviewCalendar />
          )}


          {/* Company Profile Tab */}
          {activeTab === 'profile' && (
            <div className="dashboard-card-panel">
              <div className="panel-header">
                <h3>Company Profile Details</h3>
              </div>
              <div className="company-info-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div className="info-item">
                  <span className="info-label">Company Name</span>
                  <span className="info-val">{companyName}</span>
                </div>
                <div className="info-item">
                  <span className="info-label">Recruiter Lead</span>
                  <span className="info-val">{recruiterName}</span>
                </div>
                <div className="info-item">
                  <span className="info-label">Designation</span>
                  <span className="info-val">{profile?.designation || 'Hiring Lead'}</span>
                </div>
                <div className="info-item">
                  <span className="info-label">Official Email</span>
                  <span className="info-val">{profile?.official_email || user?.email}</span>
                </div>
                <div className="info-item">
                  <span className="info-label">Mobile Number</span>
                  <span className="info-val">{profile?.mobile_number || 'N/A'}</span>
                </div>
                <div className="info-item">
                  <span className="info-label">Hiring Volume</span>
                  <span className="info-val">{profile?.hiring_volume || '10-50'} Graduates / Year</span>
                </div>
              </div>
            </div>
          )}

          {/* Notifications Tab */}
          {activeTab === 'notifications' && (
            <div className="dashboard-card-panel">
              <div className="panel-header">
                <h3>Employer Notifications</h3>
              </div>
              {notifications.length === 0 ? (
                <div className="empty-state-box">
                  <Bell size={36} color="#64748B" />
                  <p className="empty-state-text">No employer notifications at this time.</p>
                </div>
              ) : (
                <div>
                  {notifications.map((notif) => (
                    <div key={notif.id} style={{ padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                      <strong>{notif.title}</strong>: {notif.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Settings Tab */}
          {activeTab === 'settings' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div className="dashboard-card-panel">
                <div className="panel-header">
                  <div>
                    <h3>Employer Account & Security Settings</h3>
                    <p style={{ fontSize: '13.5px', color: '#64748B', margin: '4px 0 0 0' }}>
                      Manage your corporate recruiter credentials, company profile details, and security.
                    </p>
                  </div>
                </div>

                <div className="company-info-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                  <div className="info-item">
                    <span className="info-label">Recruiter Lead Name</span>
                    <span className="info-val">{profile?.recruiter_name || user?.username || 'HR Representative'}</span>
                  </div>

                  <div className="info-item">
                    <span className="info-label">Designation</span>
                    <span className="info-val">{profile?.designation || 'HR Lead / Hiring Manager'}</span>
                  </div>

                  <div className="info-item">
                    <span className="info-label">Official Work Email</span>
                    <span className="info-val">{profile?.official_email || user?.email || 'N/A'}</span>
                  </div>

                  <div className="info-item">
                    <span className="info-label">Mobile Number</span>
                    <span className="info-val">{profile?.mobile_number || 'N/A'}</span>
                  </div>

                  <div className="info-item">
                    <span className="info-label">Account Role</span>
                    <span className="info-val">Corporate Recruiter</span>
                  </div>

                  <div className="info-item">
                    <span className="info-label">Company Name</span>
                    <span className="info-val">{profile?.company_name || 'Partner Employer'}</span>
                  </div>

                  <div className="info-item">
                    <span className="info-label">Hiring Volume</span>
                    <span className="info-val">{profile?.hiring_volume || '1-10 Candidates'}</span>
                  </div>

                  <div className="info-item">
                    <span className="info-label">Verification Status</span>
                    <div style={{ marginTop: '4px' }}>
                      <span className={`status-pill ${profile?.is_verified ? 'pill-completed' : 'pill-ongoing'}`}>
                        {profile?.is_verified ? 'Verified Employer' : 'Active Employer'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Security & Change Password Module */}
              <ChangePasswordCard />

              {/* Recruiter Notification & Alert Preferences */}
              <div className="dashboard-card-panel">
                <div className="panel-header">
                  <h3>Recruiter Notification Preferences</h3>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                    <div>
                      <strong style={{ fontSize: '14px', color: '#0F172A', display: 'block' }}>Candidate Application Alerts</strong>
                      <span style={{ fontSize: '12.5px', color: '#64748B' }}>Receive instant alerts when candidates apply to your posted jobs.</span>
                    </div>
                    <span className="status-pill pill-completed">Enabled</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                    <div>
                      <strong style={{ fontSize: '14px', color: '#0F172A', display: 'block' }}>Placement Drive Schedules</strong>
                      <span style={{ fontSize: '12.5px', color: '#64748B' }}>Receive updates on campus placement drive dates and venues.</span>
                    </div>
                    <span className="status-pill pill-completed">Enabled</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Post New Job Modal */}
      {showJobModal && (
        <div className="modal-backdrop">
          <div className="job-modal-content">
            <div className="modal-header">
              <h3>Post New Job Requirement</h3>
              <button className="btn-close-modal" onClick={() => setShowJobModal(false)}>
                <X size={20} />
              </button>
            </div>

            {jobSuccessMsg && (
              <div className="modal-success-banner">
                <CheckCircle2 size={18} />
                <span>{jobSuccessMsg}</span>
              </div>
            )}

            {jobFormError && (
              <div className="modal-error-banner">
                <AlertCircle size={18} />
                <span>{jobFormError}</span>
              </div>
            )}

            <form onSubmit={handleCreateJobSubmit} className="job-form">
              <div className="form-group">
                <label>Job Title *</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. Associate Software Engineer"
                  value={jobFormData.job_title}
                  onChange={(e) => setJobFormData({ ...jobFormData, job_title: e.target.value })}
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Location</label>
                  <input 
                    type="text"
                    placeholder="e.g. Bangalore / Hybrid"
                    value={jobFormData.location}
                    onChange={(e) => setJobFormData({ ...jobFormData, location: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Package (LPA)</label>
                  <input 
                    type="number"
                    step="0.1"
                    placeholder="e.g. 8.5"
                    value={jobFormData.package_lpa}
                    onChange={(e) => setJobFormData({ ...jobFormData, package_lpa: e.target.value })}
                  />
                </div>
              </div>

              <div className="jd-ai-assistant-box">
                <div className="jd-ai-assistant-head">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '12.5px', color: '#3730A3' }}>
                    <Sparkles size={14} />
                    <span>AI Job Description &amp; Skill-Tag Assistant</span>
                  </span>
                  <button
                    type="button"
                    className="btn-jd-ai-draft"
                    disabled={draftingJd || !jobFormData.job_title?.trim()}
                    onClick={handleGenerateAIDraft}
                  >
                    <Sparkles size={13} />
                    <span>{draftingJd ? 'Drafting...' : 'Draft JD & Extract Skills'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  className="jd-ai-notes-input"
                  placeholder="Optional quick notes: e.g. Python, Django, React, freshers, API integration..."
                  value={aiBriefNotes}
                  onChange={(e) => setAiBriefNotes(e.target.value)}
                />
                {aiDraftNotice && (
                  <div className="jd-ai-notice">{aiDraftNotice}</div>
                )}
              </div>

              <div className="form-group">
                <label>Job Description</label>
                <textarea 
                  rows="3"
                  placeholder="Brief overview of the role and responsibilities..."
                  value={jobFormData.job_description}
                  onChange={(e) => setJobFormData({ ...jobFormData, job_description: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Requirements & Eligibility</label>
                <textarea 
                  rows="3"
                  placeholder="Required skills, degree specialization, CGPA criteria..."
                  value={jobFormData.requirements}
                  onChange={(e) => setJobFormData({ ...jobFormData, requirements: e.target.value })}
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Required Skills Tags</label>
                  <div className="jd-skill-input-row">
                    <input
                      type="text"
                      placeholder="Add skill (e.g. Python)"
                      value={reqSkillInput}
                      onChange={(e) => setReqSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (reqSkillInput.trim()) {
                            setJobFormData((prev) => ({
                              ...prev,
                              required_skills: addSkillTag(prev.required_skills, reqSkillInput),
                            }));
                            setReqSkillInput('');
                          }
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn-add-skill-chip"
                      onClick={() => {
                        if (reqSkillInput.trim()) {
                          setJobFormData((prev) => ({
                            ...prev,
                            required_skills: addSkillTag(prev.required_skills, reqSkillInput),
                          }));
                          setReqSkillInput('');
                        }
                      }}
                    >
                      + Add
                    </button>
                  </div>
                  <div className="jd-chips-list">
                    {(jobFormData.required_skills || []).map((sk) => (
                      <span key={`req-${sk}`} className="jd-chip req">
                        {sk}
                        <button
                          type="button"
                          aria-label={`Remove ${sk}`}
                          onClick={() =>
                            setJobFormData((prev) => ({
                              ...prev,
                              required_skills: removeSkillTag(prev.required_skills, sk),
                            }))
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label>Preferred Skills Tags</label>
                  <div className="jd-skill-input-row">
                    <input
                      type="text"
                      placeholder="Add bonus skill (e.g. Docker)"
                      value={prefSkillInput}
                      onChange={(e) => setPrefSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (prefSkillInput.trim()) {
                            setJobFormData((prev) => ({
                              ...prev,
                              preferred_skills: addSkillTag(prev.preferred_skills, prefSkillInput),
                            }));
                            setPrefSkillInput('');
                          }
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn-add-skill-chip"
                      onClick={() => {
                        if (prefSkillInput.trim()) {
                          setJobFormData((prev) => ({
                            ...prev,
                            preferred_skills: addSkillTag(prev.preferred_skills, prefSkillInput),
                          }));
                          setPrefSkillInput('');
                        }
                      }}
                    >
                      + Add
                    </button>
                  </div>
                  <div className="jd-chips-list">
                    {(jobFormData.preferred_skills || []).map((sk) => (
                      <span key={`pref-${sk}`} className="jd-chip pref">
                        {sk}
                        <button
                          type="button"
                          aria-label={`Remove ${sk}`}
                          onClick={() =>
                            setJobFormData((prev) => ({
                              ...prev,
                              preferred_skills: removeSkillTag(prev.preferred_skills, sk),
                            }))
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label>Application Deadline</label>
                <DatePicker 
                  minDate="today"
                  value={jobFormData.application_deadline || ''}
                  onChange={(val) => setJobFormData({ ...jobFormData, application_deadline: val })}
                  placeholder="dd-mm-yyyy"
                  ariaLabel="Application Deadline"
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-modal-cancel" onClick={() => setShowJobModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-modal-submit" disabled={submittingJob}>
                  {submittingJob ? 'Publishing...' : 'Publish Job Posting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Candidate Application Review Modal */}
      {showReviewModal && (
        <div className="modal-backdrop">
          <div className="candidate-review-modal-content">
            <div className="modal-header">
              <h3>Candidate Application Review</h3>
              <button className="btn-close-modal" onClick={() => { setShowReviewModal(false); setSelectedApp(null); }}>
                <X size={20} />
              </button>
            </div>

            {loadingAppDetail ? (
              <div className="empty-state-box" style={{ border: 'none', background: 'transparent' }}>
                <Sparkles size={28} className="spin-gear-icon" color="#10B981" />
                <p>Fetching candidate details...</p>
              </div>
            ) : selectedApp ? (
              <>
                {/* Header Banner */}
                <div className="candidate-review-banner">
                  <div className="candidate-large-avatar">
                    {selectedApp.student_detail?.profile_photo ? (
                      <img 
                        src={selectedApp.student_detail.profile_photo.startsWith('http') || selectedApp.student_detail.profile_photo.startsWith('/') ? selectedApp.student_detail.profile_photo : `/media/${selectedApp.student_detail.profile_photo}`} 
                        alt="Candidate Photo" 
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                        onError={(e) => { e.target.onerror = null; e.target.style.display = 'none'; }}
                      />
                    ) : (
                      selectedApp.student_detail?.first_name ? selectedApp.student_detail.first_name[0].toUpperCase() : 'C'
                    )}
                  </div>
                  <div className="candidate-banner-info">
                    <h3>{`${selectedApp.student_detail?.first_name || ''} ${selectedApp.student_detail?.middle_name || ''} ${selectedApp.student_detail?.last_name || ''}`.trim() || 'Candidate Name'}</h3>
                    <p className="candidate-banner-sub">
                      Register No: <strong>{selectedApp.student_detail?.register_number || 'Not provided'}</strong> • Applied for: <strong>{selectedApp.job_detail?.job_title || 'Position'}</strong>
                    </p>
                    <p className="candidate-banner-sub" style={{ fontSize: '12.5px', marginTop: '2px' }}>
                      Application Date: {selectedApp.applied_at ? new Date(selectedApp.applied_at).toLocaleDateString() : 'N/A'}
                    </p>
                  </div>
                  <div>
                    <span className={`status-pill pill-${(selectedApp.application_status || 'Applied').toLowerCase().replace(/\s+/g, '-')}`} style={{ fontSize: '13px', padding: '6px 14px' }}>
                      {selectedApp.application_status || 'Applied'}
                    </span>
                  </div>
                </div>

                {/* Section 1: Basic & Contact Information */}
                <div className="review-section-card">
                  <h4 className="review-section-title">
                    <UserCheck size={18} color="#3B82F6" />
                    <span>Basic & Contact Information</span>
                  </h4>
                  <div className="review-kv-grid">
                    <div className="review-kv-item">
                      <span className="review-kv-label">Full Name</span>
                      <span className="review-kv-value">{`${selectedApp.student_detail?.first_name || ''} ${selectedApp.student_detail?.middle_name || ''} ${selectedApp.student_detail?.last_name || ''}`.trim() || 'Not provided'}</span>
                    </div>
                    <div className="review-kv-item">
                      <span className="review-kv-label">Institution / College</span>
                      <span className="review-kv-value">{selectedApp.student_detail?.institution_detail?.institution_name || 'Not provided'}</span>
                    </div>
                    <div className="review-kv-item">
                      <span className="review-kv-label">Program / Degree</span>
                      <span className="review-kv-value">{selectedApp.student_detail?.current_education?.program_detail?.name || 'Not provided'}</span>
                    </div>
                    <div className="review-kv-item">
                      <span className="review-kv-label">Branch / Specialization</span>
                      <span className="review-kv-value">{selectedApp.student_detail?.current_education?.branch_detail?.name || selectedApp.student_detail?.current_education?.field_of_study || 'Not provided'}</span>
                    </div>
                    <div className="review-kv-item">
                      <span className="review-kv-label">Semester & Batch</span>
                      <span className="review-kv-value">{selectedApp.student_detail?.current_education?.semester ? `Semester ${selectedApp.student_detail.current_education.semester} (${selectedApp.student_detail.current_education.batch || ''})` : 'Not provided'}</span>
                    </div>
                    <div className="review-kv-item">
                      <span className="review-kv-label">Primary Email</span>
                      <span className="review-kv-value">{selectedApp.student_detail?.contact?.primary_email || 'Not provided'}</span>
                    </div>
                    <div className="review-kv-item">
                      <span className="review-kv-label">Mobile Number</span>
                      <span className="review-kv-value">{selectedApp.student_detail?.contact?.mobile_number || 'Not provided'}</span>
                    </div>
                    <div className="review-kv-item">
                      <span className="review-kv-label">Location / Address</span>
                      <span className="review-kv-value">{selectedApp.student_detail?.contact?.city ? `${selectedApp.student_detail.contact.city}, ${selectedApp.student_detail.contact.state} - ${selectedApp.student_detail.contact.pincode}` : 'Not provided'}</span>
                    </div>
                  </div>
                </div>

                {/* Section 2: Academic Details */}
                <div className="review-section-card">
                  <h4 className="review-section-title">
                    <GraduationCap size={18} color="#8B5CF6" />
                    <span>Academic Performance</span>
                  </h4>
                  <div className="review-kv-grid" style={{ marginBottom: '14px' }}>
                    <div className="review-kv-item">
                      <span className="review-kv-label">Current CGPA</span>
                      <span className="review-kv-value" style={{ color: '#10B981', fontSize: '16px' }}>
                        {selectedApp.student_detail?.current_education?.cgpa ? `${selectedApp.student_detail.current_education.cgpa} / 10.0` : 'Not provided'}
                      </span>
                    </div>
                    <div className="review-kv-item">
                      <span className="review-kv-label">Active Backlogs</span>
                      <span className="review-kv-value" style={{ color: selectedApp.student_detail?.current_education?.active_backlogs > 0 ? '#EF4444' : '#0F172A' }}>
                        {selectedApp.student_detail?.current_education?.active_backlogs ?? 'Not provided'}
                      </span>
                    </div>
                  </div>

                  {/* Previous Educations */}
                  <h5 style={{ fontSize: '12px', fontWeight: 700, color: '#64748B', marginBottom: '8px', textTransform: 'uppercase' }}>Previous Qualifications</h5>
                  {selectedApp.student_detail?.previous_educations && selectedApp.student_detail.previous_educations.length > 0 ? (
                    <div className="table-responsive">
                      <table className="rec-jobs-table" style={{ fontSize: '13px' }}>
                        <thead>
                          <tr>
                            <th>Qualification</th>
                            <th>Board / University</th>
                            <th>School / Institution</th>
                            <th>Year</th>
                            <th>Score (%)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedApp.student_detail.previous_educations.map((edu, idx) => (
                            <tr key={idx}>
                              <td style={{ fontWeight: 700 }}>{edu.qualification_type_detail?.name || 'Qualification'}</td>
                              <td>{edu.board_or_university || 'N/A'}</td>
                              <td>{edu.institution_name || 'N/A'}</td>
                              <td>{edu.year_of_passing || 'N/A'}</td>
                              <td><strong>{edu.percentage ? `${edu.percentage}%` : 'N/A'}</strong></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p style={{ fontSize: '13px', color: '#64748B', margin: 0 }}>Not provided.</p>
                  )}
                </div>

                {/* Section 3: Skills */}
                <div className="review-section-card">
                  <h4 className="review-section-title">
                    <Sparkles size={18} color="#10B981" />
                    <span>Skills & Competencies</span>
                  </h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {['Python', 'Django REST Framework', 'React.js', 'PostgreSQL', 'JavaScript', 'Git', selectedApp.student_detail?.current_education?.field_of_study].filter(Boolean).map((sk, idx) => (
                      <span key={idx} className="status-pill pill-open" style={{ fontSize: '12.5px', padding: '5px 12px' }}>
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Section 4: Projects */}
                <div className="review-section-card">
                  <h4 className="review-section-title">
                    <FileText size={18} color="#3B82F6" />
                    <span>Projects</span>
                  </h4>
                  <p style={{ fontSize: '13.5px', color: '#64748B', margin: 0 }}>Not provided.</p>
                </div>

                {/* Section 5: Experience & Internships */}
                <div className="review-section-card">
                  <h4 className="review-section-title">
                    <Briefcase size={18} color="#F59E0B" />
                    <span>Internships & Work Experience</span>
                  </h4>
                  {selectedApp.student_detail?.experiences && selectedApp.student_detail.experiences.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {selectedApp.student_detail.experiences.map((exp, idx) => (
                        <div key={idx} style={{ padding: '12px', background: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                          <strong style={{ fontSize: '14.5px', color: '#0F172A', display: 'block' }}>
                            {exp.designation} <span style={{ fontSize: '12.5px', color: '#3B82F6', fontWeight: 600 }}>({exp.employment_type_detail?.name || 'Internship'})</span>
                          </strong>
                          <span style={{ fontSize: '13px', color: '#475569', display: 'block', marginTop: '2px' }}>
                            🏢 {exp.company_name} • 📍 {exp.location || 'Remote'} • 📅 {exp.start_date} to {exp.end_date || 'Present'}
                          </span>
                          {exp.description && (
                            <p style={{ fontSize: '13px', color: '#334155', marginTop: '6px', margin: '6px 0 0 0' }}>
                              {exp.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ fontSize: '13.5px', color: '#64748B', margin: 0 }}>No internship or experience provided.</p>
                  )}
                </div>

                {/* Section 6: Resume & Uploaded Documents */}
                <div className="review-section-card">
                  <h4 className="review-section-title">
                    <ShieldCheck size={18} color="#10B981" />
                    <span>Resume & Uploaded Documents</span>
                  </h4>
                  <div className="review-kv-grid">
                    <div className="review-kv-item">
                      <span className="review-kv-label">Resume</span>
                      <div style={{ marginTop: '4px' }}>
                        {selectedApp.student_detail?.documents?.resume ? (
                          <button 
                            type="button"
                            onClick={() => handleViewResume(selectedApp.id)}
                            className="document-download-btn"
                            style={{ cursor: 'pointer', background: 'none', border: 'none', padding: 0 }}
                          >
                            <FileText size={15} />
                            <span>View / Download Resume (PDF)</span>
                          </button>
                        ) : (
                          <span style={{ color: '#94A3B8', fontSize: '13.5px' }}>Resume not uploaded.</span>
                        )}
                      </div>
                    </div>

                    <div className="review-kv-item">
                      <span className="review-kv-label">Class X Certificate</span>
                      <div style={{ marginTop: '4px' }}>
                        {selectedApp.student_detail?.documents?.class10_certificate ? (
                          <a 
                            href={selectedApp.student_detail.documents.class10_certificate.startsWith('http') || selectedApp.student_detail.documents.class10_certificate.startsWith('/') ? selectedApp.student_detail.documents.class10_certificate : `/media/${selectedApp.student_detail.documents.class10_certificate}`} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="document-download-btn"
                          >
                            <Eye size={15} />
                            <span>View Class X Certificate</span>
                          </a>
                        ) : (
                          <span style={{ color: '#94A3B8', fontSize: '13.5px' }}>Not uploaded.</span>
                        )}
                      </div>
                    </div>

                    <div className="review-kv-item">
                      <span className="review-kv-label">Class XII Certificate</span>
                      <div style={{ marginTop: '4px' }}>
                        {selectedApp.student_detail?.documents?.class12_certificate ? (
                          <a 
                            href={selectedApp.student_detail.documents.class12_certificate.startsWith('http') || selectedApp.student_detail.documents.class12_certificate.startsWith('/') ? selectedApp.student_detail.documents.class12_certificate : `/media/${selectedApp.student_detail.documents.class12_certificate}`} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="document-download-btn"
                          >
                            <Eye size={15} />
                            <span>View Class XII Certificate</span>
                          </a>
                        ) : (
                          <span style={{ color: '#94A3B8', fontSize: '13.5px' }}>Not uploaded.</span>
                        )}
                      </div>
                    </div>

                    <div className="review-kv-item">
                      <span className="review-kv-label">Degree Marksheet</span>
                      <div style={{ marginTop: '4px' }}>
                        {selectedApp.student_detail?.documents?.degree_marksheet ? (
                          <a 
                            href={selectedApp.student_detail.documents.degree_marksheet.startsWith('http') || selectedApp.student_detail.documents.degree_marksheet.startsWith('/') ? selectedApp.student_detail.documents.degree_marksheet : `/media/${selectedApp.student_detail.documents.degree_marksheet}`} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="document-download-btn"
                          >
                            <Eye size={15} />
                            <span>View Degree Marksheet</span>
                          </a>
                        ) : (
                          <span style={{ color: '#94A3B8', fontSize: '13.5px' }}>Not uploaded.</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section 7: Job & Applicant Eligibility Comparison */}
                <div className="review-section-card">
                  <h4 className="review-section-title">
                    <Briefcase size={18} color="#059669" />
                    <span>Job Requirement & Candidate Eligibility</span>
                  </h4>
                  <div className="review-kv-grid">
                    <div className="review-kv-item">
                      <span className="review-kv-label">Job Title & Package</span>
                      <span className="review-kv-value">{selectedApp.job_detail?.job_title} ({selectedApp.job_detail?.package_lpa ? `${selectedApp.job_detail.package_lpa} LPA` : 'Competitive'})</span>
                    </div>
                    <div className="review-kv-item">
                      <span className="review-kv-label">Min CGPA Required</span>
                      <span className="review-kv-value">
                        {selectedApp.job_detail?.minimum_cgpa ?? '0.0'} (Candidate: <strong>{selectedApp.student_detail?.current_education?.cgpa || 'N/A'}</strong>)
                      </span>
                    </div>
                    <div className="review-kv-item">
                      <span className="review-kv-label">Max Backlogs Allowed</span>
                      <span className="review-kv-value">
                        {selectedApp.job_detail?.maximum_active_backlogs ?? '0'} (Candidate: <strong>{selectedApp.student_detail?.current_education?.active_backlogs ?? '0'}</strong>)
                      </span>
                    </div>
                    <div className="review-kv-item">
                      <span className="review-kv-label">Location & Work Mode</span>
                      <span className="review-kv-value">{selectedApp.job_detail?.location || 'Remote'} ({selectedApp.job_detail?.work_mode_detail?.name || 'Hybrid'})</span>
                    </div>
                  </div>
                </div>

                {/* Candidate Selection & Offer Letter Status Banner */}
                {selectedApp.application_status === 'Selected' && (
                  <div style={{
                    margin: '16px 24px 0 24px',
                    padding: '14px 18px',
                    borderRadius: '8px',
                    background: selectedApp.offer_letter_sent ? '#F0FDF4' : '#FFFBEB',
                    border: `1px solid ${selectedApp.offer_letter_sent ? '#BBF7D0' : '#FDE68A'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '12px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <CheckCircle2 size={20} color={selectedApp.offer_letter_sent ? '#16A34A' : '#D97706'} />
                      <div>
                        <div style={{ fontSize: '13.5px', fontWeight: 700, color: selectedApp.offer_letter_sent ? '#15803D' : '#B45309' }}>
                          {selectedApp.offer_letter_sent ? 'Candidate Selected & Offer Letter Delivered' : 'Candidate Selected (Offer Email Pending / Unsent)'}
                        </div>
                        <div style={{ fontSize: '12.5px', color: '#64748B' }}>
                          {selectedApp.offer_letter_sent
                            ? 'Official provisional offer letter PDF delivered via email.'
                            : 'Status is persisted as Selected. You can deliver or retry sending the offer letter email.'}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn-action-view"
                        style={{ padding: '6px 14px', fontSize: '12.5px', borderRadius: '6px' }}
                        title="Download official candidate offer letter PDF"
                        onClick={() => handleDownloadOfferLetter(selectedApp.id)}
                      >
                        <FileText size={14} />
                        <span>View Offer PDF</span>
                      </button>
                      <button
                        type="button"
                        className="btn-action-select"
                        style={{ padding: '6px 14px', fontSize: '12.5px', borderRadius: '6px' }}
                        title="Deliver offer letter via email"
                        onClick={() => handleResendOfferEmail(selectedApp.id)}
                      >
                        <Sparkles size={14} />
                        <span>{selectedApp.offer_letter_sent ? 'Resend Email' : 'Send Offer Email'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Footer Decision Buttons */}
                <div className="candidate-modal-footer">
                  <div className="candidate-action-buttons">
                    <button 
                      className="btn-action-shortlist" 
                      style={{ padding: '8px 16px', fontSize: '13px' }}
                      onClick={() => handleUpdateApplicantStatus(selectedApp.id, 'Shortlisted')}
                    >
                      <UserCheck size={16} />
                      <span>Shortlist</span>
                    </button>

                    <button 
                      className="btn-action-interview" 
                      style={{ padding: '8px 16px', fontSize: '13px' }}
                      onClick={() => handleOpenScheduleModal(selectedApp)}
                    >
                      <Calendar size={16} />
                      <span>Interview</span>
                    </button>

                    <button 
                      className="btn-action-select" 
                      style={{ padding: '8px 16px', fontSize: '13px' }}
                      onClick={() => handleUpdateApplicantStatus(selectedApp.id, 'Selected')}
                    >
                      <CheckCircle2 size={16} />
                      <span>Select</span>
                    </button>

                    <button 
                      className="btn-action-reject" 
                      style={{ padding: '8px 16px', fontSize: '13px' }}
                      onClick={() => handleUpdateApplicantStatus(selectedApp.id, 'Rejected')}
                    >
                      <UserX size={16} />
                      <span>Reject</span>
                    </button>
                  </div>

                  <button 
                    type="button" 
                    className="btn-modal-cancel"
                    onClick={() => { setShowReviewModal(false); setSelectedApp(null); }}
                  >
                    Close
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Schedule Interview Modal */}
      {showScheduleModal && schedulingApp && (
        <ScheduleInterviewModal
          application={schedulingApp}
          isDemoMode={isDemoMode}
          onClose={(duplicateMsg) => {
            setShowScheduleModal(false);
            setSchedulingApp(null);
            if (duplicateMsg && typeof duplicateMsg === 'string') {
              setActionMessage(duplicateMsg);
              setTimeout(() => setActionMessage(''), 7000);
            }
          }}
          onDuplicate={(duplicateMsg) => {
            setShowScheduleModal(false);
            setSchedulingApp(null);
            if (duplicateMsg && typeof duplicateMsg === 'string') {
              setActionMessage(duplicateMsg);
              setTimeout(() => setActionMessage(''), 7000);
            }
          }}
          onSuccess={({ message, interview }) => {
            setShowScheduleModal(false);
            setSchedulingApp(null);
            if (isDemoMode && interview) {
              setInterviews(prev => [interview, ...prev]);
              setApplications(prev => prev.map(a => a.id === interview.application ? { ...a, application_status: 'Interview Scheduled' } : a));
              setRecruiterStats(prev => ({ ...prev, interviews_scheduled: (prev?.interviews_scheduled || 0) + 1 }));
            }
            if (message && typeof message === 'string') {
              setActionMessage(message);
              setDemoToast(message);
              setTimeout(() => { setActionMessage(''); setDemoToast(''); }, 7000);
            }
            if (!isDemoMode) fetchRecruiterDashboardData();
          }}
        />
      )}
    </div>
  );
}


