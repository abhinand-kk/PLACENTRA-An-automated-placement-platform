import datetime

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from institutions.models import Institution
from students.models import AptitudeQuestion, AptitudeTestAttempt, StudentProfile

User = get_user_model()


class AptitudePracticeTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        call_command('seed_aptitude_question_bank')

        self.institution = Institution.objects.create(
            institution_name='AJCE',
            address='Koovappally',
            district='Kottayam',
            state='Kerala',
            pincode='686518',
            placement_email='placement@ajce.in',
            placement_phone='9876543210',
        )

        self.student_user = User.objects.create_user(
            email='aptstudent@mca.ajce.in',
            password='Password123!',
            role=User.Role.STUDENT,
        )
        self.profile = StudentProfile.objects.create(
            user=self.student_user,
            institution=self.institution,
            register_number='AJC25MCA081',
            first_name='Meera',
            last_name='Thomas',
            gender='Female',
            date_of_birth=datetime.date(2003, 7, 10),
            blood_group='A+',
        )

        self.other_user = User.objects.create_user(
            email='aptother@mca.ajce.in',
            password='Password123!',
            role=User.Role.STUDENT,
        )
        self.other_profile = StudentProfile.objects.create(
            user=self.other_user,
            institution=self.institution,
            register_number='AJC25MCA082',
            first_name='Rohan',
            last_name='Menon',
            gender='Male',
            date_of_birth=datetime.date(2003, 9, 12),
            blood_group='B+',
        )

        self.recruiter_user = User.objects.create_user(
            email='aptrecruiter@company.com',
            password='Password123!',
            role=User.Role.RECRUITER,
        )

    def test_seed_bank_integrity(self):
        questions = AptitudeQuestion.objects.filter(is_active=True)
        self.assertGreaterEqual(questions.count(), 60)
        for cat in ('Quantitative', 'Logical', 'Verbal', 'Technical'):
            self.assertEqual(questions.filter(category=cat).count(), 15)
        for q in questions:
            self.assertIn(q.correct_option, ('A', 'B', 'C', 'D'))
            self.assertTrue(bool(q.option_a and q.option_b and q.option_c and q.option_d))
            self.assertTrue(len(q.explanation.strip()) >= 10)

    def test_authentication_role_and_ownership_protection(self):
        # Unauthenticated blocked
        resp_unauth = self.client.get('/api/v1/students/aptitude/summary/')
        self.assertEqual(resp_unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        # Recruiter blocked from student aptitude endpoint
        self.client.force_authenticate(user=self.recruiter_user)
        resp_rec = self.client.post('/api/v1/students/aptitude/start/', {}, format='json')
        self.assertEqual(resp_rec.status_code, status.HTTP_403_FORBIDDEN)

        # Student A starts an attempt; Student B cannot read or submit it
        self.client.force_authenticate(user=self.student_user)
        start_resp = self.client.post(
            '/api/v1/students/aptitude/start/',
            {'mode': 'practice', 'categories': ['Quantitative'], 'question_count': 5},
            format='json',
        )
        self.assertEqual(start_resp.status_code, status.HTTP_201_CREATED)
        attempt_id = start_resp.data['id']

        self.client.force_authenticate(user=self.other_user)
        other_get = self.client.get(f'/api/v1/students/aptitude/attempts/{attempt_id}/')
        self.assertEqual(other_get.status_code, status.HTTP_404_NOT_FOUND)
        other_sub = self.client.post(f'/api/v1/students/aptitude/attempts/{attempt_id}/submit/', {}, format='json')
        self.assertEqual(other_sub.status_code, status.HTTP_404_NOT_FOUND)

    def test_start_hides_answer_keys_until_submission(self):
        self.client.force_authenticate(user=self.student_user)
        resp = self.client.post(
            '/api/v1/students/aptitude/start/',
            {'mode': 'practice', 'categories': ['Quantitative', 'Logical'], 'difficulty': 'Easy', 'question_count': 6},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['status'], 'in_progress')
        self.assertEqual(len(resp.data['questions']), 6)

        for q in resp.data['questions']:
            self.assertNotIn('correct_option', q)
            self.assertNotIn('explanation', q)
            self.assertNotIn('is_correct', q)
            self.assertEqual(set(q['options'].keys()), {'A', 'B', 'C', 'D'})

    def test_server_side_grading_weak_topics_and_duplicate_submit_guard(self):
        self.client.force_authenticate(user=self.student_user)
        start_resp = self.client.post(
            '/api/v1/students/aptitude/start/',
            {'mode': 'mock', 'difficulty': 'Mixed', 'question_count': 8},
            format='json',
        )
        self.assertEqual(start_resp.status_code, status.HTTP_201_CREATED)
        attempt_id = start_resp.data['id']
        questions = start_resp.data['questions']

        db_map = {
            q.id: q
            for q in AptitudeQuestion.objects.filter(id__in=[item['id'] for item in questions])
        }

        # Answer first 4 correctly, next 2 wrongly, leave remaining 2 skipped -> 4/8 = 50.0%
        submitted = {}
        wrong_options = {'A': 'B', 'B': 'C', 'C': 'D', 'D': 'A'}
        for idx, q in enumerate(questions):
            correct = db_map[q['id']].correct_option
            if idx < 4:
                submitted[str(q['id'])] = correct
            elif idx < 6:
                submitted[str(q['id'])] = wrong_options[correct]

        sub_resp = self.client.post(
            f'/api/v1/students/aptitude/attempts/{attempt_id}/submit/',
            {'answers': submitted, 'duration_seconds': 240},
            format='json',
        )
        self.assertEqual(sub_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(sub_resp.data['status'], 'completed')
        self.assertEqual(sub_resp.data['score_obtained'], 4)
        self.assertEqual(sub_resp.data['total_questions'], 8)
        self.assertEqual(sub_resp.data['accuracy_percentage'], 50.0)
        self.assertTrue(len(sub_resp.data['topic_breakdown']) >= 1)
        self.assertTrue(len(sub_resp.data['weak_topics']) >= 1)
        self.assertTrue(len(sub_resp.data['improvement_plan']) >= 1)

        # Solutions are now present on review
        for item in sub_resp.data['questions']:
            self.assertIn('correct_option', item)
            self.assertIn('explanation', item)
            self.assertIn('is_correct', item)

        # Duplicate submission must return 409 Conflict
        dup_resp = self.client.post(
            f'/api/v1/students/aptitude/attempts/{attempt_id}/submit/',
            {'answers': submitted, 'duration_seconds': 240},
            format='json',
        )
        self.assertEqual(dup_resp.status_code, status.HTTP_409_CONFLICT)

        # Summary reflects attempt and weak topics; weak_topics drill targets them
        sum_resp = self.client.get('/api/v1/students/aptitude/summary/')
        self.assertEqual(sum_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(sum_resp.data['tests_completed'], 1)
        self.assertEqual(sum_resp.data['average_accuracy'], 50.0)
        self.assertTrue(len(sum_resp.data['weak_topics']) >= 1)

        weak_topic_names = {w['topic'] for w in sum_resp.data['weak_topics']}
        drill_resp = self.client.post(
            '/api/v1/students/aptitude/start/',
            {'mode': 'weak_topics', 'question_count': 5},
            format='json',
        )
        self.assertEqual(drill_resp.status_code, status.HTTP_201_CREATED)
        drill_topics = {q['topic'] for q in drill_resp.data['questions']}
        self.assertTrue(bool(drill_topics & weak_topic_names))

    def test_invalid_configurations_rejected(self):
        self.client.force_authenticate(user=self.student_user)

        r1 = self.client.post(
            '/api/v1/students/aptitude/start/',
            {'mode': 'practice', 'categories': [], 'question_count': 5},
            format='json',
        )
        self.assertEqual(r1.status_code, status.HTTP_400_BAD_REQUEST)

        r2 = self.client.post(
            '/api/v1/students/aptitude/start/',
            {'mode': 'practice', 'categories': ['Quantitative'], 'question_count': 25},
            format='json',
        )
        self.assertEqual(r2.status_code, status.HTTP_400_BAD_REQUEST)

        r3 = self.client.post(
            '/api/v1/students/aptitude/start/',
            {'mode': 'practice', 'categories': ['UnknownCategory'], 'question_count': 5},
            format='json',
        )
        self.assertEqual(r3.status_code, status.HTTP_400_BAD_REQUEST)
