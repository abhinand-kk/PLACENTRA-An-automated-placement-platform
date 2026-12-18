from datetime import date, timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from applications.models import Application
from institutions.models import Institution
from jobs.models import Job
from master_data.models import Branch, EmploymentType, HiringType, Program, WorkMode
from recruiters.models import RecruiterProfile
from students.models import (
    StudentCurrentEducation,
    StudentProfile,
    StudentResumeProfile,
)

User = get_user_model()


class RecruiterFitRankingTests(TestCase):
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

        self.recruiter_user = User.objects.create_user(
            email='fitrec1@techcorp.com',
            password='Password123!',
            role=User.Role.RECRUITER,
        )
        self.recruiter = RecruiterProfile.objects.create(
            user=self.recruiter_user,
            company_name='TechCorp Solutions',
            recruiter_name='Riya Varghese',
            designation='Engineering Lead',
            official_email='fitrec1@techcorp.com',
            mobile_number='9876543211',
            approval_status='Approved',
        )

        self.other_recruiter_user = User.objects.create_user(
            email='fitrec2@other.com',
            password='Password123!',
            role=User.Role.RECRUITER,
        )
        self.other_recruiter = RecruiterProfile.objects.create(
            user=self.other_recruiter_user,
            company_name='Other Co',
            recruiter_name='Kiran Das',
            designation='HR',
            official_email='fitrec2@other.com',
            mobile_number='9876543212',
            approval_status='Approved',
        )

        self.job = Job.objects.create(
            recruiter=self.recruiter,
            job_title='Full-Stack Backend Engineer',
            job_description='Build scalable REST APIs with Python, Django, PostgreSQL, and React.',
            employment_type=self.emp_type,
            hiring_type=self.hiring_type,
            minimum_cgpa=7.0,
            maximum_active_backlogs=0,
            expected_hiring_month='May 2027',
            application_deadline=date.today() + timedelta(days=30),
            expected_students=2,
            package_lpa=8.5,
            work_mode=self.work_mode,
            location='Kochi',
            required_skills=['Python', 'Django', 'PostgreSQL'],
            preferred_skills=['React', 'Docker'],
            status=Job.Status.OPEN,
        )
        self.job.eligible_programs.add(self.program)
        self.job.eligible_branches.add(self.branch)

        # Student 1: Eligible + Strong skill fit (Python, Django, PostgreSQL, React)
        self.s1_user = User.objects.create_user(
            email='fitstud1@mca.ajce.in',
            password='Password123!',
            role=User.Role.STUDENT,
        )
        self.s1 = StudentProfile.objects.create(
            user=self.s1_user,
            institution=self.institution,
            register_number='AJC25MCA101',
            first_name='Ananya',
            last_name='Nair',
            gender='Female',
            date_of_birth=date(2003, 1, 10),
            blood_group='O+',
        )
        StudentCurrentEducation.objects.create(
            student=self.s1,
            program=self.program,
            branch=self.branch,
            field_of_study='CS',
            start_date=date(2024, 8, 1),
            end_date=date(2026, 6, 30),
            batch='2024-2026',
            semester='4',
            cgpa=8.6,
            active_backlogs=0,
        )
        StudentResumeProfile.objects.create(
            student=self.s1,
            technical_skills=[{'category': 'Stack', 'items': ['Python', 'Django', 'PostgreSQL', 'React']}],
            projects=[{'title': 'Campus Placement API', 'tech_stack': 'Django, PostgreSQL', 'bullets': ['Built REST APIs']}],
        )

        # Student 2: Eligible + Partial skill fit (Python only)
        self.s2_user = User.objects.create_user(
            email='fitstud2@mca.ajce.in',
            password='Password123!',
            role=User.Role.STUDENT,
        )
        self.s2 = StudentProfile.objects.create(
            user=self.s2_user,
            institution=self.institution,
            register_number='AJC25MCA102',
            first_name='Nikhil',
            last_name='Jose',
            gender='Male',
            date_of_birth=date(2003, 3, 15),
            blood_group='A+',
        )
        StudentCurrentEducation.objects.create(
            student=self.s2,
            program=self.program,
            branch=self.branch,
            field_of_study='CS',
            start_date=date(2024, 8, 1),
            end_date=date(2026, 6, 30),
            batch='2024-2026',
            semester='4',
            cgpa=7.8,
            active_backlogs=0,
        )
        StudentResumeProfile.objects.create(
            student=self.s2,
            technical_skills=[{'category': 'Stack', 'items': ['Python']}],
        )

        # Student 3: Strong skills but fails CGPA & backlog criteria
        self.s3_user = User.objects.create_user(
            email='fitstud3@mca.ajce.in',
            password='Password123!',
            role=User.Role.STUDENT,
        )
        self.s3 = StudentProfile.objects.create(
            user=self.s3_user,
            institution=self.institution,
            register_number='AJC25MCA103',
            first_name='Arjun',
            last_name='Raj',
            gender='Male',
            date_of_birth=date(2003, 5, 20),
            blood_group='B+',
        )
        StudentCurrentEducation.objects.create(
            student=self.s3,
            program=self.program,
            branch=self.branch,
            field_of_study='CS',
            start_date=date(2024, 8, 1),
            end_date=date(2026, 6, 30),
            batch='2024-2026',
            semester='4',
            cgpa=5.9,
            active_backlogs=1,
        )
        StudentResumeProfile.objects.create(
            student=self.s3,
            technical_skills=[{'category': 'Stack', 'items': ['Python', 'Django', 'PostgreSQL']}],
        )

        self.app1 = Application.objects.create(student=self.s1, job=self.job)
        self.app2 = Application.objects.create(student=self.s2, job=self.job)
        self.app3 = Application.objects.create(student=self.s3, job=self.job)

    def test_auth_and_job_ownership_enforced(self):
        url = f'/api/v1/applications/job/{self.job.id}/fit-ranking/'
        self.assertEqual(self.client.get(url).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.s1_user)
        self.assertEqual(self.client.get(url).status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.other_recruiter_user)
        self.assertEqual(self.client.get(url).status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.recruiter_user)
        self.assertEqual(self.client.get('/api/v1/applications/job/999999/fit-ranking/').status_code, status.HTTP_404_NOT_FOUND)

    def test_ranking_order_eligibility_and_human_in_the_loop(self):
        self.client.force_authenticate(user=self.recruiter_user)
        url = f'/api/v1/applications/job/{self.job.id}/fit-ranking/'
        res = self.client.get(url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        ranked = res.data['ranked_applicants']
        self.assertEqual(len(ranked), 3)
        self.assertEqual([r['student_id'] for r in ranked], [self.s1.id, self.s2.id, self.s3.id])
        self.assertEqual([r['rank'] for r in ranked], [1, 2, 3])

        # Rank 1 assertions
        self.assertTrue(ranked[0]['eligibility_passed'])
        self.assertEqual(ranked[0]['required_match_percentage'], 100.0)
        self.assertEqual(ranked[0]['project_count'], 1)
        self.assertIn('Python', ranked[0]['matched_required_skills'])

        # Rank 2 assertions
        self.assertTrue(ranked[1]['eligibility_passed'])
        self.assertTrue(len(ranked[1]['missing_required_skills']) >= 2)

        # Rank 3 assertions (ineligible pushed below eligible applicants)
        self.assertFalse(ranked[2]['eligibility_passed'])
        self.assertTrue(any('CGPA' in note for note in ranked[2]['eligibility_notes']))

        # Statuses are never mutated automatically
        for app in (self.app1, self.app2, self.app3):
            app.refresh_from_db()
            self.assertEqual(app.application_status, Application.ApplicationStatus.APPLIED)

        # Second GET uses cache; POST force refreshes cleanly
        cached_res = self.client.get(url)
        self.assertEqual(cached_res.data['stats']['cached_count'], 3)
        fresh_res = self.client.post(url, {'force': True}, format='json')
        self.assertEqual(fresh_res.status_code, status.HTTP_200_OK)
        self.assertEqual(fresh_res.data['stats']['cached_count'], 0)

    def test_job_without_required_skills_returns_insufficient_state(self):
        plain_job = Job.objects.create(
            recruiter=self.recruiter,
            job_title='Graduate Trainee',
            job_description='General campus trainee onboarding role.',
            employment_type=self.emp_type,
            hiring_type=self.hiring_type,
            minimum_cgpa=0.0,
            maximum_active_backlogs=0,
            expected_hiring_month='June 2027',
            application_deadline=date.today() + timedelta(days=30),
            expected_students=5,
            package_lpa=4.5,
            work_mode=self.work_mode,
            location='Kochi',
            required_skills=[],
            preferred_skills=[],
            status=Job.Status.OPEN,
        )
        Application.objects.create(student=self.s1, job=plain_job)

        self.client.force_authenticate(user=self.recruiter_user)
        res = self.client.get(f'/api/v1/applications/job/{plain_job.id}/fit-ranking/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        row = res.data['ranked_applicants'][0]
        self.assertEqual(row['match_status'], 'insufficient_requirements')
        self.assertIsNone(row['overall_match_percentage'])
