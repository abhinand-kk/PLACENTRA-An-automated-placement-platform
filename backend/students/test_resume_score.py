import datetime
import io
import shutil
import tempfile
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from google.genai import errors as genai_errors
from reportlab.pdfgen import canvas
from rest_framework import status
from rest_framework.test import APIClient

from institutions.models import Institution
from students.models import ResumeAnalysis, StudentDocument, StudentProfile
from students.resume_scorer import (
    GeminiConfigurationError,
    GeminiRateLimitError,
    GeminiServiceError,
    GeminiTimeoutError,
    ResumeInsufficientTextError,
    ResumeValidationError,
    analyze_resume_with_gemini,
    extract_text_from_pdf,
    normalize_and_score_output,
    sanitize_resume_text,
)

User = get_user_model()


def build_pdf_bytes(lines: list[str]) -> bytes:
    """Generates a real in-memory text-based PDF using reportlab for pdfplumber testing."""
    buf = io.BytesIO()
    pdf = canvas.Canvas(buf)
    y = 780
    for line in lines:
        pdf.drawString(50, y, line)
        y -= 20
        if y < 60:
            pdf.showPage()
            y = 780
    pdf.save()
    return buf.getvalue()


def build_blank_pdf_bytes() -> bytes:
    """Generates a valid PDF structure with zero text content (simulating image-only/blank PDF)."""
    buf = io.BytesIO()
    pdf = canvas.Canvas(buf)
    pdf.rect(50, 700, 100, 100, stroke=1, fill=0)
    pdf.showPage()
    pdf.save()
    return buf.getvalue()


def valid_gemini_payload(
    skills_score=20,
    projects_score=16,
    education_score=13,
    experience_score=8,
    structure_score=16,
    achievements_score=7,
    with_experience=True,
    extra_fake_total=None,
):
    payload = {
        'categories': {
            'technical_skills': {
                'score': skills_score,
                'explanation': 'Strong Python, Django, React, and PostgreSQL coverage.',
            },
            'projects': {
                'score': projects_score,
                'explanation': 'Includes deployed campus placement project with clear stack.',
            },
            'education': {
                'score': education_score,
                'explanation': 'MCA degree, institution, graduation year, and CGPA clearly stated.',
            },
            'experience': {
                'score': experience_score,
                'explanation': (
                    'Completed software engineering internship with measurable impact.'
                    if with_experience
                    else 'Fresher candidate with practical project experience.'
                ),
            },
            'structure_completeness': {
                'score': structure_score,
                'explanation': 'Well-organized sections and readable bullet formatting.',
            },
            'achievements_certifications': {
                'score': achievements_score,
                'explanation': 'Includes hackathon finalist recognition and cloud certification.',
            },
        },
        'extracted_info': {
            'skills': ['Python', 'Django', 'React', 'PostgreSQL'],
            'education': [
                {
                    'degree': 'Master of Computer Applications (MCA)',
                    'institution': 'State Engineering College',
                    'year': '2026',
                    'score_or_cgpa': '8.8 CGPA',
                }
            ],
            'projects': [
                {
                    'title': 'PLACENTRA Placement Portal',
                    'description': 'Full-stack campus recruitment platform built with Django and React.',
                    'technologies': ['Django', 'React', 'PostgreSQL'],
                }
            ],
            'experience': (
                [
                    {
                        'role': 'Software Engineering Intern',
                        'organization': 'TechNova Labs',
                        'duration': 'May 2025 - Aug 2025',
                        'highlights': ['Built REST APIs and automated test suites.'],
                    }
                ]
                if with_experience
                else []
            ),
        },
        'strengths': ['Clear technical skills stack', 'Strong academic project depth'],
        'weaknesses': ['Missing live deployment links on projects'],
        'improvement_suggestions': [
            'Quantify project impact with metrics such as latency or user count.',
            'Add links to GitHub repositories or live demos.',
        ],
    }
    if extra_fake_total is not None:
        payload['overall_score'] = extra_fake_total
    return payload


class ResumePdfExtractionTests(TestCase):
    def test_extract_text_from_valid_pdf_succeeds(self):
        pdf_bytes = build_pdf_bytes([
            'Aarav Sharma - Campus Placement Resume',
            'Education: Master of Computer Applications, State University, CGPA 8.9 (2026)',
            'Skills: Python, Django REST Framework, React, PostgreSQL, Docker',
            'Projects: Built an automated campus placement portal with role-based workflows.',
            'Achievements: Winner of Smart Campus Hackathon 2025.',
        ])
        text = extract_text_from_pdf(pdf_bytes)
        self.assertIn('Master of Computer Applications', text)
        self.assertIn('Django REST Framework', text)

    def test_empty_pdf_raises_insufficient_text_error(self):
        with self.assertRaises(ResumeInsufficientTextError):
            extract_text_from_pdf(b'')

    def test_blank_or_image_only_pdf_raises_insufficient_text_error(self):
        blank_pdf = build_blank_pdf_bytes()
        with self.assertRaises(ResumeInsufficientTextError):
            extract_text_from_pdf(blank_pdf)

    def test_corrupted_pdf_raises_validation_error(self):
        with self.assertRaises(ResumeValidationError):
            extract_text_from_pdf(b'%PDF-1.4 corrupted-binary-stream-not-a-pdf')

    def test_encrypted_pdf_raises_validation_error(self):
        from pdfminer.pdfdocument import PDFPasswordIncorrect

        with patch('students.resume_scorer.pdfplumber.open', side_effect=PDFPasswordIncorrect()):
            with self.assertRaises(ResumeValidationError) as ctx:
                extract_text_from_pdf(b'%PDF-1.4 encrypted')
        self.assertIn('password-protected', ctx.exception.message.lower())

    def test_sanitize_resume_text_redacts_pii(self):
        raw = (
            'Candidate Resume\n'
            'Email: student.private@example.com\n'
            'Phone: +91 98765 43210\n'
            'Date of Birth: 14-05-2002\n'
            'Address: 123 MG Road, Kochi\n'
            'Skills: Python, Django, React, 2024 - 2026, CGPA 8.75'
        )
        sanitized = sanitize_resume_text(raw)
        self.assertNotIn('student.private@example.com', sanitized)
        self.assertNotIn('98765 43210', sanitized)
        self.assertNotIn('14-05-2002', sanitized)
        self.assertNotIn('123 MG Road', sanitized)
        self.assertIn('[EMAIL_REDACTED]', sanitized)
        self.assertIn('[PHONE_REDACTED]', sanitized)
        self.assertIn('Python, Django, React', sanitized)
        self.assertIn('2024 - 2026', sanitized)


class GeminiValidationAndRubricTests(TestCase):
    def test_score_calculation_ignores_gemini_total_and_sums_categories(self):
        # 21 + 17 + 12 + 8 + 18 + 6 = 82, even if fake overall_score=999 is injected
        payload = valid_gemini_payload(
            skills_score=21,
            projects_score=17,
            education_score=12,
            experience_score=8,
            structure_score=18,
            achievements_score=6,
            extra_fake_total=999,
        )
        result = normalize_and_score_output(payload)
        self.assertEqual(result['overall_score'], 82)
        self.assertEqual(result['category_scores']['technical_skills']['max_score'], 25)
        self.assertEqual(result['category_scores']['projects']['max_score'], 20)
        self.assertEqual(result['category_scores']['education']['max_score'], 15)
        self.assertEqual(result['category_scores']['experience']['max_score'], 10)
        self.assertEqual(result['category_scores']['structure_completeness']['max_score'], 20)
        self.assertEqual(result['category_scores']['achievements_certifications']['max_score'], 10)

    def test_category_exceeding_max_fails_pydantic_validation(self):
        payload = valid_gemini_payload(skills_score=26)  # max is 25
        with self.assertRaises(GeminiServiceError):
            normalize_and_score_output(payload)

    def test_negative_category_score_fails_pydantic_validation(self):
        payload = valid_gemini_payload(projects_score=-1)
        with self.assertRaises(GeminiServiceError):
            normalize_and_score_output(payload)

    def test_malformed_json_raises_gemini_service_error(self):
        with self.assertRaises(GeminiServiceError):
            normalize_and_score_output('{not valid json')

    def test_fresher_without_experience_is_not_penalised_to_zero(self):
        payload = valid_gemini_payload(
            skills_score=18,
            projects_score=15,
            education_score=13,
            experience_score=0,  # simulate harsh model scoring 0 due to no internships
            structure_score=15,
            achievements_score=5,
            with_experience=False,
        )
        result = normalize_and_score_output(payload)
        self.assertTrue(result['is_fresher'])
        self.assertEqual(result['extracted_data']['experience'], [])
        self.assertGreaterEqual(result['category_scores']['experience']['score'], 5)
        self.assertIn('fresher', result['category_scores']['experience']['explanation'].lower())
        # 18 + 15 + 13 + 5 + 15 + 5 = 71
        self.assertEqual(result['overall_score'], 71)

    @override_settings(GEMINI_API_KEY='', GEMINI_MODEL='gemini-2.5-flash')
    def test_missing_api_key_raises_configuration_error(self):
        with self.assertRaises(GeminiConfigurationError):
            analyze_resume_with_gemini('Sample resume text with sufficient content.')

    @override_settings(GEMINI_API_KEY='test-key', GEMINI_MODEL='')
    def test_missing_model_env_raises_configuration_error(self):
        with self.assertRaises(GeminiConfigurationError):
            analyze_resume_with_gemini('Sample resume text with sufficient content.')

    @override_settings(GEMINI_API_KEY='test-key', GEMINI_MODEL='gemini-test-model')
    def test_rate_limit_error_maps_to_gemini_rate_limit_error(self):
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = genai_errors.ClientError(
            429, {'error': {'message': 'RESOURCE_EXHAUSTED'}}
        )
        with patch('students.resume_scorer.genai.Client', return_value=mock_client):
            with self.assertRaises(GeminiRateLimitError):
                analyze_resume_with_gemini('Sample resume text')

    @override_settings(GEMINI_API_KEY='test-key', GEMINI_MODEL='gemini-test-model')
    def test_timeout_error_maps_to_gemini_timeout_error(self):
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = TimeoutError('timed out')
        with patch('students.resume_scorer.genai.Client', return_value=mock_client):
            with self.assertRaises(GeminiTimeoutError):
                analyze_resume_with_gemini('Sample resume text')


class SmartResumeScoreAPITests(TestCase):
    def setUp(self):
        self.temp_media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.temp_media, True)
        media_override = override_settings(MEDIA_ROOT=self.temp_media)
        media_override.enable()
        self.addCleanup(media_override.disable)

        self.client = APIClient()
        self.institution = Institution.objects.create(
            institution_name='Tech Institute',
            address='Campus Road',
            district='Ernakulam',
            state='Kerala',
            pincode='682001',
            placement_email='tpo@tech.edu',
            placement_phone='9876543210',
        )

        self.student_user = User.objects.create_user(
            email='student1@tech.edu',
            password='Password123!',
            role=User.Role.STUDENT,
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student_user,
            institution=self.institution,
            register_number='MCA2026-01',
            first_name='Aarav',
            last_name='Sharma',
            gender='Male',
            date_of_birth=datetime.date(2002, 5, 10),
            blood_group='O+',
        )

        self.other_student_user = User.objects.create_user(
            email='student2@tech.edu',
            password='Password123!',
            role=User.Role.STUDENT,
        )
        self.other_student_profile = StudentProfile.objects.create(
            user=self.other_student_user,
            institution=self.institution,
            register_number='MCA2026-02',
            first_name='Diya',
            last_name='Menon',
            gender='Female',
            date_of_birth=datetime.date(2002, 8, 12),
            blood_group='A+',
        )

        self.recruiter_user = User.objects.create_user(
            email='recruiter@corp.com',
            password='Password123!',
            role=User.Role.RECRUITER,
        )

        self.valid_pdf_v1 = build_pdf_bytes([
            'Aarav Sharma - Software Developer Resume',
            'Education: Master of Computer Applications, Tech Institute, 2026, CGPA 8.8',
            'Skills: Python, Django, React, PostgreSQL, Git, REST APIs',
            'Projects: Campus Placement Management System using Django REST and React.',
            'Achievements: Finalist at University Coding Hackathon 2025.',
        ])
        self.valid_pdf_v2 = build_pdf_bytes([
            'Aarav Sharma - Updated Software Developer Resume v2',
            'Education: Master of Computer Applications, Tech Institute, 2026, CGPA 9.0',
            'Skills: Python, Django, React, TypeScript, PostgreSQL, Docker, AWS',
            'Projects: PLACENTRA AI Placement Portal with Smart Resume Score.',
            'Experience: Backend Engineering Intern at CloudLabs (May 2025 - Aug 2025).',
            'Achievements: AWS Certified Cloud Practitioner, Hackathon Winner.',
        ])

    def _attach_resume(self, profile, pdf_bytes, filename='resume.pdf'):
        doc, _ = StudentDocument.objects.get_or_create(student=profile)
        doc.resume.save(filename, SimpleUploadedFile(filename, pdf_bytes, content_type='application/pdf'), save=True)
        return doc

    def test_unauthenticated_and_non_student_access_denied(self):
        res_anon = self.client.get('/api/v1/students/resume/score/')
        self.assertEqual(res_anon.status_code, status.HTTP_401_UNAUTHORIZED)

        res_anon_post = self.client.post('/api/v1/students/resume/analyze/')
        self.assertEqual(res_anon_post.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.recruiter_user)
        res_recruiter = self.client.get('/api/v1/students/resume/score/')
        self.assertEqual(res_recruiter.status_code, status.HTTP_403_FORBIDDEN)

        res_recruiter_post = self.client.post('/api/v1/students/resume/analyze/')
        self.assertEqual(res_recruiter_post.status_code, status.HTTP_403_FORBIDDEN)

    def test_analyze_without_uploaded_resume_returns_404(self):
        self.client.force_authenticate(user=self.student_user)
        res = self.client.post('/api/v1/students/resume/analyze/')
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)
        self.assertIn('no uploaded pdf resume', res.data['error'].lower())

    @override_settings(GEMINI_API_KEY='test-key', GEMINI_MODEL='gemini-test-model')
    def test_analyze_reuse_cached_force_reanalyze_and_reanalyze_after_replacement(self):
        self._attach_resume(self.student_profile, self.valid_pdf_v1, 'aarav_v1.pdf')
        self.client.force_authenticate(user=self.student_user)

        mock_response_v1 = MagicMock()
        mock_response_v1.parsed = valid_gemini_payload(
            skills_score=18,
            projects_score=15,
            education_score=13,
            experience_score=6,
            structure_score=16,
            achievements_score=6,
            with_experience=False,
        )
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = mock_response_v1

        with patch('students.resume_scorer.genai.Client', return_value=mock_client):
            # 1. First analysis runs Gemini
            res1 = self.client.post('/api/v1/students/resume/analyze/', {}, format='json')
            self.assertEqual(res1.status_code, status.HTTP_201_CREATED, res1.data)
            self.assertFalse(res1.data['cached'])
            self.assertEqual(res1.data['analysis']['overall_score'], 74)
            self.assertTrue(res1.data['analysis']['is_fresher'])
            self.assertNotIn('http', res1.data['analysis']['resume_file_name'])
            self.assertEqual(mock_client.models.generate_content.call_count, 1)

            # 2. Second request on same unchanged PDF reuses cached result without calling Gemini
            res2 = self.client.post('/api/v1/students/resume/analyze/', {}, format='json')
            self.assertEqual(res2.status_code, status.HTTP_200_OK, res2.data)
            self.assertTrue(res2.data['cached'])
            self.assertEqual(mock_client.models.generate_content.call_count, 1)

            # 3. Force reanalysis triggers a fresh Gemini call
            res3 = self.client.post('/api/v1/students/resume/analyze/', {'force': True}, format='json')
            self.assertEqual(res3.status_code, status.HTTP_201_CREATED, res3.data)
            self.assertFalse(res3.data['cached'])
            self.assertEqual(mock_client.models.generate_content.call_count, 2)

            # 4. Replace resume with v2 -> GET /score/ flags is_outdated=True
            self._attach_resume(self.student_profile, self.valid_pdf_v2, 'aarav_v2.pdf')
            latest_before = self.client.get('/api/v1/students/resume/score/')
            self.assertEqual(latest_before.status_code, status.HTTP_200_OK)
            self.assertTrue(latest_before.data['is_outdated'])

            # 5. Analyze new resume -> calls Gemini with updated payload
            mock_response_v2 = MagicMock()
            mock_response_v2.parsed = valid_gemini_payload(
                skills_score=23,
                projects_score=18,
                education_score=14,
                experience_score=9,
                structure_score=18,
                achievements_score=8,
                with_experience=True,
            )
            mock_client.models.generate_content.return_value = mock_response_v2

            res4 = self.client.post('/api/v1/students/resume/analyze/', {}, format='json')
            self.assertEqual(res4.status_code, status.HTTP_201_CREATED, res4.data)
            self.assertFalse(res4.data['cached'])
            self.assertEqual(res4.data['analysis']['overall_score'], 90)
            self.assertFalse(res4.data['analysis']['is_fresher'])
            self.assertEqual(mock_client.models.generate_content.call_count, 3)

            # 6. History contains student's own completed analyses; other student sees empty
            history_res = self.client.get('/api/v1/students/resume/score/history/')
            self.assertEqual(history_res.status_code, status.HTTP_200_OK)
            self.assertEqual(history_res.data['count'], 3)

            self.client.force_authenticate(user=self.other_student_user)
            other_latest = self.client.get('/api/v1/students/resume/score/')
            self.assertEqual(other_latest.status_code, status.HTTP_200_OK)
            self.assertIsNone(other_latest.data['analysis'])
            other_history = self.client.get('/api/v1/students/resume/score/history/')
            self.assertEqual(other_history.data['count'], 0)

    def test_duplicate_simultaneous_pending_analysis_returns_409(self):
        doc = self._attach_resume(self.student_profile, self.valid_pdf_v1, 'aarav_pending.pdf')
        from students.resume_scorer import compute_resume_hash

        resume_hash = compute_resume_hash(self.valid_pdf_v1)
        ResumeAnalysis.objects.create(
            student=self.student_profile,
            document=doc,
            resume_file_name='aarav_pending.pdf',
            resume_hash=resume_hash,
            resume_uploaded_at=doc.uploaded_at,
            status=ResumeAnalysis.Status.PENDING,
        )

        self.client.force_authenticate(user=self.student_user)
        res = self.client.post('/api/v1/students/resume/analyze/', {}, format='json')
        self.assertEqual(res.status_code, status.HTTP_409_CONFLICT)

    @override_settings(GEMINI_API_KEY='test-key', GEMINI_MODEL='gemini-test-model')
    def test_image_only_pdf_returns_422_and_marks_analysis_failed(self):
        self._attach_resume(self.student_profile, build_blank_pdf_bytes(), 'blank.pdf')
        self.client.force_authenticate(user=self.student_user)

        res = self.client.post('/api/v1/students/resume/analyze/', {}, format='json')
        self.assertEqual(res.status_code, status.HTTP_422_UNPROCESSABLE_ENTITY)
        failed = ResumeAnalysis.objects.filter(student=self.student_profile).first()
        self.assertIsNotNone(failed)
        self.assertEqual(failed.status, ResumeAnalysis.Status.FAILED)

    @override_settings(GEMINI_API_KEY='test-key', GEMINI_MODEL='gemini-test-model')
    def test_gemini_rate_limit_returns_429_and_marks_failed(self):
        self._attach_resume(self.student_profile, self.valid_pdf_v1, 'rate_limit.pdf')
        self.client.force_authenticate(user=self.student_user)

        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = genai_errors.ClientError(
            429, {'error': {'message': 'RESOURCE_EXHAUSTED'}}
        )
        with patch('students.resume_scorer.genai.Client', return_value=mock_client):
            res = self.client.post('/api/v1/students/resume/analyze/', {}, format='json')

        self.assertEqual(res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        failed = ResumeAnalysis.objects.filter(student=self.student_profile).first()
        self.assertEqual(failed.status, ResumeAnalysis.Status.FAILED)
