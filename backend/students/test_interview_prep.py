import datetime
import json
from datetime import date, timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from institutions.models import Institution
from jobs.models import Job, PublicReferenceJob
from master_data.models import Branch, EmploymentType, HiringType, Program, WorkMode
from recruiters.models import RecruiterProfile
from students.models import (
    FallbackInterviewQuestion,
    InterviewPrepSession,
    StudentContact,
    StudentCurrentEducation,
    StudentExperience,
    StudentProfile,
    StudentResumeProfile,
)
from students.resume_scorer import GeminiConfigurationError, GeminiRateLimitError, GeminiTimeoutError

User = get_user_model()


class InterviewPrepGeneratorTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

        self.institution = Institution.objects.create(
            institution_name='AJCE',
            address='Koovappally',
            district='Kottayam',
            state='Kerala',
            pincode='686518',
            placement_email='placement@ajce.in',
            placement_phone='9876543210',
        )
        self.program = Program.objects.create(name='MCA')
        self.branch = Branch.objects.create(name='Computer Applications', program=self.program)
        self.emp_type = EmploymentType.objects.create(name='Full Time')
        self.hiring_type = HiringType.objects.create(name='Campus Placement')
        self.work_mode = WorkMode.objects.create(name='Hybrid')

        self.student_user = User.objects.create_user(
            email='prepstudent@mca.ajce.in',
            password='Password123!',
            role=User.Role.STUDENT,
        )
        self.profile = StudentProfile.objects.create(
            user=self.student_user,
            institution=self.institution,
            register_number='AJC25MCA050',
            first_name='Aarav',
            last_name='Nair',
            gender='Male',
            date_of_birth=datetime.date(2003, 4, 15),
            blood_group='O+',
        )
        StudentContact.objects.create(
            student=self.profile,
            primary_email='secret.student.email@mca.ajce.in',
            personal_email='secret.personal@example.com',
            mobile_number='+91 9998887776',
            country='India',
            state='Kerala',
            district='Kottayam',
            city='Kanjirappally',
            pincode='686518',
            permanent_address='Secret Street Address 123',
        )
        StudentCurrentEducation.objects.create(
            student=self.profile,
            program=self.program,
            branch=self.branch,
            field_of_study='Computer Applications',
            start_date=datetime.date(2025, 8, 1),
            end_date=datetime.date(2027, 6, 30),
            batch='2025-2027',
            semester='4',
            cgpa='8.75',
            active_backlogs=0,
        )
        StudentResumeProfile.objects.create(
            student=self.profile,
            technical_skills=[
                {'category': 'Backend', 'items': ['Python', 'Django REST Framework', 'PostgreSQL']},
                {'category': 'Frontend', 'items': ['React', 'JavaScript']},
            ],
            projects=[
                {
                    'title': 'PLACENTRA Placement Hub',
                    'tech_stack': 'Django, React, PostgreSQL',
                    'bullets': ['Implemented role-based REST APIs with JWT authentication.'],
                }
            ],
        )

        self.other_student_user = User.objects.create_user(
            email='otherprep@mca.ajce.in',
            password='Password123!',
            role=User.Role.STUDENT,
        )
        self.other_profile = StudentProfile.objects.create(
            user=self.other_student_user,
            institution=self.institution,
            register_number='AJC25MCA051',
            first_name='Neha',
            last_name='K',
            gender='Female',
            date_of_birth=datetime.date(2003, 9, 10),
            blood_group='A+',
        )

        self.recruiter_user = User.objects.create_user(
            email='recprep@company.test',
            password='Password123!',
            role=User.Role.RECRUITER,
        )
        self.recruiter = RecruiterProfile.objects.create(
            user=self.recruiter_user,
            company_name='CloudScale Systems',
            recruiter_name='Arjun HR',
            designation='HR Lead',
            official_email='recprep@company.test',
            mobile_number='9876500001',
            approval_status=RecruiterProfile.ApprovalStatus.APPROVED,
            is_verified=True,
        )
        self.job = Job.objects.create(
            recruiter=self.recruiter,
            job_title='Python Backend Engineer',
            job_description='Build scalable REST APIs with Django and PostgreSQL. Docker preferred.',
            employment_type=self.emp_type,
            hiring_type=self.hiring_type,
            minimum_cgpa=7.0,
            maximum_active_backlogs=0,
            expected_hiring_month='July 2026',
            application_deadline=date.today() + timedelta(days=30),
            expected_students=4,
            package_lpa=9.0,
            work_mode=self.work_mode,
            location='Bengaluru',
            required_skills=['Python', 'Django REST Framework', 'PostgreSQL'],
            preferred_skills=['Docker'],
            status=Job.Status.OPEN,
        )

    def tearDown(self):
        cache.clear()

    def test_authentication_and_role_permissions(self):
        unauth = self.client.post(
            '/api/v1/students/interview-prep/generate/',
            {'job_role': 'Software Engineer', 'categories': ['Technical'], 'difficulty': 'Medium', 'question_count': 5},
            format='json',
        )
        self.assertEqual(unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.recruiter_user)
        rec_res = self.client.post(
            '/api/v1/students/interview-prep/generate/',
            {'job_role': 'Software Engineer', 'categories': ['Technical'], 'difficulty': 'Medium', 'question_count': 5},
            format='json',
        )
        self.assertEqual(rec_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_validation_rejects_bad_count_difficulty_categories_or_missing_role(self):
        self.client.force_authenticate(user=self.student_user)

        bad_count = self.client.post(
            '/api/v1/students/interview-prep/generate/',
            {'job_role': 'Backend Developer', 'categories': ['Technical'], 'difficulty': 'Medium', 'question_count': 25},
            format='json',
        )
        self.assertEqual(bad_count.status_code, status.HTTP_400_BAD_REQUEST)

        bad_cat = self.client.post(
            '/api/v1/students/interview-prep/generate/',
            {'job_role': 'Backend Developer', 'categories': ['RandomCat'], 'difficulty': 'Easy', 'question_count': 5},
            format='json',
        )
        self.assertEqual(bad_cat.status_code, status.HTTP_400_BAD_REQUEST)

        bad_diff = self.client.post(
            '/api/v1/students/interview-prep/generate/',
            {'job_role': 'Backend Developer', 'categories': ['HR'], 'difficulty': 'Impossible', 'question_count': 5},
            format='json',
        )
        self.assertEqual(bad_diff.status_code, status.HTTP_400_BAD_REQUEST)

        missing_role = self.client.post(
            '/api/v1/students/interview-prep/generate/',
            {'job_role': '', 'categories': ['HR'], 'difficulty': 'Easy', 'question_count': 5},
            format='json',
        )
        self.assertEqual(missing_role.status_code, status.HTTP_400_BAD_REQUEST)

        missing_job = self.client.post(
            '/api/v1/students/interview-prep/generate/',
            {'job_id': 999999, 'categories': ['Technical'], 'difficulty': 'Easy', 'question_count': 5},
            format='json',
        )
        self.assertEqual(missing_job.status_code, status.HTTP_404_NOT_FOUND)

    def test_gemini_generation_personalises_dedupes_filters_categories_and_hides_pii(self):
        mock_ai_payload = {
            'questions': [
                {
                    'question_text': 'How did you structure JWT role permissions in PLACENTRA Placement Hub?',
                    'category': 'Project-Based',
                    'difficulty': 'Medium',
                    'related_skill': 'Django REST Framework',
                    'context': 'Explores architecture from your PLACENTRA project.',
                },
                {
                    'question_text': 'How did you structure JWT role permissions in PLACENTRA Placement Hub?',
                    'category': 'Project-Based',
                    'difficulty': 'Medium',
                    'related_skill': 'Django REST Framework',
                    'context': 'Duplicate entry that must be filtered.',
                },
                {
                    'question_text': 'Explain indexing trade-offs in PostgreSQL for placement queries.',
                    'category': 'Technical',
                    'difficulty': 'Medium',
                    'related_skill': 'PostgreSQL',
                    'context': 'Required database skill for Python Backend Engineer.',
                },
                {
                    'question_text': 'This HR question should be stripped when HR was not requested.',
                    'category': 'HR',
                    'difficulty': 'Medium',
                    'related_skill': 'Communication',
                    'context': 'Unrequested category.',
                },
            ]
        }

        self.client.force_authenticate(user=self.student_user)
        with patch('students.interview_generator._call_gemini_structured', return_value=(mock_ai_payload, 'gemini-2.5-flash')) as mock_call:
            res = self.client.post(
                '/api/v1/students/interview-prep/generate/',
                {
                    'job_id': self.job.id,
                    'categories': ['Technical', 'Project-Based'],
                    'difficulty': 'Medium',
                    'question_count': 5,
                },
                format='json',
            )

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        data = res.data
        self.assertEqual(data['generation_source'], 'gemini')
        self.assertEqual(data['model_name'], 'gemini-2.5-flash')
        self.assertEqual(data['selected_job_reference']['id'], self.job.id)
        self.assertEqual(data['question_count'], 2)  # duplicate + unrequested HR stripped cleanly
        returned_cats = {q['category'] for q in data['questions']}
        self.assertEqual(returned_cats, {'Technical', 'Project-Based'})
        self.assertTrue(all(q['difficulty'] == 'Medium' for q in data['questions']))

        # Ensure zero PII was sent to Gemini prompt
        sent_prompt = mock_call.call_args[0][1]
        self.assertNotIn('secret.student.email@mca.ajce.in', sent_prompt)
        self.assertNotIn('9998887776', sent_prompt)
        self.assertNotIn('Secret Street Address 123', sent_prompt)
        self.assertIn('PLACENTRA Placement Hub', sent_prompt)

    def test_manual_role_generation_and_public_reference_job(self):
        pub_job = PublicReferenceJob.objects.create(
            company_name='Zoho',
            company_website='https://www.zoho.com',
            industry='SaaS',
            job_title='Software Developer',
            job_description='Build backend web services in Java or Python.',
            location='Chennai',
            work_mode='On-Site',
            eligibility_criteria='Strong DSA and OOP fundamentals.',
            package_details='7 LPA',
            application_url='https://careers.zohocorp.com',
            source_url='https://www.zoho.com/careers',
            verified_at=date.today(),
        )

        self.client.force_authenticate(user=self.student_user)
        # Missing API key triggers transparent PostgreSQL fallback bank
        with patch('students.interview_generator._call_gemini_structured', side_effect=GeminiConfigurationError('GEMINI_API_KEY not configured')):
            res_manual = self.client.post(
                '/api/v1/students/interview-prep/generate/',
                {
                    'job_role': 'Full-Stack Developer',
                    'categories': ['Technical', 'HR', 'Behavioural'],
                    'difficulty': 'Easy',
                    'question_count': 6,
                },
                format='json',
            )
            self.assertEqual(res_manual.status_code, status.HTTP_201_CREATED)
            self.assertEqual(res_manual.data['generation_source'], 'fallback')
            self.assertIsNone(res_manual.data['selected_job_reference'])
            self.assertEqual(res_manual.data['question_count'], 6)
            self.assertTrue(len({q['question_text'] for q in res_manual.data['questions']}) == 6)

            res_pub = self.client.post(
                '/api/v1/students/interview-prep/generate/',
                {
                    'public_job_id': pub_job.id,
                    'categories': ['Technical'],
                    'difficulty': 'Medium',
                    'question_count': 4,
                },
                format='json',
            )
            self.assertEqual(res_pub.status_code, status.HTTP_201_CREATED)
            self.assertEqual(res_pub.data['selected_job_reference']['type'], 'verified_reference')
            self.assertTrue(all(q['category'] == 'Technical' for q in res_pub.data['questions']))

    def test_gemini_rate_limit_timeout_and_invalid_json_trigger_fallback(self):
        self.client.force_authenticate(user=self.student_user)

        for err in [
            GeminiRateLimitError('429 rate limited'),
            GeminiTimeoutError('504 timeout'),
        ]:
            with patch('students.interview_generator._call_gemini_structured', side_effect=err):
                res = self.client.post(
                    '/api/v1/students/interview-prep/generate/',
                    {
                        'job_role': 'Backend Developer',
                        'categories': ['Technical', 'Behavioural'],
                        'difficulty': 'Hard',
                        'question_count': 5,
                    },
                    format='json',
                )
                self.assertEqual(res.status_code, status.HTTP_201_CREATED)
                self.assertEqual(res.data['generation_source'], 'fallback')
                self.assertEqual(res.data['question_count'], 5)
                self.assertIn('fallback_reason', res.data)

        # Invalid malformed string response from Gemini falls back gracefully too
        with patch('students.interview_generator._call_gemini_structured', return_value=('{"wrong_key": []}', 'gemini-2.5-flash')):
            res_bad_json = self.client.post(
                '/api/v1/students/interview-prep/generate/',
                {
                    'job_role': 'Backend Developer',
                    'categories': ['HR'],
                    'difficulty': 'Medium',
                    'question_count': 3,
                },
                format='json',
            )
            self.assertEqual(res_bad_json.status_code, status.HTTP_201_CREATED)
            self.assertEqual(res_bad_json.data['generation_source'], 'fallback')
            self.assertEqual(res_bad_json.data['question_count'], 3)

    def test_incomplete_profile_no_projects_handled_without_fabrication(self):
        # Other student has zero skills, zero projects, zero experiences, zero resume
        self.client.force_authenticate(user=self.other_student_user)
        with patch('students.interview_generator._call_gemini_structured', side_effect=GeminiConfigurationError('Offline')):
            res = self.client.post(
                '/api/v1/students/interview-prep/generate/',
                {
                    'job_role': 'Software Engineer',
                    'categories': ['Project-Based', 'HR'],
                    'difficulty': 'Easy',
                    'question_count': 4,
                },
                format='json',
            )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        summary = res.data['personalisation_summary']
        self.assertTrue(summary['is_limited'])
        self.assertFalse(summary['has_projects'])
        self.assertEqual(summary['project_titles'], [])
        self.assertIn('limited', summary['summary_text'].lower())

    def test_session_persistence_ownership_and_regeneration(self):
        self.client.force_authenticate(user=self.student_user)
        with patch('students.interview_generator._call_gemini_structured', side_effect=GeminiConfigurationError('Offline')):
            created = self.client.post(
                '/api/v1/students/interview-prep/generate/',
                {
                    'job_role': 'Backend Developer',
                    'categories': ['Technical'],
                    'difficulty': 'Medium',
                    'question_count': 3,
                },
                format='json',
            )
            self.assertEqual(created.status_code, status.HTTP_201_CREATED)
            session_id = created.data['id']

            # List & retrieve own session
            list_res = self.client.get('/api/v1/students/interview-prep/sessions/')
            self.assertEqual(list_res.status_code, status.HTTP_200_OK)
            self.assertEqual(len(list_res.data['sessions']), 1)

            detail_res = self.client.get(f'/api/v1/students/interview-prep/sessions/{session_id}/')
            self.assertEqual(detail_res.status_code, status.HTTP_200_OK)

            # Regenerate produces new session avoiding prior questions where pool allows
            regen_res = self.client.post(f'/api/v1/students/interview-prep/sessions/{session_id}/regenerate/')
            self.assertEqual(regen_res.status_code, status.HTTP_201_CREATED)
            self.assertNotEqual(regen_res.data['id'], session_id)
            prior_texts = {q['question_text'] for q in created.data['questions']}
            new_texts = {q['question_text'] for q in regen_res.data['questions']}
            self.assertTrue(prior_texts.isdisjoint(new_texts))

        # Other student CANNOT access or regenerate student 1's session
        self.client.force_authenticate(user=self.other_student_user)
        forbidden_detail = self.client.get(f'/api/v1/students/interview-prep/sessions/{session_id}/')
        self.assertEqual(forbidden_detail.status_code, status.HTTP_404_NOT_FOUND)
        forbidden_regen = self.client.post(f'/api/v1/students/interview-prep/sessions/{session_id}/regenerate/')
        self.assertEqual(forbidden_regen.status_code, status.HTTP_404_NOT_FOUND)

    @override_settings(INTERVIEW_PREP_THROTTLE_RATE='2/minute')
    def test_interview_generation_throttling_enforced(self):
        cache.clear()
        self.client.force_authenticate(user=self.student_user)
        payload = {
            'job_role': 'Software Engineer',
            'categories': ['HR'],
            'difficulty': 'Easy',
            'question_count': 2,
        }
        with patch('students.interview_generator._call_gemini_structured', side_effect=GeminiConfigurationError('Offline')):
            r1 = self.client.post('/api/v1/students/interview-prep/generate/', payload, format='json')
            r2 = self.client.post('/api/v1/students/interview-prep/generate/', payload, format='json')
            r3 = self.client.post('/api/v1/students/interview-prep/generate/', payload, format='json')
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r2.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r3.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_manual_role_prompt_prioritizes_target_role_over_unrelated_resume_stack(self):
        self.client.force_authenticate(user=self.student_user)
        captured_prompt = {}

        def _capture_gemini(system_instruction, user_prompt, schema_cls, **kwargs):
            captured_prompt['system'] = system_instruction
            captured_prompt['user'] = user_prompt
            return {
                'questions': [
                    {
                        'question_text': 'How does Retrieval-Augmented Generation reduce hallucinations compared to standalone LLM prompting?',
                        'category': 'Technical',
                        'difficulty': 'Hard',
                        'related_skill': 'RAG & LLMs',
                        'context': 'Assesses core AI Engineer architecture concepts.',
                    }
                ]
            }, 'gemini-2.5-flash-lite'

        with patch('students.interview_generator._call_gemini_structured', side_effect=_capture_gemini):
            res = self.client.post(
                '/api/v1/students/interview-prep/generate/',
                {
                    'job_role': 'AI Engineer',
                    'categories': ['Technical'],
                    'difficulty': 'Hard',
                    'question_count': 1,
                },
                format='json',
            )

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        prompt_text = captured_prompt.get('user', '')
        self.assertIn('Target Role: AI Engineer', prompt_text)
        self.assertIn('RAG Pipelines, Embeddings & Vector Search', prompt_text)
        self.assertLess(
            prompt_text.index('<UNTRUSTED_JOB_CONTEXT>'),
            prompt_text.index('<UNTRUSTED_STUDENT_CONTEXT>'),
        )
