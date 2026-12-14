/**
 * PLACENTRA — Centralized Fictional Presentation Demo Dataset
 * 
 * Exclusively for MCA Project Panel Demonstration.
 * All organizations, candidates, jobs, applications, drives, and statistics are fictional.
 * Changes are strictly kept in client-side React state and never committed to production.
 */

// Helper to generate dynamic dates relative to current date (e.g. today + offsetDays)
export const getRelativeDate = (offsetDays = 0, timeStr = null) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const dateStr = `${yyyy}-${mm}-${dd}`;
  if (timeStr) return `${dateStr}T${timeStr}:00Z`;
  return dateStr;
};

// 1. Fictional Partner Organizations
export const DEMO_ORGANIZATIONS = [
  {
    id: 101,
    company_name: 'Northstar Digital Works (Demo)',
    recruiter_name: 'Anita Rao (Demo)',
    recruiter_email: 'anita.rao@example.test',
    company_website: 'https://northstar-digital.example.test',
    industry: 'Software Development & Cloud Engineering',
    approval_status: 'Approved',
    is_verified: true,
    location: 'Kochi & Bengaluru',
    company_description: 'Northstar Digital Works (Demo) is a fictional enterprise engineering firm specializing in modern full-stack web applications, distributed cloud services, and candidate talent acceleration.',
    total_jobs_posted: 2,
    applications_count: 4,
    shortlisted_count: 1,
    interviews_count: 2,
    selected_count: 1
  },
  {
    id: 102,
    company_name: 'BluePeak Software Studio (Demo)',
    recruiter_name: 'Priya Sharma (Demo)',
    recruiter_email: 'priya.sharma@example.test',
    company_website: 'https://bluepeak-studio.example.test',
    industry: 'Product Engineering & Enterprise SaaS',
    approval_status: 'Approved',
    is_verified: true,
    location: 'Thiruvananthapuram & Remote',
    company_description: 'BluePeak Software Studio (Demo) builds scalable cloud software, responsive UI systems, and enterprise design engineering platforms.',
    total_jobs_posted: 2,
    applications_count: 2,
    shortlisted_count: 0,
    interviews_count: 1,
    selected_count: 1
  },
  {
    id: 103,
    company_name: 'CedarWave Analytics (Demo)',
    recruiter_name: 'Vikram Joshi (Demo)',
    recruiter_email: 'vikram.joshi@example.test',
    company_website: 'https://cedarwave-analytics.example.test',
    industry: 'Data Intelligence & Automated Testing',
    approval_status: 'Approved',
    is_verified: true,
    location: 'Kochi',
    company_description: 'CedarWave Analytics (Demo) specializes in AI-driven test automation, continuous quality assurance, and big-data streaming architectures.',
    total_jobs_posted: 1,
    applications_count: 1,
    shortlisted_count: 0,
    interviews_count: 0,
    selected_count: 0
  },
  {
    id: 104,
    company_name: 'OrbitNest Technologies (Demo)',
    recruiter_name: 'Siddharth Varma (Demo)',
    recruiter_email: 'siddharth.varma@example.test',
    company_website: 'https://orbitnest-tech.example.test',
    industry: 'Cloud Infrastructure & AI Analytics',
    approval_status: 'Approved',
    is_verified: true,
    location: 'Bengaluru',
    company_description: 'OrbitNest Technologies (Demo) delivers high-throughput cloud data pipelines, predictive intelligence dashboards, and DevOps toolchains.',
    total_jobs_posted: 1,
    applications_count: 2,
    shortlisted_count: 0,
    interviews_count: 0,
    selected_count: 0
  }
];

// 2. Fictional Student Candidates (6)
export const DEMO_STUDENTS = [
  {
    id: 201,
    first_name: 'Maya',
    last_name: 'Joseph (Demo)',
    email: 'maya.joseph@example.test',
    phone_number: '+91 98765 43210',
    university_reg_no: 'RIT25MCA-1042',
    gender: 'Female',
    date_of_birth: '2003-05-14',
    profile_completion: 95,
    program: 'MCA',
    branch: 'Computer Applications',
    placement_status: 'Placed',
    selected_count: 1,
    applications_count: 3,
    current_education: {
      degree_name: 'Master of Computer Applications (MCA)',
      specialization: 'Computer Applications & Web Engineering',
      institution_name: 'Riverstone Institute of Technology (Demo)',
      cgpa: '8.72',
      passing_year: 2027,
      admission_year: 2025
    },
    education_history: [
      {
        id: 1,
        degree_name: 'Bachelor of Computer Applications (BCA)',
        institution_name: 'Riverstone College of Arts & Science (Demo)',
        board_university: 'State Technological University',
        cgpa: '8.50',
        passing_year: 2025
      },
      {
        id: 2,
        degree_name: 'Higher Secondary (XII)',
        institution_name: 'St. Teresa Higher Secondary School (Demo)',
        board_university: 'State Board',
        cgpa: '8.90',
        passing_year: 2022
      }
    ],
    skills: ['React.js', 'Node.js', 'Python', 'Django', 'PostgreSQL', 'RESTful APIs', 'Git', 'Tailwind CSS'],
    experience_set: [
      {
        id: 1,
        company_name: 'Apex Web Labs (Demo)',
        designation: 'Frontend Engineering Intern',
        employment_type: 'Internship',
        location: 'Kochi (Remote)',
        start_date: getRelativeDate(-120),
        end_date: getRelativeDate(-30),
        is_current: false,
        description: 'Developed reusable React component libraries, integrated REST endpoints with Axios, and optimized web performance.',
        skills: ['React.js', 'JavaScript', 'CSS3']
      }
    ],
    resume_name: 'Maya_Joseph_Resume_Demo.pdf',
    resume_url: '#demo-resume-preview'
  },
  {
    id: 202,
    first_name: 'Arjun',
    last_name: 'Nair (Demo)',
    email: 'arjun.nair@example.test',
    phone_number: '+91 98765 43211',
    university_reg_no: 'RIT25MCA-1043',
    gender: 'Male',
    date_of_birth: '2003-08-22',
    profile_completion: 90,
    program: 'MCA',
    branch: 'Computer Applications',
    placement_status: 'In Process',
    selected_count: 0,
    applications_count: 2,
    current_education: {
      degree_name: 'Master of Computer Applications (MCA)',
      specialization: 'Software Architecture & Cloud Computing',
      institution_name: 'Riverstone Institute of Technology (Demo)',
      cgpa: '8.45',
      passing_year: 2027,
      admission_year: 2025
    },
    skills: ['Python', 'Django', 'FastAPI', 'Docker', 'PostgreSQL', 'Redis'],
    resume_name: 'Arjun_Nair_Resume_Demo.pdf',
    resume_url: '#demo-resume-preview'
  },
  {
    id: 203,
    first_name: 'Neha',
    last_name: 'Mathew (Demo)',
    email: 'neha.mathew@example.test',
    phone_number: '+91 98765 43212',
    university_reg_no: 'RIT25MCA-1044',
    gender: 'Female',
    date_of_birth: '2003-11-05',
    profile_completion: 85,
    program: 'MCA',
    branch: 'Computer Applications',
    placement_status: 'In Process',
    selected_count: 0,
    applications_count: 1,
    current_education: {
      degree_name: 'Master of Computer Applications (MCA)',
      specialization: 'Cloud Microservices & DevOps',
      institution_name: 'Riverstone Institute of Technology (Demo)',
      cgpa: '8.60',
      passing_year: 2027,
      admission_year: 2025
    },
    skills: ['Python', 'Django', 'REST APIs', 'AWS', 'Linux', 'Git'],
    resume_name: 'Neha_Mathew_Resume_Demo.pdf',
    resume_url: '#demo-resume-preview'
  },
  {
    id: 204,
    first_name: 'Rohan',
    last_name: 'Das (Demo)',
    email: 'rohan.das@example.test',
    phone_number: '+91 98765 43213',
    university_reg_no: 'RIT25MCA-1045',
    gender: 'Male',
    date_of_birth: '2003-02-19',
    profile_completion: 92,
    program: 'MCA',
    branch: 'Computer Applications',
    placement_status: 'Placed',
    selected_count: 1,
    applications_count: 1,
    current_education: {
      degree_name: 'Master of Computer Applications (MCA)',
      specialization: 'Enterprise Software Systems',
      institution_name: 'Riverstone Institute of Technology (Demo)',
      cgpa: '8.90',
      passing_year: 2027,
      admission_year: 2025
    },
    skills: ['Java', 'Spring Boot', 'Microservices', 'MySQL', 'Kubernetes'],
    resume_name: 'Rohan_Das_Resume_Demo.pdf',
    resume_url: '#demo-resume-preview'
  },
  {
    id: 205,
    first_name: 'Diya',
    last_name: 'Thomas (Demo)',
    email: 'diya.thomas@example.test',
    phone_number: '+91 98765 43214',
    university_reg_no: 'RIT25MCA-1046',
    gender: 'Female',
    date_of_birth: '2003-07-30',
    profile_completion: 88,
    program: 'MCA',
    branch: 'Computer Applications',
    placement_status: 'In Process',
    selected_count: 0,
    applications_count: 1,
    current_education: {
      degree_name: 'Master of Computer Applications (MCA)',
      specialization: 'Quality Engineering & Testing',
      institution_name: 'Riverstone Institute of Technology (Demo)',
      cgpa: '8.30',
      passing_year: 2027,
      admission_year: 2025
    },
    skills: ['Python', 'Selenium', 'Cypress', 'API Testing', 'Postman'],
    resume_name: 'Diya_Thomas_Resume_Demo.pdf',
    resume_url: '#demo-resume-preview'
  },
  {
    id: 206,
    first_name: 'Liam',
    last_name: 'George (Demo)',
    email: 'liam.george@example.test',
    phone_number: '+91 98765 43215',
    university_reg_no: 'RIT25MCA-1047',
    gender: 'Male',
    date_of_birth: '2002-12-11',
    profile_completion: 80,
    program: 'MCA',
    branch: 'Computer Applications',
    placement_status: 'In Process',
    selected_count: 0,
    applications_count: 1,
    current_education: {
      degree_name: 'Master of Computer Applications (MCA)',
      specialization: 'Data Science & Predictive Modeling',
      institution_name: 'Riverstone Institute of Technology (Demo)',
      cgpa: '7.95',
      passing_year: 2027,
      admission_year: 2025
    },
    skills: ['Python', 'SQL', 'Power BI', 'Pandas', 'Scikit-Learn'],
    resume_name: 'Liam_George_Resume_Demo.pdf',
    resume_url: '#demo-resume-preview'
  }
];

// 3. Fictional Job Postings (6)
export const DEMO_JOBS = [
  {
    id: 301,
    job_title: 'Junior Full-Stack Developer',
    recruiter: 101,
    company_name: 'Northstar Digital Works (Demo)',
    recruiter_detail: {
      id: 101,
      company_name: 'Northstar Digital Works (Demo)',
      company_website: 'https://northstar-digital.example.test',
      industry: 'Software Development'
    },
    description: 'We are seeking an enthusiastic Junior Full-Stack Developer to design, implement, and maintain responsive web applications using React.js, Node.js, and PostgreSQL.',
    location: 'Kochi / Bengaluru (Hybrid)',
    work_mode: 'Hybrid',
    work_mode_detail: { name: 'Hybrid' },
    hiring_type_detail: { name: 'Campus Placement' },
    employment_type_detail: { name: 'Full Time' },
    package_lpa: '6.50',
    min_cgpa: '6.5',
    eligible_branches: 'MCA, B.Tech CSE/IT',
    application_deadline: getRelativeDate(20),
    status: 'Approved',
    is_active: true,
    total_applications: 2,
    posted_at: getRelativeDate(-14)
  },
  {
    id: 302,
    job_title: 'Backend Developer Intern',
    recruiter: 101,
    company_name: 'Northstar Digital Works (Demo)',
    recruiter_detail: {
      id: 101,
      company_name: 'Northstar Digital Works (Demo)',
      company_website: 'https://northstar-digital.example.test',
      industry: 'Software Development'
    },
    description: '6-month intensive backend development internship focusing on Python, Django REST framework, database query optimization, and REST API microservices.',
    location: 'Kochi (Hybrid)',
    work_mode: 'Hybrid',
    work_mode_detail: { name: 'Hybrid' },
    hiring_type_detail: { name: 'Internship with PPO' },
    employment_type_detail: { name: 'Internship' },
    package_lpa: '4.20',
    min_cgpa: '6.0',
    eligible_branches: 'MCA, B.Tech CSE',
    application_deadline: getRelativeDate(25),
    status: 'Approved',
    is_active: true,
    total_applications: 2,
    posted_at: getRelativeDate(-10)
  },
  {
    id: 303,
    job_title: 'Graduate Software Engineer',
    recruiter: 102,
    company_name: 'BluePeak Software Studio (Demo)',
    recruiter_detail: {
      id: 102,
      company_name: 'BluePeak Software Studio (Demo)',
      company_website: 'https://bluepeak-studio.example.test',
      industry: 'Product Engineering'
    },
    description: 'Graduate engineering role building distributed Java Spring Boot microservices, high-throughput message brokers, and enterprise SQL data layers.',
    location: 'Thiruvananthapuram (On-site)',
    work_mode: 'On-site',
    work_mode_detail: { name: 'On-site' },
    hiring_type_detail: { name: 'Campus Placement' },
    employment_type_detail: { name: 'Full Time' },
    package_lpa: '5.80',
    min_cgpa: '7.0',
    eligible_branches: 'MCA, B.Tech, M.Sc CS',
    application_deadline: getRelativeDate(18),
    status: 'Approved',
    is_active: true,
    total_applications: 1,
    posted_at: getRelativeDate(-12)
  },
  {
    id: 304,
    job_title: 'Frontend Developer',
    recruiter: 102,
    company_name: 'BluePeak Software Studio (Demo)',
    recruiter_detail: {
      id: 102,
      company_name: 'BluePeak Software Studio (Demo)',
      company_website: 'https://bluepeak-studio.example.test',
      industry: 'Product Engineering'
    },
    description: 'Build polished user interfaces, accessible web design tokens, and state-managed web client workflows in modern React and TypeScript.',
    location: 'Remote (Pan-India)',
    work_mode: 'Remote',
    work_mode_detail: { name: 'Remote' },
    hiring_type_detail: { name: 'Full-time' },
    employment_type_detail: { name: 'Full Time' },
    package_lpa: '5.20',
    min_cgpa: '6.5',
    eligible_branches: 'MCA, B.Tech',
    application_deadline: getRelativeDate(15),
    status: 'Approved',
    is_active: true,
    total_applications: 1,
    posted_at: getRelativeDate(-8)
  },
  {
    id: 305,
    job_title: 'QA Automation Intern',
    recruiter: 103,
    company_name: 'CedarWave Analytics (Demo)',
    recruiter_detail: {
      id: 103,
      company_name: 'CedarWave Analytics (Demo)',
      company_website: 'https://cedarwave-analytics.example.test',
      industry: 'Data Intelligence'
    },
    description: 'Automate testing frameworks using Selenium, PyTest, and Postman API runners. Ensure quality reliability across enterprise analytics pipelines.',
    location: 'Kochi (Hybrid)',
    work_mode: 'Hybrid',
    work_mode_detail: { name: 'Hybrid' },
    hiring_type_detail: { name: 'Internship' },
    employment_type_detail: { name: 'Internship' },
    package_lpa: '3.80',
    min_cgpa: '6.0',
    eligible_branches: 'MCA, B.Tech CSE/IT/ECE',
    application_deadline: getRelativeDate(30),
    status: 'Approved',
    is_active: true,
    total_applications: 1,
    posted_at: getRelativeDate(-6)
  },
  {
    id: 306,
    job_title: 'Data Analyst Trainee',
    recruiter: 104,
    company_name: 'OrbitNest Technologies (Demo)',
    recruiter_detail: {
      id: 104,
      company_name: 'OrbitNest Technologies (Demo)',
      company_website: 'https://orbitnest-tech.example.test',
      industry: 'Cloud Infrastructure'
    },
    description: 'Transform complex business datasets into actionable operational dashboards using SQL, Python, Power BI, and automated ETL data transformations.',
    location: 'Bengaluru (Hybrid)',
    work_mode: 'Hybrid',
    work_mode_detail: { name: 'Hybrid' },
    hiring_type_detail: { name: 'Campus Placement' },
    employment_type_detail: { name: 'Full Time' },
    package_lpa: '4.80',
    min_cgpa: '6.5',
    eligible_branches: 'MCA, B.Tech, M.Sc Data Science',
    application_deadline: getRelativeDate(22),
    status: 'Approved',
    is_active: true,
    total_applications: 2,
    posted_at: getRelativeDate(-7)
  }
];

// 4. Fictional Job Applications (9)
export const DEMO_APPLICATIONS = [
  {
    id: 401,
    student: 201, // Maya Joseph
    job: 301,     // Junior Full-Stack Developer (Northstar)
    company_name: 'Northstar Digital Works (Demo)',
    job_title: 'Junior Full-Stack Developer',
    student_name: 'Maya Joseph (Demo)',
    student_email: 'maya.joseph@example.test',
    student_phone: '+91 98765 43210',
    degree: 'Master of Computer Applications (MCA)',
    cgpa: '8.72',
    application_status: 'Selected',
    applied_at: getRelativeDate(-12),
    offer_letter_sent: true,
    offer_letter_url: '#demo-offer-letter',
    job_detail: {
      id: 301,
      job_title: 'Junior Full-Stack Developer',
      package_lpa: '6.50',
      location: 'Kochi / Bengaluru (Hybrid)',
      recruiter_detail: {
        id: 101,
        company_name: 'Northstar Digital Works (Demo)'
      }
    },
    student_detail: {
      first_name: 'Maya',
      last_name: 'Joseph (Demo)',
      email: 'maya.joseph@example.test',
      phone_number: '+91 98765 43210',
      university_reg_no: 'RIT25MCA-1042',
      current_education: {
        degree_name: 'Master of Computer Applications (MCA)',
        specialization: 'Computer Applications',
        cgpa: '8.72'
      },
      skills: ['React.js', 'Node.js', 'Python', 'PostgreSQL'],
      resume_url: '#demo-resume-preview'
    }
  },
  {
    id: 402,
    student: 201, // Maya Joseph
    job: 304,     // Frontend Developer (BluePeak)
    company_name: 'BluePeak Software Studio (Demo)',
    job_title: 'Frontend Developer',
    student_name: 'Maya Joseph (Demo)',
    student_email: 'maya.joseph@example.test',
    student_phone: '+91 98765 43210',
    degree: 'Master of Computer Applications (MCA)',
    cgpa: '8.72',
    application_status: 'Interview Scheduled',
    applied_at: getRelativeDate(-7),
    job_detail: {
      id: 304,
      job_title: 'Frontend Developer',
      package_lpa: '5.20',
      location: 'Remote',
      recruiter_detail: {
        id: 102,
        company_name: 'BluePeak Software Studio (Demo)'
      }
    },
    student_detail: {
      first_name: 'Maya',
      last_name: 'Joseph (Demo)',
      email: 'maya.joseph@example.test',
      phone_number: '+91 98765 43210',
      university_reg_no: 'RIT25MCA-1042',
      current_education: {
        degree_name: 'Master of Computer Applications (MCA)',
        specialization: 'Computer Applications',
        cgpa: '8.72'
      },
      skills: ['React.js', 'TypeScript', 'Tailwind CSS'],
      resume_url: '#demo-resume-preview'
    }
  },
  {
    id: 403,
    student: 201, // Maya Joseph
    job: 306,     // Data Analyst Trainee (OrbitNest)
    company_name: 'OrbitNest Technologies (Demo)',
    job_title: 'Data Analyst Trainee',
    student_name: 'Maya Joseph (Demo)',
    student_email: 'maya.joseph@example.test',
    student_phone: '+91 98765 43210',
    degree: 'Master of Computer Applications (MCA)',
    cgpa: '8.72',
    application_status: 'Applied',
    applied_at: getRelativeDate(-3),
    job_detail: {
      id: 306,
      job_title: 'Data Analyst Trainee',
      package_lpa: '4.80',
      location: 'Bengaluru (Hybrid)',
      recruiter_detail: {
        id: 104,
        company_name: 'OrbitNest Technologies (Demo)'
      }
    },
    student_detail: {
      first_name: 'Maya',
      last_name: 'Joseph (Demo)',
      email: 'maya.joseph@example.test',
      phone_number: '+91 98765 43210',
      university_reg_no: 'RIT25MCA-1042',
      current_education: {
        degree_name: 'Master of Computer Applications (MCA)',
        specialization: 'Computer Applications',
        cgpa: '8.72'
      },
      skills: ['Python', 'SQL', 'Power BI'],
      resume_url: '#demo-resume-preview'
    }
  },
  {
    id: 404,
    student: 202, // Arjun Nair
    job: 301,     // Junior Full-Stack Developer (Northstar)
    company_name: 'Northstar Digital Works (Demo)',
    job_title: 'Junior Full-Stack Developer',
    student_name: 'Arjun Nair (Demo)',
    student_email: 'arjun.nair@example.test',
    student_phone: '+91 98765 43211',
    degree: 'Master of Computer Applications (MCA)',
    cgpa: '8.45',
    application_status: 'Interview Scheduled',
    applied_at: getRelativeDate(-10),
    job_detail: {
      id: 301,
      job_title: 'Junior Full-Stack Developer',
      package_lpa: '6.50',
      location: 'Kochi / Bengaluru (Hybrid)',
      recruiter_detail: {
        id: 101,
        company_name: 'Northstar Digital Works (Demo)'
      }
    },
    student_detail: {
      first_name: 'Arjun',
      last_name: 'Nair (Demo)',
      email: 'arjun.nair@example.test',
      phone_number: '+91 98765 43211',
      university_reg_no: 'RIT25MCA-1043',
      current_education: {
        degree_name: 'Master of Computer Applications (MCA)',
        specialization: 'Software Architecture',
        cgpa: '8.45'
      },
      skills: ['Python', 'Django', 'Docker'],
      resume_url: '#demo-resume-preview'
    }
  },
  {
    id: 405,
    student: 202, // Arjun Nair
    job: 302,     // Backend Developer Intern (Northstar)
    company_name: 'Northstar Digital Works (Demo)',
    job_title: 'Backend Developer Intern',
    student_name: 'Arjun Nair (Demo)',
    student_email: 'arjun.nair@example.test',
    student_phone: '+91 98765 43211',
    degree: 'Master of Computer Applications (MCA)',
    cgpa: '8.45',
    application_status: 'Shortlisted',
    applied_at: getRelativeDate(-8),
    job_detail: {
      id: 302,
      job_title: 'Backend Developer Intern',
      package_lpa: '4.20',
      location: 'Kochi (Hybrid)',
      recruiter_detail: {
        id: 101,
        company_name: 'Northstar Digital Works (Demo)'
      }
    },
    student_detail: {
      first_name: 'Arjun',
      last_name: 'Nair (Demo)',
      email: 'arjun.nair@example.test',
      phone_number: '+91 98765 43211',
      university_reg_no: 'RIT25MCA-1043',
      current_education: {
        degree_name: 'Master of Computer Applications (MCA)',
        specialization: 'Software Architecture',
        cgpa: '8.45'
      },
      skills: ['Python', 'Django', 'FastAPI'],
      resume_url: '#demo-resume-preview'
    }
  },
  {
    id: 406,
    student: 203, // Neha Mathew
    job: 302,     // Backend Developer Intern (Northstar)
    company_name: 'Northstar Digital Works (Demo)',
    job_title: 'Backend Developer Intern',
    student_name: 'Neha Mathew (Demo)',
    student_email: 'neha.mathew@example.test',
    student_phone: '+91 98765 43212',
    degree: 'Master of Computer Applications (MCA)',
    cgpa: '8.60',
    application_status: 'Interview Scheduled',
    applied_at: getRelativeDate(-9),
    job_detail: {
      id: 302,
      job_title: 'Backend Developer Intern',
      package_lpa: '4.20',
      location: 'Kochi (Hybrid)',
      recruiter_detail: {
        id: 101,
        company_name: 'Northstar Digital Works (Demo)'
      }
    },
    student_detail: {
      first_name: 'Neha',
      last_name: 'Mathew (Demo)',
      email: 'neha.mathew@example.test',
      phone_number: '+91 98765 43212',
      university_reg_no: 'RIT25MCA-1044',
      current_education: {
        degree_name: 'Master of Computer Applications (MCA)',
        specialization: 'Cloud Microservices',
        cgpa: '8.60'
      },
      skills: ['Python', 'Django', 'REST APIs'],
      resume_url: '#demo-resume-preview'
    }
  },
  {
    id: 407,
    student: 204, // Rohan Das
    job: 303,     // Graduate Software Engineer (BluePeak)
    company_name: 'BluePeak Software Studio (Demo)',
    job_title: 'Graduate Software Engineer',
    student_name: 'Rohan Das (Demo)',
    student_email: 'rohan.das@example.test',
    student_phone: '+91 98765 43213',
    degree: 'Master of Computer Applications (MCA)',
    cgpa: '8.90',
    application_status: 'Selected',
    applied_at: getRelativeDate(-11),
    offer_letter_sent: true,
    offer_letter_url: '#demo-offer-letter',
    job_detail: {
      id: 303,
      job_title: 'Graduate Software Engineer',
      package_lpa: '5.80',
      location: 'Thiruvananthapuram (On-site)',
      recruiter_detail: {
        id: 102,
        company_name: 'BluePeak Software Studio (Demo)'
      }
    },
    student_detail: {
      first_name: 'Rohan',
      last_name: 'Das (Demo)',
      email: 'rohan.das@example.test',
      phone_number: '+91 98765 43213',
      university_reg_no: 'RIT25MCA-1045',
      current_education: {
        degree_name: 'Master of Computer Applications (MCA)',
        specialization: 'Enterprise Software Systems',
        cgpa: '8.90'
      },
      skills: ['Java', 'Spring Boot', 'MySQL'],
      resume_url: '#demo-resume-preview'
    }
  },
  {
    id: 408,
    student: 205, // Diya Thomas
    job: 305,     // QA Automation Intern (CedarWave)
    company_name: 'CedarWave Analytics (Demo)',
    job_title: 'QA Automation Intern',
    student_name: 'Diya Thomas (Demo)',
    student_email: 'diya.thomas@example.test',
    student_phone: '+91 98765 43214',
    degree: 'Master of Computer Applications (MCA)',
    cgpa: '8.30',
    application_status: 'Under Review',
    applied_at: getRelativeDate(-5),
    job_detail: {
      id: 305,
      job_title: 'QA Automation Intern',
      package_lpa: '3.80',
      location: 'Kochi (Hybrid)',
      recruiter_detail: {
        id: 103,
        company_name: 'CedarWave Analytics (Demo)'
      }
    },
    student_detail: {
      first_name: 'Diya',
      last_name: 'Thomas (Demo)',
      email: 'diya.thomas@example.test',
      phone_number: '+91 98765 43214',
      university_reg_no: 'RIT25MCA-1046',
      current_education: {
        degree_name: 'Master of Computer Applications (MCA)',
        specialization: 'Quality Engineering',
        cgpa: '8.30'
      },
      skills: ['Python', 'Selenium', 'API Testing'],
      resume_url: '#demo-resume-preview'
    }
  },
  {
    id: 409,
    student: 206, // Liam George
    job: 306,     // Data Analyst Trainee (OrbitNest)
    company_name: 'OrbitNest Technologies (Demo)',
    job_title: 'Data Analyst Trainee',
    student_name: 'Liam George (Demo)',
    student_email: 'liam.george@example.test',
    student_phone: '+91 98765 43215',
    degree: 'Master of Computer Applications (MCA)',
    cgpa: '7.95',
    application_status: 'Rejected',
    applied_at: getRelativeDate(-6),
    job_detail: {
      id: 306,
      job_title: 'Data Analyst Trainee',
      package_lpa: '4.80',
      location: 'Bengaluru (Hybrid)',
      recruiter_detail: {
        id: 104,
        company_name: 'OrbitNest Technologies (Demo)'
      }
    },
    student_detail: {
      first_name: 'Liam',
      last_name: 'George (Demo)',
      email: 'liam.george@example.test',
      phone_number: '+91 98765 43215',
      university_reg_no: 'RIT25MCA-1047',
      current_education: {
        degree_name: 'Master of Computer Applications (MCA)',
        specialization: 'Data Science',
        cgpa: '7.95'
      },
      skills: ['SQL', 'Excel', 'Tableau'],
      resume_url: '#demo-resume-preview'
    }
  }
];

// 5. Fictional Scheduled Interviews (3)
export const DEMO_INTERVIEWS = [
  {
    id: 501,
    application: 402, // Maya Joseph -> BluePeak Frontend Developer
    candidate_name: 'Maya Joseph (Demo)',
    candidate_email: 'maya.joseph@example.test',
    job_title: 'Frontend Developer',
    company_name: 'BluePeak Software Studio (Demo)',
    interview_date: getRelativeDate(2),
    interview_time: '10:30:00',
    interview_type: 'Technical Interview',
    mode: 'Online',
    meeting_link: 'https://meet.google.com/demo-bp-maya',
    interviewer_name: 'Priya Sharma (Tech Lead)',
    status: 'Scheduled',
    notes: 'Focus on React component state lifecycle, custom hooks, and CSS flex/grid layout implementation.',
    application_detail: {
      id: 402,
      job_detail: {
        job_title: 'Frontend Developer',
        package_lpa: '5.20',
        recruiter_detail: {
          company_name: 'BluePeak Software Studio (Demo)'
        }
      }
    }
  },
  {
    id: 502,
    application: 404, // Arjun Nair -> Northstar Junior Full-Stack
    candidate_name: 'Arjun Nair (Demo)',
    candidate_email: 'arjun.nair@example.test',
    job_title: 'Junior Full-Stack Developer',
    company_name: 'Northstar Digital Works (Demo)',
    interview_date: getRelativeDate(3),
    interview_time: '14:00:00',
    interview_type: 'Technical Round 1',
    mode: 'Online',
    meeting_link: 'https://meet.google.com/demo-ns-arjun',
    interviewer_name: 'Karthik Menon (Engineering Lead)',
    status: 'Scheduled',
    notes: 'Evaluation of Python data structures, Django ORM query design, and SQL join concepts.',
    application_detail: {
      id: 404,
      job_detail: {
        job_title: 'Junior Full-Stack Developer',
        package_lpa: '6.50',
        recruiter_detail: {
          company_name: 'Northstar Digital Works (Demo)'
        }
      }
    }
  },
  {
    id: 503,
    application: 406, // Neha Mathew -> Northstar Backend Intern
    candidate_name: 'Neha Mathew (Demo)',
    candidate_email: 'neha.mathew@example.test',
    job_title: 'Backend Developer Intern',
    company_name: 'Northstar Digital Works (Demo)',
    interview_date: getRelativeDate(4),
    interview_time: '11:00:00',
    interview_type: 'Technical & HR Round',
    mode: 'In-Person',
    meeting_link: 'Campus Placement Suite (Block B, Room 204)',
    interviewer_name: 'Anita Rao (HR Lead)',
    status: 'Scheduled',
    notes: 'Discussion of problem-solving approach, API design concepts, and academic project architecture.',
    application_detail: {
      id: 406,
      job_detail: {
        job_title: 'Backend Developer Intern',
        package_lpa: '4.20',
        recruiter_detail: {
          company_name: 'Northstar Digital Works (Demo)'
        }
      }
    }
  }
];

// 6. Fictional Placement Drives (2)
export const DEMO_DRIVES = [
  {
    id: 601,
    drive_title: 'Annual IT & Cloud Services Pool Drive 2026 (Demo)',
    drive_date: getRelativeDate(7),
    drive_time: '09:30:00',
    venue: 'Main Auditorium & CS Computing Lab 3',
    description: 'Premier campus recruitment drive featuring Northstar Digital Works (Demo) and BluePeak Software Studio (Demo). Includes online technical aptitude screening, coding rounds, and panel interviews for final-year candidates.',
    status: 'Upcoming',
    participating_companies: [
      { id: 101, company_name: 'Northstar Digital Works (Demo)' },
      { id: 102, company_name: 'BluePeak Software Studio (Demo)' }
    ],
    eligible_branches: 'MCA, B.Tech CSE/IT',
    min_cgpa: '6.5',
    registered_students_count: 6
  },
  {
    id: 602,
    drive_title: 'FinTech & Analytics Placement Consortium 2026 (Demo)',
    drive_date: getRelativeDate(14),
    drive_time: '10:00:00',
    venue: 'Innovation Tower, Seminar Hall A',
    description: 'Specialized placement drive focusing on data analytics, automated QA, and high-performance financial systems by CedarWave Analytics (Demo) and OrbitNest Technologies (Demo).',
    status: 'Upcoming',
    participating_companies: [
      { id: 103, company_name: 'CedarWave Analytics (Demo)' },
      { id: 104, company_name: 'OrbitNest Technologies (Demo)' }
    ],
    eligible_branches: 'MCA, B.Tech, M.Sc Data Science',
    min_cgpa: '6.0',
    registered_students_count: 5
  }
];

// 7. Role-Specific Initial State Bundles

export const getStudentDemoData = () => {
  const mayaProfile = DEMO_STUDENTS[0];
  const mayaApplications = DEMO_APPLICATIONS.filter(app => app.student === 201);
  const mayaInterviews = DEMO_INTERVIEWS.filter(int => int.candidate_email === 'maya.joseph@example.test');

  const stats = {
    total_applications: mayaApplications.length,
    active_applications: mayaApplications.filter(a => ['Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled'].includes(a.application_status)).length,
    interviews_scheduled: mayaInterviews.length,
    offers_received: mayaApplications.filter(a => a.application_status === 'Selected').length,
    profile_completion: 95
  };

  const notifications = [
    {
      id: 701,
      title: 'Interview Scheduled — BluePeak Software Studio (Demo)',
      message: `Your technical interview for Frontend Developer is confirmed for ${getRelativeDate(2)} at 10:30 AM via Google Meet.`,
      notification_type: 'Interview',
      created_at: getRelativeDate(-1, '09:15'),
      is_read: false
    },
    {
      id: 702,
      title: 'Offer Letter Available — Northstar Digital Works (Demo)',
      message: 'Congratulations! Your selection for Junior Full-Stack Developer is confirmed. You can preview the demo offer letter.',
      notification_type: 'Offer',
      created_at: getRelativeDate(-2, '14:30'),
      is_read: true
    },
    {
      id: 703,
      title: 'New Placement Drive Announced',
      message: `Annual IT & Cloud Services Pool Drive 2026 (Demo) is scheduled for ${getRelativeDate(7)}. Check eligibility requirements.`,
      notification_type: 'Drive',
      created_at: getRelativeDate(-4, '11:00'),
      is_read: true
    }
  ];

  return {
    profile: {
      ...mayaProfile,
      institution_detail: {
        institution_name: 'Riverstone Institute of Technology (Demo)',
        institution_code: 'RIT-DEMO'
      }
    },
    dashboardStats: stats,
    jobs: [...DEMO_JOBS],
    applications: [...mayaApplications],
    drives: [...DEMO_DRIVES],
    interviews: [...mayaInterviews],
    notifications,
    unreadCount: 1
  };
};

export const getRecruiterDemoData = () => {
  const northstarOrg = DEMO_ORGANIZATIONS[0];
  const northstarJobs = DEMO_JOBS.filter(j => j.recruiter === 101);
  const northstarApplications = DEMO_APPLICATIONS.filter(a => [301, 302].includes(a.job));
  const northstarInterviews = DEMO_INTERVIEWS.filter(int => ['Arjun Nair (Demo)', 'Neha Mathew (Demo)'].includes(int.candidate_name));

  const stats = {
    active_jobs: northstarJobs.length,
    total_applications: northstarApplications.length,
    shortlisted_candidates: northstarApplications.filter(a => a.application_status === 'Shortlisted').length,
    interviews_scheduled: northstarInterviews.length,
    selected_candidates: northstarApplications.filter(a => a.application_status === 'Selected').length
  };

  const notifications = [
    {
      id: 801,
      title: 'New Application Received',
      message: 'Maya Joseph (Demo) submitted an application for Junior Full-Stack Developer.',
      notification_type: 'Application',
      created_at: getRelativeDate(-1, '10:00'),
      is_read: false
    },
    {
      id: 802,
      title: 'Interview Scheduled',
      message: `Technical interview with Arjun Nair (Demo) is set for ${getRelativeDate(3)} at 02:00 PM.`,
      notification_type: 'Interview',
      created_at: getRelativeDate(-2, '16:45'),
      is_read: true
    }
  ];

  return {
    profile: {
      first_name: 'Anita',
      last_name: 'Rao (Demo)',
      email: 'anita.rao@example.test',
      designation: 'Head of University Talent Acquisition',
      company_name: northstarOrg.company_name,
      company_website: northstarOrg.company_website,
      industry: northstarOrg.industry,
      company_description: northstarOrg.company_description,
      approval_status: 'Approved',
      is_verified: true
    },
    recruiterStats: stats,
    jobs: [...northstarJobs],
    applications: [...northstarApplications],
    interviews: [...northstarInterviews],
    drives: [...DEMO_DRIVES],
    notifications,
    unreadCount: 1
  };
};

export const getOfficerDemoData = () => {
  const stats = {
    total_students: DEMO_STUDENTS.length,
    total_recruiters: DEMO_ORGANIZATIONS.length,
    total_jobs: DEMO_JOBS.length,
    total_applications: DEMO_APPLICATIONS.length,
    total_interviews: DEMO_INTERVIEWS.length,
    total_placed: DEMO_APPLICATIONS.filter(a => a.application_status === 'Selected').length,
    placement_percentage: Number(((DEMO_APPLICATIONS.filter(a => a.application_status === 'Selected').length / DEMO_STUDENTS.length) * 100).toFixed(1)),
    upcoming_drives: DEMO_DRIVES.length,
    avg_package_lpa: '5.18',
    highest_package_lpa: '6.50'
  };

  const activities = [
    {
      id: 901,
      activity_type: 'Drive Scheduled',
      description: `Annual IT & Cloud Services Pool Drive 2026 (Demo) scheduled for ${getRelativeDate(7)}.`,
      timestamp: getRelativeDate(-1, '09:00'),
      icon_type: 'calendar'
    },
    {
      id: 902,
      activity_type: 'Selection Recorded',
      description: 'Maya Joseph (Demo) selected at Northstar Digital Works (Demo) for ₹6.50 LPA.',
      timestamp: getRelativeDate(-2, '15:20'),
      icon_type: 'badge'
    },
    {
      id: 903,
      activity_type: 'Interview Scheduled',
      description: 'Technical round scheduled for Arjun Nair (Demo) with Northstar Digital Works (Demo).',
      timestamp: getRelativeDate(-3, '11:10'),
      icon_type: 'clock'
    },
    {
      id: 904,
      activity_type: 'Job Approved',
      description: 'Graduate Software Engineer posted by BluePeak Software Studio (Demo) was approved.',
      timestamp: getRelativeDate(-5, '16:00'),
      icon_type: 'check'
    }
  ];

  const notifications = [
    {
      id: 951,
      title: 'Placement Drive Readiness',
      message: `Reminder: Annual IT & Cloud Services Pool Drive 2026 (Demo) commences in 7 days on ${getRelativeDate(7)}.`,
      created_at: getRelativeDate(0, '08:30'),
      is_read: false
    },
    {
      id: 952,
      title: 'Partner Recruiter Confirmed',
      message: 'Northstar Digital Works (Demo) and BluePeak Software Studio (Demo) confirmed campus drive slots.',
      created_at: getRelativeDate(-1, '14:00'),
      is_read: true
    }
  ];

  return {
    profile: {
      first_name: 'Dr. K.',
      last_name: 'Radhakrishnan (Demo)',
      email: 'placement.director@example.test',
      designation: 'Director — Training & Placement Cell',
      phone_number: '+91 94470 12345',
      is_verified: true
    },
    institution: {
      institution_name: 'Riverstone Institute of Technology (Demo)',
      institution_code: 'RIT-DEMO',
      university: 'State Technological University (Demo)',
      address: 'Innovation Hills, Tech Zone, Kerala',
      official_email: 'placement@riverstone.example.test',
      official_phone: '+91 484 2900100',
      is_verified: true
    },
    officerStats: stats,
    students: [...DEMO_STUDENTS],
    officerRecruiters: [...DEMO_ORGANIZATIONS],
    officerJobs: [...DEMO_JOBS],
    applications: [...DEMO_APPLICATIONS],
    interviews: [...DEMO_INTERVIEWS],
    drives: [...DEMO_DRIVES],
    activities,
    notifications,
    unreadCount: 1
  };
};
