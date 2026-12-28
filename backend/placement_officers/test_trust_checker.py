from datetime import date, timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from institutions.models import Institution
from jobs.models import Job
from master_data.models import Branch, EmploymentType, HiringType, Program, WorkMode
from placement_officers.models import PlacementOfficerProfile
from recruiters.models import RecruiterHiringPreference, RecruiterProfile

User = get_user_model()


class RecruiterAndJobTrustCheckerTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.inst = Institution.objects.create(
            institution_name='Amal Jyothi College of Engineering',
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

        self.officer_user = User.objects.create_user(
            email='trustpo@ajce.in',
            password='Password123!',
            role=User.Role.PLACEMENT_OFFICER,
        )
        PlacementOfficerProfile.objects.create(
            user=self.officer_user,
            institution=self.inst,
            full_name='Placement Head',
            designation='Training & Placement Officer',
            official_email='trustpo@ajce.in',
            mobile_number='9876543210',
        )

        self.student_user = User.objects.create_user(
            email='truststudent@mca.ajce.in',
            password='Password123!',
            role=User.Role.STUDENT,
        )

        # Trusted Corporate Recruiter
        self.corp_rec_user = User.objects.create_user(
            email='careers@acmesystems.com',
            password='Password123!',
            role=User.Role.RECRUITER,
        )
        self.corp_recruiter = RecruiterProfile.objects.create(
            user=self.corp_rec_user,
            company_name='Acme Systems Pvt Ltd',
            recruiter_name='Neha Menon',
            designation='HR Lead',
            official_email='careers@acmesystems.com',
            mobile_number='9876543211',
            hiring_volume='10-25',
            approval_status='Approved',
            is_verified=True,
        )
        RecruiterHiringPreference.objects.create(
            recruiter=self.corp_recruiter,
            hiring_type=self.hiring_type,
            minimum_cgpa=7.0,
            maximum_active_backlogs=0,
            expected_hiring_month='May 2027',
            expected_students=5,
            package_lpa=8.5,
            work_mode=self.work_mode,
        )

        # Caution Recruiter (free gmail + no preferences)
        self.gmail_rec_user = User.objects.create_user(
            email='randomhire99@gmail.com',
            password='Password123!',
            role=User.Role.RECRUITER,
        )
        self.gmail_recruiter = RecruiterProfile.objects.create(
            user=self.gmail_rec_user,
            company_name='QuickHire Agency',
            recruiter_name='Test User',
            designation='HR',
            official_email='randomhire99@gmail.com',
            mobile_number='9876543212',
            hiring_volume='5',
            approval_status='Pending',
        )

        # Clean Job vs Suspicious Job
        self.clean_job = Job.objects.create(
            recruiter=self.corp_recruiter,
            job_title='Software Engineer',
            job_description='Design and build Python, Django, PostgreSQL, and React web services for campus freshers.',
            employment_type=self.emp_type,
            hiring_type=self.hiring_type,
            minimum_cgpa=7.0,
            maximum_active_backlogs=0,
            expected_hiring_month='May 2027',
            application_deadline=date.today() + timedelta(days=20),
            expected_students=3,
            package_lpa=8.5,
            work_mode=self.work_mode,
            location='Kochi',
            required_skills=['Python', 'Django', 'PostgreSQL'],
            status=Job.Status.PENDING_APPROVAL,
        )

        self.risky_job = Job.objects.create(
            recruiter=self.gmail_recruiter,
            job_title='Data Entry Executive',
            job_description='Apply immediately. Small registration fee required via WhatsApp only for training.',
            employment_type=self.emp_type,
            hiring_type=self.hiring_type,
            minimum_cgpa=0.0,
            maximum_active_backlogs=2,
            expected_hiring_month='Immediate',
            application_deadline=date.today() - timedelta(days=2),
            expected_students=10,
            package_lpa=3.5,
            work_mode=self.work_mode,
            location='Remote',
            status=Job.Status.PENDING_APPROVAL,
        )

    def test_officer_only_access_enforced_on_trust_endpoints(self):
        rec_url = f'/api/v1/placement-officers/recruiters/{self.corp_recruiter.id}/trust-check/'
        job_url = f'/api/v1/placement-officers/jobs/{self.clean_job.id}/trust-check/'

        self.assertEqual(self.client.get(rec_url).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get(job_url).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.student_user)
        self.assertEqual(self.client.get(rec_url).status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.corp_rec_user)
        self.assertEqual(self.client.get(job_url).status_code, status.HTTP_403_FORBIDDEN)

    def test_recruiter_trust_flags_free_webmail_and_verifies_corporate_domain(self):
        self.client.force_authenticate(user=self.officer_user)

        list_res = self.client.get('/api/v1/placement-officers/recruiters/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        by_id = {row['id']: row for row in list_res.data}

        corp_trust = by_id[self.corp_recruiter.id]['trust_check']
        self.assertEqual(corp_trust['overall_status'], 'verified_signals')
        self.assertEqual(corp_trust['score'], 100)

        gmail_trust = by_id[self.gmail_recruiter.id]['trust_check']
        self.assertEqual(gmail_trust['overall_status'], 'caution_flags')
        self.assertGreaterEqual(gmail_trust['flag_count'], 1)
        checks_by_key = {c['key']: c for c in gmail_trust['checks']}
        self.assertEqual(checks_by_key['corporate_email']['status'], 'flag')
        self.assertEqual(checks_by_key['hiring_preferences']['status'], 'warn')

        # Detail endpoint also includes trust_check and keeps approval_status untouched
        detail_res = self.client.get(f'/api/v1/placement-officers/recruiters/{self.gmail_recruiter.id}/')
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_res.data['trust_check']['overall_status'], 'caution_flags')
        self.gmail_recruiter.refresh_from_db()
        self.assertEqual(self.gmail_recruiter.approval_status, 'Pending')

    def test_job_trust_detects_scam_keywords_and_expired_deadline(self):
        self.client.force_authenticate(user=self.officer_user)

        jobs_res = self.client.get('/api/v1/placement-officers/jobs/')
        self.assertEqual(jobs_res.status_code, status.HTTP_200_OK)
        by_id = {row['id']: row for row in jobs_res.data}

        clean_trust = by_id[self.clean_job.id]['trust_check']
        self.assertEqual(clean_trust['overall_status'], 'verified_signals')
        self.assertEqual(clean_trust['score'], 100)

        risky_trust = by_id[self.risky_job.id]['trust_check']
        self.assertEqual(risky_trust['overall_status'], 'caution_flags')
        checks_by_key = {c['key']: c for c in risky_trust['checks']}
        self.assertEqual(checks_by_key['safety_scan']['status'], 'flag')
        self.assertEqual(checks_by_key['deadline_package']['status'], 'flag')

        # On-demand endpoint returns consistent trust check
        endpoint_res = self.client.get(f'/api/v1/placement-officers/jobs/{self.risky_job.id}/trust-check/')
        self.assertEqual(endpoint_res.status_code, status.HTTP_200_OK)
        self.assertEqual(endpoint_res.data['trust_check']['overall_status'], 'caution_flags')
