import datetime
import io
from datetime import date, timedelta

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from reportlab.pdfgen import canvas
from rest_framework import status
from rest_framework.test import APIClient

from institutions.models import Institution
from jobs.models import Job, PublicReferenceJob
from master_data.models import (
    Branch,
    EmploymentType,
    HiringType,
    Program,
    WorkMode,
)
from recruiters.models import RecruiterProfile
from students.models import (
    SkillMatchAnalysis,
    StudentCurrentEducation,
    StudentDocument,
    StudentExperience,
    StudentProfile,
    StudentResumeProfile,
)
from students.skill_matcher import (
    compute_tfidf_similarity,
    extract_skills_from_text,
    normalize_skill_token,
)

User = get_user_model()


def _make_pdf_bytes(lines: list[str]) -> bytes:
    buf = io.BytesIO()
    pdf = canvas.Canvas(buf)
    y = 770
    for line in lines:
        pdf.drawString(50, y, line)
        y -= 18
    pdf.showPage()
    pdf.save()
    return buf.getvalue()


class SkillExtractionAndNormalizationTests(TestCase):
    def test_alias_normalization_and_display_preservation(self):
        k1, lbl1 = normalize_skill_token('JS')
        k2, lbl2 = normalize_skill_token('JavaScript')
        self.assertEqual(k1, k2)
        self.assertEqual(k1, 'javascript')
        self.assertEqual(lbl1, 'JS')
        self.assertEqual(lbl2, 'JavaScript')

        k_pg1, _ = normalize_skill_token('Postgres')
        k_pg2, _ = normalize_skill_token('PostgreSQL')
        self.assertEqual(k_pg1, k_pg2)

        k_drf1, _ = normalize_skill_token('DRF')
        k_drf2, _ = normalize_skill_token('Django REST Framework')
        self.assertEqual(k_drf1, k_drf2)

    def test_spacy_extraction_avoids_false_substring_matches(self):
        # JavaScript must NOT falsely match Java; CSS must NOT falsely match C programming
        extracted = extract_skills_from_text('Experienced in modern JavaScript, CSS3, and Docker containers.')
        self.assertIn('javascript', extracted)
        self.assertIn('css', extracted)
        self.assertIn('docker', extracted)
        self.assertNotIn('java', extracted)
        self.assertNotIn('c', extracted)

    def test_spacy_extraction_handles_special_symbols(self):
        extracted = extract_skills_from_text('Built services with C++, C#, Node.js, and CI/CD pipelines.')
        self.assertIn('cpp', extracted)
        self.assertIn('csharp', extracted)
        self.assertIn('nodejs', extracted)
        self.assertIn('cicd', extracted)

    def test_tfidf_cosine_similarity_returns_bounded_score(self):
        sim = compute_tfidf_similarity(
            'Python Django PostgreSQL React REST APIs developer',
            'Seeking Python Django PostgreSQL backend engineer',
        )
        self.assertGreater(sim, 0.0)
        self.assertLessEqual(sim, 100.0)


class SkillGapMatchAPITests(TestCase):
    def setUp(self):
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
            email='skillstudent@mca.ajce.in',
            password='Password123!',
            role=User.Role.STUDENT,
        )
        self.profile = StudentProfile.objects.create(
            user=self.student_user,
            institution=self.institution,
            register_number='AJC25MCA010',
            first_name='Aarav',
            last_name='Menon',
            gender='Male',
            date_of_birth=datetime.date(2003, 5, 10),
            blood_group='O+',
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
            cgpa='8.50',
            active_backlogs=0,
        )

        self.other_student_user = User.objects.create_user(
            email='otherstudent@mca.ajce.in',
            password='Password123!',
            role=User.Role.STUDENT,
        )
        self.other_profile = StudentProfile.objects.create(
            user=self.other_student_user,
            institution=self.institution,
            register_number='AJC25MCA011',
            first_name='Meera',
            last_name='Nair',
            gender='Female',
            date_of_birth=datetime.date(2003, 6, 12),
            blood_group='A+',
        )

        self.recruiter_user = User.objects.create_user(
            email='hr@techcorp.test',
            password='Password123!',
            role=User.Role.RECRUITER,
        )
        self.recruiter = RecruiterProfile.objects.create(
            user=self.recruiter_user,
            company_name='TechCorp India',
            recruiter_name='Riya Thomas',
            designation='Lead Recruiter',
            official_email='hr@techcorp.test',
            mobile_number='9876543211',
            approval_status=RecruiterProfile.ApprovalStatus.APPROVED,
            is_verified=True,
        )

        self.job = Job.objects.create(
            recruiter=self.recruiter,
            job_title='Python & Django Backend Engineer',
            job_description=(
                'Required: Build scalable REST APIs using Python, DRF, and Postgres. '
                'Docker containerization is nice to have. AWS exposure is preferred.'
            ),
            employment_type=self.emp_type,
            hiring_type=self.hiring_type,
            minimum_cgpa=7.0,
            maximum_active_backlogs=0,
            expected_hiring_month='June 2026',
            application_deadline=date.today() + timedelta(days=30),
            expected_students=5,
            package_lpa=8.5,
            work_mode=self.work_mode,
            location='Kochi',
            required_skills=['Python', 'DRF', 'Postgres', 'Git'],
            preferred_skills=['Docker', 'AWS'],
            status=Job.Status.OPEN,
        )

    def test_authentication_and_role_isolation(self):
        res_unauth = self.client.post('/api/v1/students/skill-match/', {'job_id': self.job.id}, format='json')
        self.assertEqual(res_unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.recruiter_user)
        res_rec = self.client.post('/api/v1/students/skill-match/', {'job_id': self.job.id}, format='json')
        self.assertEqual(res_rec.status_code, status.HTTP_403_FORBIDDEN)

    def test_student_ownership_prevents_accessing_other_student_match(self):
        self.client.force_authenticate(user=self.student_user)
        self.client.post('/api/v1/students/skill-match/', {'job_id': self.job.id}, format='json')

        # Other student fetching GET sees None for themselves, never student 1's analysis
        self.client.force_authenticate(user=self.other_student_user)
        res_other = self.client.get(f'/api/v1/students/skill-match/?job_id={self.job.id}')
        self.assertEqual(res_other.status_code, status.HTTP_200_OK)
        self.assertIsNone(res_other.data['analysis'])

        # Even attempting to pass student_id cannot hijack profile 1
        res_post_other = self.client.post(
            '/api/v1/students/skill-match/',
            {'job_id': self.job.id, 'student_id': self.profile.id},
            format='json',
        )
        self.assertEqual(res_post_other.status_code, status.HTTP_200_OK)
        self.assertEqual(SkillMatchAnalysis.objects.filter(student=self.other_profile, job=self.job).count(), 1)

    def test_incomplete_profile_returns_clear_state(self):
        self.client.force_authenticate(user=self.other_student_user)
        res = self.client.post('/api/v1/students/skill-match/', {'job_id': self.job.id}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        analysis = res.data['analysis']
        self.assertEqual(analysis['match_status'], 'incomplete_profile')
        self.assertEqual(analysis['overall_match_percentage'], 0.0)
        self.assertEqual(analysis['required_match_percentage'], 0.0)
        self.assertEqual(set(analysis['missing_required_skills']), {'Python', 'DRF', 'Postgres', 'Git'})

    def test_weighted_match_aliases_preferred_and_recommendations(self):
        StudentExperience.objects.create(
            student=self.profile,
            company_name='Local Lab',
            designation='Intern',
            employment_type=EmploymentType.objects.create(name='Internship'),
            location='Remote',
            start_date=datetime.date(2026, 1, 1),
            end_date=datetime.date(2026, 3, 1),
            description='Built web services with Django REST Framework and PostgreSQL.',
            skills=['Python', 'PostgreSQL', 'Django REST Framework'],
        )
        StudentResumeProfile.objects.create(
            student=self.profile,
            technical_skills=[{'category': 'Cloud', 'items': ['Docker']}],
        )

        self.client.force_authenticate(user=self.student_user)
        res = self.client.post('/api/v1/students/skill-match/', {'job_id': self.job.id}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data['cached'])

        a = res.data['analysis']
        self.assertEqual(a['match_status'], 'completed')
        # Matched Python, DRF (via Django REST Framework), Postgres (via PostgreSQL) -> 3 of 4 required
        self.assertEqual(set(a['matched_required_skills']), {'Python', 'DRF', 'Postgres'})
        self.assertEqual(a['missing_required_skills'], ['Git'])
        # Preferred: Docker matched, AWS missing -> 1 of 2 (50.0%)
        self.assertEqual(a['matched_preferred_skills'], ['Docker'])
        self.assertEqual(a['missing_preferred_skills'], ['AWS'])
        self.assertEqual(a['required_match_percentage'], 75.0)
        self.assertEqual(a['preferred_match_percentage'], 50.0)
        # Combined = 0.85 * 75.0 + 0.15 * 50.0 = 63.75 + 7.5 = 71.25 -> 71.2 or 71.3
        self.assertGreaterEqual(a['overall_match_percentage'], 71.0)
        self.assertLessEqual(a['overall_match_percentage'], 71.5)
        self.assertGreater(a['text_similarity_score'], 0.0)

        rec_skills = {r['skill'] for r in a['recommendations']}
        self.assertIn('Git', rec_skills)
        self.assertIn('AWS', rec_skills)
        # Ensure private resume URLs never leak
        self.assertNotIn('student_documents/resumes', str(a))

        # Second call reuses cached row when unchanged
        res_cached = self.client.post('/api/v1/students/skill-match/', {'job_id': self.job.id}, format='json')
        self.assertTrue(res_cached.data['cached'])

    def test_job_without_required_skills_returns_insufficient_requirements(self):
        no_req_job = Job.objects.create(
            recruiter=self.recruiter,
            job_title='Management Trainee',
            job_description='Work with cross-functional business operations and coordinate campus activities.',
            employment_type=self.emp_type,
            hiring_type=self.hiring_type,
            minimum_cgpa=6.5,
            maximum_active_backlogs=0,
            expected_hiring_month='July 2026',
            application_deadline=date.today() + timedelta(days=20),
            expected_students=2,
            package_lpa=5.0,
            work_mode=self.work_mode,
            location='Trivandrum',
            status=Job.Status.OPEN,
        )
        self.client.force_authenticate(user=self.student_user)
        res = self.client.post('/api/v1/students/skill-match/', {'job_id': no_req_job.id}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['analysis']['match_status'], 'insufficient_requirements')
        self.assertIsNone(res.data['analysis']['required_match_percentage'])
        self.assertIsNone(res.data['analysis']['overall_match_percentage'])

    def test_recalculation_on_resume_replacement_and_job_change(self):
        doc = StudentDocument.objects.create(student=self.profile)
        pdf_v1 = _make_pdf_bytes([
            'Aarav Menon — Master of Computer Applications Candidate',
            'Technical Skills: Python, Django REST Framework, and PostgreSQL database development.',
            'Experience: Built backend REST services and academic database modules.',
        ])
        doc.resume.save('v1.pdf', SimpleUploadedFile('v1.pdf', pdf_v1, content_type='application/pdf'), save=True)

        self.client.force_authenticate(user=self.student_user)
        res1 = self.client.post('/api/v1/students/skill-match/', {'job_id': self.job.id}, format='json')
        self.assertFalse(res1.data['cached'])
        self.assertEqual(res1.data['analysis']['missing_required_skills'], ['Git'])

        # Replace uploaded PDF adding Git -> must recalculate cleanly
        pdf_v2 = _make_pdf_bytes([
            'Aarav Menon — Updated Full Stack Candidate Resume',
            'Technical Skills: Python, Django REST Framework, PostgreSQL, Git, Docker, and AWS.',
            'Experience: Deployed containerized web services to cloud environments using Git workflows.',
        ])
        doc.resume.save('v2.pdf', SimpleUploadedFile('v2.pdf', pdf_v2, content_type='application/pdf'), save=True)
        res2 = self.client.post('/api/v1/students/skill-match/', {'job_id': self.job.id}, format='json')
        self.assertFalse(res2.data['cached'])
        self.assertEqual(res2.data['analysis']['required_match_percentage'], 100.0)
        self.assertEqual(res2.data['analysis']['preferred_match_percentage'], 100.0)

        # Update job required skills -> must recalculate automatically
        self.job.required_skills = ['Python', 'DRF', 'Postgres', 'Git', 'Kubernetes']
        self.job.save()
        res3 = self.client.post('/api/v1/students/skill-match/', {'job_id': self.job.id}, format='json')
        self.assertFalse(res3.data['cached'])
        self.assertIn('Kubernetes', res3.data['analysis']['missing_required_skills'])
        self.assertLess(res3.data['analysis']['required_match_percentage'], 100.0)

    def test_public_reference_job_skill_match_and_error_handling(self):
        pub_job = PublicReferenceJob.objects.create(
            company_name='Example Systems',
            company_website='https://example.com',
            industry='IT',
            job_title='Full Stack Developer (React, Python)',
            job_description='Build APIs in Django. Docker is preferred.',
            location='Bengaluru',
            work_mode='Hybrid',
            eligibility_criteria='MCA graduates with SQL knowledge.',
            package_details='6 LPA',
            application_url='https://example.com/careers',
            source_url='https://example.com/jobs',
            verified_at=date.today(),
        )
        self.client.force_authenticate(user=self.student_user)
        StudentResumeProfile.objects.create(
            student=self.profile,
            technical_skills=[{'category': 'Stack', 'items': ['Python', 'React']}],
        )
        res = self.client.post('/api/v1/students/skill-match/', {'public_job_id': pub_job.id}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        a = res.data['analysis']
        self.assertIn('React', a['matched_required_skills'])
        self.assertIn('Python', a['matched_required_skills'])
        self.assertIn('Docker', a['missing_preferred_skills'])

        # Validation / not found errors
        res_bad = self.client.post('/api/v1/students/skill-match/', {}, format='json')
        self.assertEqual(res_bad.status_code, status.HTTP_400_BAD_REQUEST)
        res_404 = self.client.post('/api/v1/students/skill-match/', {'job_id': 999999}, format='json')
        self.assertEqual(res_404.status_code, status.HTTP_404_NOT_FOUND)

    def test_graduate_enterprise_reference_job_extracts_cloud_fullstack_and_ai(self):
        """Graduate postings (e.g. Accenture/Cognizant descriptions) extract real domain skills cleanly."""
        accenture_ref = PublicReferenceJob.objects.create(
            company_name='Accenture India',
            company_website='https://www.accenture.com',
            industry='Technology Consulting & Digital Transformation',
            job_title='Associate Software Engineer (Packaged App Development Associate)',
            job_description=(
                'Accenture hires early-career MCA and engineering graduates to design, build, test, and support '
                'cloud, full-stack web, ERP, and AI-enabled enterprise applications.'
            ),
            location='Bengaluru, Hyderabad',
            work_mode='Hybrid',
            eligibility_criteria='MCA graduates with strong programming fundamentals.',
            package_details='4.50 LPA',
            application_url='https://www.accenture.com/in-en/careers',
            source_url='https://www.accenture.com/in-en/careers',
            verified_at=date.today(),
        )
        StudentResumeProfile.objects.create(
            student=self.profile,
            technical_skills=[{'category': 'Core', 'items': ['Full-Stack Web Development', 'Software Engineering']}],
        )
        self.client.force_authenticate(user=self.student_user)
        res = self.client.post('/api/v1/students/skill-match/', {'public_job_id': accenture_ref.id}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        a = res.data['analysis']
        self.assertEqual(a['match_status'], 'completed')
        self.assertIsNotNone(a['overall_match_percentage'])
        self.assertIn('Full-Stack Web Development', a['matched_required_skills'])
        self.assertIn('Cloud Computing', a['missing_required_skills'])
        self.assertIn('AI', a['missing_required_skills'])
