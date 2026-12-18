from datetime import date, timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from jobs.models import Job
from master_data.models import EmploymentType, HiringType, WorkMode
from recruiters.models import RecruiterProfile
from students.resume_scorer import GeminiConfigurationError

User = get_user_model()


class JobDescriptionAssistantTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

        self.ht_direct = HiringType.objects.create(name='Direct')
        self.emp_ft = EmploymentType.objects.create(name='Full Time')
        self.wm_hybrid = WorkMode.objects.create(name='Hybrid')

        self.recruiter_user = User.objects.create_user(
            email='jdrec@company.com',
            password='Password123!',
            role=User.Role.RECRUITER,
        )
        self.recruiter = RecruiterProfile.objects.create(
            user=self.recruiter_user,
            company_name='NovaSystems Pvt Ltd',
            recruiter_name='Meenakshi Iyer',
            designation='Talent Lead',
            official_email='jdrec@company.com',
            mobile_number='9876543210',
            approval_status=RecruiterProfile.ApprovalStatus.APPROVED,
            is_verified=True,
        )

        self.student_user = User.objects.create_user(
            email='jdstud@mca.ajce.in',
            password='Password123!',
            role=User.Role.STUDENT,
        )

    def tearDown(self):
        cache.clear()

    def test_auth_and_recruiter_permission_enforced(self):
        url = '/api/v1/jobs/ai-draft/'
        self.assertEqual(self.client.post(url, {'job_title': 'Python Engineer'}, format='json').status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.student_user)
        self.assertEqual(self.client.post(url, {'job_title': 'Python Engineer'}, format='json').status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.recruiter_user)
        self.assertEqual(self.client.post(url, {'job_title': 'A'}, format='json').status_code, status.HTTP_400_BAD_REQUEST)

    def test_gemini_structured_jd_draft_normalizes_and_separates_skills(self):
        self.client.force_authenticate(user=self.recruiter_user)
        mock_payload = {
            'job_description': 'Build reliable REST APIs and frontend dashboards for enterprise SaaS teams.',
            'requirements_summary': 'Strong CS basics, Python, Django, PostgreSQL, and collaborative debugging skills.',
            'required_skills': ['python', 'drf', 'postgres', 'js'],
            'preferred_skills': ['PostgreSQL', 'Docker', 'AWS'],
        }

        with patch('jobs.jd_assistant._call_gemini_structured', return_value=(mock_payload, 'gemini-test')):
            res = self.client.post(
                '/api/v1/jobs/ai-draft/',
                {
                    'job_title': 'Backend Software Engineer',
                    'brief_notes': 'Python DRF Postgres',
                    'location': 'Kochi',
                    'package_lpa': 7.5,
                },
                format='json',
            )

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['source'], 'gemini')
        self.assertEqual(res.data['model_name'], 'gemini-test')
        self.assertIn('Python', res.data['required_skills'])
        self.assertIn('Django REST Framework', res.data['required_skills'])
        self.assertIn('PostgreSQL', res.data['required_skills'])
        # PostgreSQL deduplicated out of preferred_skills since already required
        self.assertNotIn('PostgreSQL', res.data['preferred_skills'])
        self.assertIn('Docker', res.data['preferred_skills'])

    def test_deterministic_fallback_when_gemini_unavailable_and_job_creation_persists_skills(self):
        self.client.force_authenticate(user=self.recruiter_user)
        with patch('jobs.jd_assistant._call_gemini_structured', side_effect=GeminiConfigurationError('Offline')):
            draft_res = self.client.post(
                '/api/v1/jobs/ai-draft/',
                {
                    'job_title': 'Full-Stack Developer',
                    'brief_notes': 'React, Python, Django, PostgreSQL',
                    'location': 'Bangalore',
                },
                format='json',
            )

        self.assertEqual(draft_res.status_code, status.HTTP_200_OK)
        self.assertEqual(draft_res.data['source'], 'fallback')
        self.assertTrue(len(draft_res.data['required_skills']) >= 2)
        self.assertIn('NovaSystems Pvt Ltd', draft_res.data['job_description'])

        # Creating a job using extracted skills saves cleanly
        create_res = self.client.post(
            '/api/v1/jobs/',
            {
                'job_title': 'Full-Stack Developer',
                'job_description': draft_res.data['job_description'],
                'location': 'Bangalore',
                'package_lpa': 8.0,
                'application_deadline': (date.today() + timedelta(days=20)).isoformat(),
                'required_skills': draft_res.data['required_skills'],
                'preferred_skills': draft_res.data['preferred_skills'],
                'status': 'Open',
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        created_job = Job.objects.get(pk=create_res.data['id'])
        self.assertEqual(created_job.required_skills, draft_res.data['required_skills'])
        self.assertEqual(created_job.preferred_skills, draft_res.data['preferred_skills'])
