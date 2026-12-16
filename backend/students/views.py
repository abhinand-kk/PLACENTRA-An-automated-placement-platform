import os
import random
import datetime
import logging
import traceback
from datetime import timedelta
from rest_framework import status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.throttling import UserRateThrottle
from django.shortcuts import get_object_or_404
from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from .models import (
    StudentProfile,
    StudentContact,
    StudentCurrentEducation,
    StudentPreviousEducation,
    StudentExperience,
    StudentDocument,
    ResumeAnalysis,
    StudentResumeProfile,
    SkillMatchAnalysis,
    InterviewPrepSession,
    AptitudeTestAttempt
)
from .serializers import (
    StudentProfileSerializer,
    StudentContactSerializer,
    StudentCurrentEducationSerializer,
    StudentPreviousEducationSerializer,
    StudentExperienceSerializer,
    StudentDocumentSerializer,
    ResumeAnalysisSerializer,
    StudentResumeProfileSerializer,
    SkillMatchAnalysisSerializer,
    InterviewPrepGenerateInputSerializer,
    InterviewPrepSessionSerializer,
    AptitudeStartInputSerializer,
    AptitudeSubmitInputSerializer
)
from .aptitude_service import (
    AptitudeServiceError,
    build_attempt_detail_payload,
    get_student_aptitude_summary,
    start_aptitude_attempt,
    submit_aptitude_attempt,
)
from .resume_scorer import (
    ANALYSIS_DISCLAIMER,
    SmartResumeError,
    analyze_resume_with_gemini,
    compute_resume_hash,
    draft_ats_resume_sections_with_gemini,
    extract_text_from_pdf,
    read_student_resume_bytes,
    sanitize_resume_text,
)
from .skill_matcher import (
    compute_job_fingerprint,
    compute_student_fingerprint,
    run_skill_gap_analysis,
)
from .interview_generator import generate_and_persist_interview_session

logger = logging.getLogger('placentra')


class IsStudentUser(permissions.BasePermission):
    """Restricts access strictly to authenticated student accounts."""

    def has_permission(self, request, view):
        user = getattr(request, 'user', None)
        return bool(user and user.is_authenticated and getattr(user, 'role', None) == 'student')


def get_student_profile(user):
    if not hasattr(user, 'student_profile'):
        return None
    return user.student_profile


def calculate_student_completion(profile):
    try:
        score = 0
        # 1. Basic Details (20%)
        if profile.first_name and profile.last_name and profile.register_number:
            score += 20

        # 2. Contact Details (20%)
        try:
            c = getattr(profile, 'contact', None)
            if c and c.primary_email and c.mobile_number:
                score += 20
        except Exception:
            pass

        # 3. Current Education (20%)
        try:
            ce = getattr(profile, 'current_education', None)
            if ce and (ce.field_of_study or ce.cgpa is not None):
                score += 20
        except Exception:
            pass

        # 4. Previous Education (15%)
        try:
            if profile.previous_educations.exists():
                score += 15
        except Exception:
            pass

        # 5. Experience / Skills (15%)
        try:
            if profile.experiences.exists():
                score += 15
        except Exception:
            pass

        # 6. Documents Uploaded (10%)
        try:
            d = getattr(profile, 'documents', None)
            if d:
                doc_count = 0
                if d.resume: doc_count += 1
                if d.class10_certificate: doc_count += 1
                if d.class12_certificate: doc_count += 1
                if d.degree_marksheet: doc_count += 1

                if doc_count >= 2:
                    score += 10
                elif doc_count == 1:
                    score += 5
        except Exception:
            pass

        profile.profile_completion = score
        profile.save(update_fields=['profile_completion'])
        return score
    except Exception as e:
        print("Error calculating completion:", e)
        return getattr(profile, 'profile_completion', 0)


def format_file_size(size_in_bytes):
    if size_in_bytes < 1024 * 1024:
        return f"{round(size_in_bytes / 1024)} KB"
    return f"{round(size_in_bytes / (1024 * 1024), 1)} MB"


class StudentProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        calculate_student_completion(profile)
        serializer = StudentProfileSerializer(profile)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def put(self, request):
        try:
            profile = get_student_profile(request.user)
            if not profile:
                return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
            
            print("DEBUG StudentProfileView PUT Payload:", request.data)
            data = request.data.copy()
            if 'date_of_birth' in data and not data['date_of_birth']:
                data.pop('date_of_birth')

            serializer = StudentProfileSerializer(profile, data=data, partial=True)
            if serializer.is_valid():
                serializer.save()
                calculate_student_completion(profile)
                return Response(serializer.data, status=status.HTTP_200_OK)
            
            print("DEBUG StudentProfileView Validation Errors:", serializer.errors)
            return Response({
                "status": "validation_error",
                "errors": serializer.errors
            }, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            traceback.print_exc()
            return Response({
                "status": "server_error",
                "message": str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class StudentContactView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        contact, _ = StudentContact.objects.get_or_create(student=profile)
        serializer = StudentContactSerializer(contact)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def put(self, request):
        try:
            profile = get_student_profile(request.user)
            if not profile:
                return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
            contact, _ = StudentContact.objects.get_or_create(student=profile)
            
            print("DEBUG StudentContactView PUT Payload:", request.data)
            serializer = StudentContactSerializer(contact, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                calculate_student_completion(profile)
                return Response(serializer.data, status=status.HTTP_200_OK)
            
            print("DEBUG StudentContactView Validation Errors:", serializer.errors)
            return Response({
                "status": "validation_error",
                "errors": serializer.errors
            }, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            traceback.print_exc()
            return Response({
                "status": "server_error",
                "message": str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class StudentCurrentEducationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        if not hasattr(profile, 'current_education'):
            return Response({'message': 'No current education details added.'}, status=status.HTTP_200_OK)
        serializer = StudentCurrentEducationSerializer(profile.current_education)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def put(self, request):
        try:
            profile = get_student_profile(request.user)
            if not profile:
                return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
            
            print("DEBUG StudentCurrentEducationView PUT Payload:", request.data)
            current_edu = getattr(profile, 'current_education', None)
            if not current_edu:
                from master_data.models import Program, Branch
                default_program, _ = Program.objects.get_or_create(name='Integrated MCA')
                default_branch, _ = Branch.objects.get_or_create(program=default_program, name='Computer Science & Engineering')
                current_edu = StudentCurrentEducation.objects.create(
                    student=profile,
                    program=default_program,
                    branch=default_branch,
                    field_of_study=request.data.get('field_of_study', 'Computer Science & Engineering'),
                    start_date=datetime.date(2024, 8, 1),
                    end_date=datetime.date(2026, 6, 30),
                    batch=request.data.get('batch', '2024 - 2026'),
                    semester=request.data.get('semester', '4'),
                    cgpa=request.data.get('cgpa', 8.5),
                    active_backlogs=request.data.get('active_backlogs', 0)
                )

            serializer = StudentCurrentEducationSerializer(current_edu, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save(student=profile)
                calculate_student_completion(profile)
                return Response(serializer.data, status=status.HTTP_200_OK)
            
            print("DEBUG StudentCurrentEducationView Validation Errors:", serializer.errors)
            return Response({
                "status": "validation_error",
                "errors": serializer.errors
            }, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            traceback.print_exc()
            return Response({
                "status": "server_error",
                "message": str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class StudentPreviousEducationListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        qs = StudentPreviousEducation.objects.filter(student=profile)
        serializer = StudentPreviousEducationSerializer(qs, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        serializer = StudentPreviousEducationSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(student=profile)
            calculate_student_completion(profile)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class StudentPreviousEducationDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def put(self, request, pk):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        instance = get_object_or_404(StudentPreviousEducation, pk=pk, student=profile)
        serializer = StudentPreviousEducationSerializer(instance, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            calculate_student_completion(profile)
            return Response(serializer.data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        instance = get_object_or_404(StudentPreviousEducation, pk=pk, student=profile)
        instance.delete()
        calculate_student_completion(profile)
        return Response({'message': 'Previous education deleted.'}, status=status.HTTP_200_OK)


class StudentExperienceListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        qs = StudentExperience.objects.filter(student=profile)
        serializer = StudentExperienceSerializer(qs, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        serializer = StudentExperienceSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(student=profile)
            calculate_student_completion(profile)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class StudentExperienceDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def put(self, request, pk):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        instance = get_object_or_404(StudentExperience, pk=pk, student=profile)
        serializer = StudentExperienceSerializer(instance, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        instance = get_object_or_404(StudentExperience, pk=pk, student=profile)
        instance.delete()
        calculate_student_completion(profile)
        return Response({'message': 'Experience deleted.'}, status=status.HTTP_200_OK)


class StudentDocumentView(APIView):
    permission_classes = [permissions.AllowAny]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        if not request.user.is_authenticated:
            return Response({'message': 'No documents uploaded yet.'}, status=status.HTTP_200_OK)
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        doc, _ = StudentDocument.objects.get_or_create(student=profile)
        serializer = StudentDocumentSerializer(doc)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def put(self, request):
        if not request.user.is_authenticated:
            return Response({'message': 'Document stored locally for registration.'}, status=status.HTTP_200_OK)
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        if 'profile_photo' in request.FILES or 'profile_photo' in request.data:
            profile_photo = request.FILES.get('profile_photo') or request.data.get('profile_photo')
            if profile_photo:
                profile.profile_photo = profile_photo
                profile.save(update_fields=['profile_photo'])

        doc, _ = StudentDocument.objects.get_or_create(student=profile)
        serializer = StudentDocumentSerializer(doc, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            calculate_student_completion(profile)
            return Response(serializer.data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class StudentDocumentUploadView(APIView):
    permission_classes = [permissions.AllowAny]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        document_type = request.data.get('document_type')
        file_obj = request.FILES.get('file')

        if not document_type or not file_obj:
            return Response({'error': 'Document type and file object are required.'}, status=status.HTTP_400_BAD_REQUEST)

        file_name = file_obj.name
        file_size = file_obj.size
        ext = os.path.splitext(file_name)[1].lower()

        # Validation Rules
        if document_type == 'profile_photo':
            if ext not in ['.jpg', '.jpeg', '.png']:
                return Response({'error': 'Invalid file format. Profile photo must be JPG, JPEG, or PNG.'}, status=status.HTTP_400_BAD_REQUEST)
            if file_size > 2 * 1024 * 1024:
                return Response({'error': 'File size exceeds maximum limit of 2 MB.'}, status=status.HTTP_400_BAD_REQUEST)

        elif document_type == 'resume':
            if ext not in ['.pdf']:
                return Response({'error': 'Invalid file format. Resume must be a PDF file.'}, status=status.HTTP_400_BAD_REQUEST)
            if file_size > 5 * 1024 * 1024:
                return Response({'error': 'File size exceeds maximum limit of 5 MB.'}, status=status.HTTP_400_BAD_REQUEST)

        elif document_type in ['class10_certificate', 'class12_certificate', 'degree_marksheet']:
            if ext not in ['.pdf', '.jpg', '.jpeg', '.png']:
                return Response({'error': 'Invalid file format. Academic certificates must be PDF, JPG, JPEG, or PNG.'}, status=status.HTTP_400_BAD_REQUEST)
            if file_size > 5 * 1024 * 1024:
                return Response({'error': 'File size exceeds maximum limit of 5 MB.'}, status=status.HTTP_400_BAD_REQUEST)
        else:
            return Response({'error': 'Unsupported document type.'}, status=status.HTTP_400_BAD_REQUEST)

        now_str = datetime.datetime.now().strftime("%d %b %Y")
        formatted_size = format_file_size(file_size)

        # Save to database if user is authenticated, else save to default_storage for registration
        file_url = f"/media/student_documents/{document_type}/{file_name}"
        if request.user.is_authenticated and hasattr(request.user, 'student_profile'):
            profile = request.user.student_profile
            if document_type == 'profile_photo':
                profile.profile_photo = file_obj
                profile.save(update_fields=['profile_photo'])
                file_url = profile.profile_photo.url
            else:
                doc, _ = StudentDocument.objects.get_or_create(student=profile)
                setattr(doc, document_type, file_obj)
                doc.save()
                file_url = getattr(doc, document_type).url
                calculate_student_completion(profile)
        else:
            from django.core.files.storage import default_storage
            saved_path = default_storage.save(f'student_documents/{document_type}/{file_name}', file_obj)
            file_url = default_storage.url(saved_path)

        return Response({
            'message': 'File uploaded and validated successfully.',
            'document_type': document_type,
            'file_name': file_name,
            'file_size': formatted_size,
            'file_size_bytes': file_size,
            'uploaded_date': now_str,
            'file_url': file_url,
            'status': 'Uploaded',
            'verified': True
        }, status=status.HTTP_200_OK)


class DigiLockerFetchView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        student_name = request.data.get('student_name', 'Abhinand K K')

        # Development Mode Mock DigiLocker Integration
        random_suffix = random.randint(100000, 999999)
        digilocker_id = f"DL-DEG-2026-{random_suffix}"
        now_dt = datetime.datetime.now()
        fetch_timestamp = now_dt.strftime("%d %b %Y, %H:%M:%S")
        now_str = now_dt.strftime("%d %b %Y")
        file_name = "Degree_Marksheet_DigiLocker.pdf"
        file_size_bytes = 655360
        formatted_size = format_file_size(file_size_bytes)
        file_url = f"/media/student_documents/degree/{file_name}"

        return Response({
            'message': 'Degree marksheet fetched successfully from DigiLocker.',
            'digilocker_id': digilocker_id,
            'file_name': file_name,
            'file_size': formatted_size,
            'file_size_bytes': file_size_bytes,
            'fetch_timestamp': fetch_timestamp,
            'uploaded_date': now_str,
            'student_name': student_name,
            'file_url': file_url,
            'status': 'Fetched',
            'verified': True
        }, status=status.HTTP_200_OK)


from django.http import HttpResponse
from .pdf_generator import StudentResumePDFGenerator

class StudentProfileCompletionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        percentage = calculate_student_completion(profile)
        return Response({'completion_percentage': percentage}, status=status.HTTP_200_OK)


class StudentResumeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        completion_score = calculate_student_completion(profile)

        # Guidance for missing profile sections
        missing_sections = []
        
        contact_data = None
        if hasattr(profile, 'contact') and profile.contact:
            contact_data = StudentContactSerializer(profile.contact).data
        else:
            missing_sections.append({
                'section': 'Contact Details',
                'tab': 'contact',
                'message': 'Add your primary email, mobile number, and permanent address.'
            })

        current_edu_data = None
        if hasattr(profile, 'current_education') and profile.current_education:
            current_edu_data = StudentCurrentEducationSerializer(profile.current_education).data
        else:
            missing_sections.append({
                'section': 'Current Education',
                'tab': 'current-education',
                'message': 'Specify your current degree, branch, semester, batch, and CGPA.'
            })

        prev_edu_qs = profile.previous_educations.all()
        prev_edu_data = StudentPreviousEducationSerializer(prev_edu_qs, many=True).data
        if not prev_edu_qs.exists():
            missing_sections.append({
                'section': 'Previous Academic Qualifications',
                'tab': 'previous-education',
                'message': 'Add Class 10th / 12th / Diploma / Bachelor degree scores.'
            })

        exp_qs = profile.experiences.all()
        exp_data = StudentExperienceSerializer(exp_qs, many=True).data

        doc_data = None
        if hasattr(profile, 'documents') and profile.documents:
            doc_data = StudentDocumentSerializer(profile.documents).data
        else:
            missing_sections.append({
                'section': 'Verification Documents',
                'tab': 'documents',
                'message': 'Upload your resume document and academic certificates.'
            })

        profile_data = StudentProfileSerializer(profile).data
        resume_profile_obj = getattr(profile, 'resume_profile', None)
        if resume_profile_obj:
            ats_resume_data = StudentResumeProfileSerializer(resume_profile_obj).data
        else:
            ats_resume_data = {
                'linkedin_url': '',
                'github_url': '',
                'portfolio_url': '',
                'professional_summary': '',
                'technical_skills': [],
                'projects': [],
                'certifications_achievements': [],
            }

        latest_completed_analysis = (
            ResumeAnalysis.objects.filter(
                student=profile,
                status=ResumeAnalysis.Status.COMPLETED,
            )
            .order_by('-created_at')
            .first()
        )
        scanned_extract = {'available': False, 'skills': [], 'projects': []}
        if latest_completed_analysis and isinstance(latest_completed_analysis.extracted_data, dict):
            ext = latest_completed_analysis.extracted_data
            scanned_extract = {
                'available': True,
                'analyzed_at': latest_completed_analysis.created_at,
                'skills': list(ext.get('skills') or []),
                'projects': list(ext.get('projects') or []),
            }

        return Response({
            'profile': profile_data,
            'contact': contact_data,
            'current_education': current_edu_data,
            'previous_educations': prev_edu_data,
            'experiences': exp_data,
            'documents': doc_data,
            'ats_resume': ats_resume_data,
            'scanned_extract': scanned_extract,
            'completion_percentage': completion_score,
            'missing_sections': missing_sections
        }, status=status.HTTP_200_OK)


class StudentResumeBuilderView(APIView):
    """Retrieve or update editable ATS resume sections for the authenticated student."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        resume_profile = getattr(profile, 'resume_profile', None)
        if not resume_profile:
            return Response({
                'linkedin_url': '',
                'github_url': '',
                'portfolio_url': '',
                'professional_summary': '',
                'technical_skills': [],
                'projects': [],
                'certifications_achievements': [],
            }, status=status.HTTP_200_OK)
        return Response(StudentResumeProfileSerializer(resume_profile).data, status=status.HTTP_200_OK)

    def put(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        resume_profile, _ = StudentResumeProfile.objects.get_or_create(student=profile)
        serializer = StudentResumeProfileSerializer(resume_profile, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class StudentResumeBuilderAIDraftView(APIView):
    """Generate a student-reviewed AI draft for ATS sections using verified student records."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        current_edu = getattr(profile, 'current_education', None)
        edu_fact = None
        if current_edu:
            edu_fact = {
                'program': current_edu.program.name if current_edu.program else '',
                'branch': current_edu.branch.name if current_edu.branch else '',
                'field_of_study': current_edu.field_of_study,
                'batch': current_edu.batch,
                'semester': current_edu.semester,
                'cgpa': str(current_edu.cgpa),
                'active_backlogs': current_edu.active_backlogs,
                'institution': profile.institution.institution_name if profile.institution else '',
            }

        prev_facts = [
            {
                'qualification': p.qualification_type.name if p.qualification_type else '',
                'institution': p.institution_name,
                'year': p.year_of_passing,
                'percentage': str(p.percentage),
            }
            for p in profile.previous_educations.all()
        ]

        exp_facts = [
            {
                'designation': e.designation,
                'company': e.company_name,
                'type': e.employment_type.name if e.employment_type else '',
                'location': e.location,
                'description': e.description,
                'skills': list(e.skills or []),
            }
            for e in profile.experiences.all()
        ]

        latest_analysis = (
            ResumeAnalysis.objects.filter(
                student=profile,
                status=ResumeAnalysis.Status.COMPLETED,
            )
            .order_by('-created_at')
            .first()
        )
        scanned_facts = {}
        if latest_analysis and isinstance(latest_analysis.extracted_data, dict):
            scanned_facts = {
                'skills': list(latest_analysis.extracted_data.get('skills') or []),
                'projects': list(latest_analysis.extracted_data.get('projects') or []),
            }

        req_data = request.data if isinstance(request.data, dict) else {}
        facts_payload = {
            'current_education': edu_fact,
            'previous_educations': prev_facts,
            'experiences': exp_facts,
            'scanned_resume_extract': scanned_facts,
            'candidate_draft_summary': str(req_data.get('professional_summary') or '')[:1000],
            'candidate_draft_skills': req_data.get('technical_skills') if isinstance(req_data.get('technical_skills'), list) else [],
            'candidate_draft_projects': req_data.get('projects') if isinstance(req_data.get('projects'), list) else [],
        }

        try:
            draft_output, model_name = draft_ats_resume_sections_with_gemini(facts_payload)
            return Response({**draft_output, 'model_name': model_name}, status=status.HTTP_200_OK)
        except SmartResumeError as exc:
            return Response({'error': exc.message}, status=exc.status_code)


class StudentResumeDownloadView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            pdf_gen = StudentResumePDFGenerator(profile)
            pdf_bytes = pdf_gen.generate()
            
            full_name = f"{profile.first_name}_{profile.last_name}".replace(" ", "_")
            filename = f"{full_name}_Resume.pdf"
            
            response = HttpResponse(pdf_bytes, content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
        except Exception as e:
            traceback.print_exc()
            return Response({'error': f'Failed to generate PDF resume: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


STALE_PENDING_ANALYSIS_SECONDS = 180


def _get_resume_status_metadata(profile):
    doc = StudentDocument.objects.filter(student=profile).first()
    has_uploaded_resume = bool(doc and getattr(doc, 'resume', None) and doc.resume.name)
    resume_file_name = os.path.basename(doc.resume.name) if has_uploaded_resume else None
    resume_uploaded_at = doc.uploaded_at if has_uploaded_resume else None

    stale_cutoff = timezone.now() - timedelta(seconds=STALE_PENDING_ANALYSIS_SECONDS)
    in_progress = ResumeAnalysis.objects.filter(
        student=profile,
        status=ResumeAnalysis.Status.PENDING,
        created_at__gte=stale_cutoff,
    ).exists()

    latest = ResumeAnalysis.objects.filter(
        student=profile,
        status=ResumeAnalysis.Status.COMPLETED,
    ).first()

    is_outdated = False
    if latest is not None:
        if not has_uploaded_resume:
            is_outdated = True
        elif latest.resume_file_name != resume_file_name:
            is_outdated = True
        elif (
            resume_uploaded_at is not None
            and latest.resume_uploaded_at is not None
            and resume_uploaded_at > latest.resume_uploaded_at
        ):
            is_outdated = True

    return {
        'has_uploaded_resume': has_uploaded_resume,
        'resume_file_name': resume_file_name,
        'resume_uploaded_at': resume_uploaded_at,
        'in_progress': in_progress,
        'is_outdated': is_outdated,
        'latest': latest,
    }


class StudentResumeScoreLatestView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsStudentUser]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        meta = _get_resume_status_metadata(profile)
        latest = meta['latest']
        return Response({
            'analysis': ResumeAnalysisSerializer(latest).data if latest else None,
            'has_uploaded_resume': meta['has_uploaded_resume'],
            'resume_file_name': meta['resume_file_name'],
            'resume_uploaded_at': meta['resume_uploaded_at'],
            'is_outdated': meta['is_outdated'],
            'in_progress': meta['in_progress'],
            'disclaimer': ANALYSIS_DISCLAIMER,
        }, status=status.HTTP_200_OK)


class StudentResumeScoreHistoryView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsStudentUser]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        analyses = ResumeAnalysis.objects.filter(
            student=profile,
            status=ResumeAnalysis.Status.COMPLETED,
        )[:20]
        serializer = ResumeAnalysisSerializer(analyses, many=True)
        return Response({
            'results': serializer.data,
            'count': len(serializer.data),
        }, status=status.HTTP_200_OK)


class StudentResumeAnalyzeView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsStudentUser]

    def post(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        force_raw = request.data.get('force', False) if isinstance(request.data, dict) else False
        force = str(force_raw).lower() in ('true', '1', 'yes') if isinstance(force_raw, str) else bool(force_raw)

        doc = StudentDocument.objects.filter(student=profile).first()
        try:
            pdf_bytes, file_name = read_student_resume_bytes(doc)
        except SmartResumeError as exc:
            return Response({'error': exc.message}, status=exc.status_code)

        resume_hash = compute_resume_hash(pdf_bytes)
        configured_model = (getattr(settings, 'GEMINI_MODEL', '') or os.getenv('GEMINI_MODEL', '')).strip()

        try:
            with transaction.atomic():
                locked_profile = StudentProfile.objects.select_for_update().get(pk=profile.pk)
                stale_cutoff = timezone.now() - timedelta(seconds=STALE_PENDING_ANALYSIS_SECONDS)
                ResumeAnalysis.objects.filter(
                    student=locked_profile,
                    status=ResumeAnalysis.Status.PENDING,
                    created_at__lt=stale_cutoff,
                ).update(
                    status=ResumeAnalysis.Status.FAILED,
                    error_message='Previous analysis request expired before completion.',
                )

                active_pending = ResumeAnalysis.objects.filter(
                    student=locked_profile,
                    resume_hash=resume_hash,
                    status=ResumeAnalysis.Status.PENDING,
                ).exists()
                if active_pending:
                    return Response(
                        {'error': 'An analysis for this resume is already in progress. Please wait a moment.'},
                        status=status.HTTP_409_CONFLICT,
                    )

                if not force:
                    cached = ResumeAnalysis.objects.filter(
                        student=locked_profile,
                        resume_hash=resume_hash,
                        status=ResumeAnalysis.Status.COMPLETED,
                    ).first()
                    if cached:
                        return Response({
                            'cached': True,
                            'is_outdated': False,
                            'message': 'Existing analysis reused because your uploaded resume has not changed.',
                            'analysis': ResumeAnalysisSerializer(cached).data,
                        }, status=status.HTTP_200_OK)

                analysis = ResumeAnalysis.objects.create(
                    student=locked_profile,
                    document=doc,
                    resume_file_name=file_name,
                    resume_hash=resume_hash,
                    resume_uploaded_at=doc.uploaded_at,
                    status=ResumeAnalysis.Status.PENDING,
                    model_name=configured_model,
                )
        except IntegrityError:
            return Response(
                {'error': 'An analysis for this resume is already in progress. Please wait a moment.'},
                status=status.HTTP_409_CONFLICT,
            )

        try:
            raw_text = extract_text_from_pdf(pdf_bytes)
            sanitized_text = sanitize_resume_text(raw_text)
            scored_data, model_name = analyze_resume_with_gemini(sanitized_text)

            analysis.overall_score = scored_data['overall_score']
            analysis.category_scores = scored_data['category_scores']
            analysis.extracted_data = scored_data['extracted_data']
            analysis.strengths = scored_data['strengths']
            analysis.weaknesses = scored_data['weaknesses']
            analysis.improvement_suggestions = scored_data['improvement_suggestions']
            analysis.is_fresher = scored_data['is_fresher']
            analysis.model_name = model_name
            analysis.status = ResumeAnalysis.Status.COMPLETED
            analysis.error_message = ''
            analysis.save()

            logger.info(
                'Smart Resume Score completed analysis_id=%s student_id=%s score=%s',
                analysis.id,
                profile.id,
                analysis.overall_score,
            )

            return Response({
                'cached': False,
                'is_outdated': False,
                'message': 'Resume analysed successfully.',
                'analysis': ResumeAnalysisSerializer(analysis).data,
            }, status=status.HTTP_201_CREATED)

        except SmartResumeError as exc:
            analysis.status = ResumeAnalysis.Status.FAILED
            analysis.error_message = exc.message[:500]
            analysis.save(update_fields=['status', 'error_message', 'updated_at'])
            logger.warning(
                'Smart Resume Score failed analysis_id=%s student_id=%s status=%s',
                analysis.id,
                profile.id,
                exc.status_code,
            )
            return Response({'error': exc.message}, status=exc.status_code)

        except Exception:
            analysis.status = ResumeAnalysis.Status.FAILED
            analysis.error_message = 'Unexpected error during resume analysis.'
            analysis.save(update_fields=['status', 'error_message', 'updated_at'])
            logger.exception('Unexpected Smart Resume Score error analysis_id=%s student_id=%s', analysis.id, profile.id)
            return Response(
                {'error': 'Unable to complete resume analysis right now. Please try again later.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class StudentSkillMatchView(APIView):
    """
    Phase 2: Skill-Gap Checker & Match Percentage endpoint.
    Enforces student ownership, caches results by profile/resume/job fingerprints,
    and automatically recalculates when inputs change.
    """
    permission_classes = [permissions.IsAuthenticated, IsStudentUser]

    @staticmethod
    def _resolve_job_target(job_id, public_job_id):
        from jobs.models import Job, PublicReferenceJob

        if bool(job_id) == bool(public_job_id):
            return None, None, Response(
                {'error': 'Provide exactly one of job_id or public_job_id.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if job_id is not None:
            try:
                jid = int(job_id)
            except (TypeError, ValueError):
                return None, None, Response({'error': 'Invalid job_id.'}, status=status.HTTP_400_BAD_REQUEST)
            job_obj = (
                Job.objects.select_related('recruiter')
                .prefetch_related('target_job_roles', 'eligible_branches')
                .filter(id=jid, status=Job.Status.OPEN, recruiter__approval_status='Approved')
                .first()
            )
            if not job_obj:
                return None, None, Response({'error': 'Job posting not found or unavailable.'}, status=status.HTTP_404_NOT_FOUND)
            return job_obj, None, None

        try:
            pid = int(public_job_id)
        except (TypeError, ValueError):
            return None, None, Response({'error': 'Invalid public_job_id.'}, status=status.HTTP_400_BAD_REQUEST)
        public_obj = PublicReferenceJob.objects.filter(id=pid, is_active=True).first()
        if not public_obj:
            return None, None, Response({'error': 'Verified reference job not found.'}, status=status.HTTP_404_NOT_FOUND)
        return None, public_obj, None

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        job_id = request.query_params.get('job_id')
        public_job_id = request.query_params.get('public_job_id')
        job_obj, public_obj, err_resp = self._resolve_job_target(job_id, public_job_id)
        if err_resp is not None:
            return err_resp

        existing_qs = SkillMatchAnalysis.objects.filter(student=profile)
        existing = (
            existing_qs.filter(job=job_obj).first()
            if job_obj is not None
            else existing_qs.filter(public_job=public_obj).first()
        )
        if not existing:
            return Response({'analysis': None, 'is_outdated': False}, status=status.HTTP_200_OK)

        current_job_fp = compute_job_fingerprint(job=job_obj, public_job=public_obj)
        doc = getattr(profile, 'documents', None)
        # Lightweight freshness indicator without re-reading private file unless analyzing
        current_resume_hash = existing.student_fingerprint if not (doc and getattr(doc, 'resume', None)) else ''
        if current_resume_hash:
            is_outdated = existing.job_fingerprint != current_job_fp
        else:
            latest_doc_fp = compute_student_fingerprint(profile)
            is_outdated = (existing.job_fingerprint != current_job_fp) or (
                not doc and existing.student_fingerprint != latest_doc_fp
            )

        return Response({
            'analysis': SkillMatchAnalysisSerializer(existing).data,
            'is_outdated': is_outdated,
        }, status=status.HTTP_200_OK)

    def post(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        data = request.data if isinstance(request.data, dict) else {}
        job_obj, public_obj, err_resp = self._resolve_job_target(
            data.get('job_id'),
            data.get('public_job_id'),
        )
        if err_resp is not None:
            return err_resp

        force_refresh = bool(data.get('force_refresh', False))
        try:
            analysis, cached = run_skill_gap_analysis(
                profile,
                job=job_obj,
                public_job=public_obj,
                force_refresh=force_refresh,
            )
            return Response({
                'cached': cached,
                'analysis': SkillMatchAnalysisSerializer(analysis).data,
            }, status=status.HTTP_200_OK)
        except Exception:
            logger.exception('Unexpected Skill-Gap matching error student_id=%s', profile.id)
            return Response(
                {'error': 'Unable to calculate job skill match right now. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class InterviewPrepRateThrottle(UserRateThrottle):
    scope = 'interview_prep'

    def get_rate(self):
        return getattr(settings, 'INTERVIEW_PREP_THROTTLE_RATE', '20/hour')


def _resolve_interview_job_target(job_id, public_job_id):
    """Validate optional job/public_job existence and student visibility."""
    from jobs.models import Job, PublicReferenceJob

    if job_id is not None:
        job_obj = (
            Job.objects.select_related('recruiter')
            .prefetch_related('target_job_roles', 'eligible_branches')
            .filter(id=job_id, status=Job.Status.OPEN, recruiter__approval_status='Approved')
            .first()
        )
        if not job_obj:
            return None, None, Response(
                {'error': 'Selected job posting not found or is no longer open.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        return job_obj, None, None

    if public_job_id is not None:
        public_obj = PublicReferenceJob.objects.filter(id=public_job_id, is_active=True).first()
        if not public_obj:
            return None, None, Response(
                {'error': 'Selected verified reference job not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        return None, public_obj, None

    return None, None, None


class InterviewPrepGenerateView(APIView):
    """Generate a personalised set of interview questions for the authenticated student."""
    permission_classes = [permissions.IsAuthenticated, IsStudentUser]
    throttle_classes = [InterviewPrepRateThrottle]

    def post(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = InterviewPrepGenerateInputSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {'error': 'Invalid interview generation parameters.', 'details': serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = serializer.validated_data
        job_obj, public_obj, err_resp = _resolve_interview_job_target(
            data.get('job_id'),
            data.get('public_job_id'),
        )
        if err_resp is not None:
            return err_resp

        try:
            session = generate_and_persist_interview_session(
                profile,
                job=job_obj,
                public_job=public_obj,
                manual_role=data.get('job_role', ''),
                categories=data['categories'],
                difficulty=data['difficulty'],
                question_count=data['question_count'],
            )
            return Response(InterviewPrepSessionSerializer(session).data, status=status.HTTP_201_CREATED)
        except Exception:
            logger.exception('Unexpected error generating interview questions for student_id=%s', profile.id)
            return Response(
                {'error': 'Unable to generate interview questions right now. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class InterviewPrepSessionListView(APIView):
    """List the authenticated student's own generated interview preparation sessions."""
    permission_classes = [permissions.IsAuthenticated, IsStudentUser]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        sessions = (
            InterviewPrepSession.objects.select_related('job__recruiter', 'public_job')
            .filter(student=profile)[:15]
        )
        return Response({
            'sessions': InterviewPrepSessionSerializer(sessions, many=True).data,
        }, status=status.HTTP_200_OK)


class InterviewPrepSessionDetailView(APIView):
    """Retrieve a specific interview session strictly owned by the authenticated student."""
    permission_classes = [permissions.IsAuthenticated, IsStudentUser]

    def get(self, request, pk):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        session = get_object_or_404(
            InterviewPrepSession.objects.select_related('job__recruiter', 'public_job'),
            pk=pk,
            student=profile,
        )
        return Response(InterviewPrepSessionSerializer(session).data, status=status.HTTP_200_OK)


class InterviewPrepSessionRegenerateView(APIView):
    """Regenerate fresh questions for an existing owned session, avoiding prior prompts."""
    permission_classes = [permissions.IsAuthenticated, IsStudentUser]
    throttle_classes = [InterviewPrepRateThrottle]

    def post(self, request, pk):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        prev_session = get_object_or_404(InterviewPrepSession, pk=pk, student=profile)
        prior_texts = [
            str(q.get('question_text') or '')
            for q in (prev_session.questions or [])
            if isinstance(q, dict) and q.get('question_text')
        ]

        job_obj = prev_session.job
        public_obj = prev_session.public_job
        if job_obj and (job_obj.status != 'Open' or getattr(job_obj.recruiter, 'approval_status', '') != 'Approved'):
            job_obj = None
        if public_obj and not public_obj.is_active:
            public_obj = None

        manual_role = '' if (job_obj or public_obj) else prev_session.selected_job_role

        try:
            new_session = generate_and_persist_interview_session(
                profile,
                job=job_obj,
                public_job=public_obj,
                manual_role=manual_role,
                categories=prev_session.categories or ['Technical', 'HR'],
                difficulty=prev_session.difficulty or 'Medium',
                question_count=prev_session.question_count or 8,
                avoid_questions=prior_texts,
            )
            return Response(InterviewPrepSessionSerializer(new_session).data, status=status.HTTP_201_CREATED)
        except Exception:
            logger.exception('Unexpected error regenerating interview session_id=%s student_id=%s', pk, profile.id)
            return Response(
                {'error': 'Unable to regenerate interview questions right now. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class AptitudeSummaryView(APIView):
    """Retrieve the authenticated student's private aptitude analytics, weak topics, and history."""
    permission_classes = [permissions.IsAuthenticated, IsStudentUser]

    def get(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        summary = get_student_aptitude_summary(profile)
        return Response(summary, status=status.HTTP_200_OK)


class AptitudeStartView(APIView):
    """Assemble and start a timed aptitude test without leaking answer keys."""
    permission_classes = [permissions.IsAuthenticated, IsStudentUser]

    def post(self, request):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = AptitudeStartInputSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {'error': 'Invalid aptitude test configuration.', 'details': serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = serializer.validated_data
        try:
            attempt = start_aptitude_attempt(
                profile,
                mode=data['mode'],
                categories=data['categories'],
                difficulty=data['difficulty'],
                question_count=data['question_count'],
                target_topics=data.get('target_topics'),
            )
            return Response(build_attempt_detail_payload(attempt), status=status.HTTP_201_CREATED)
        except AptitudeServiceError as exc:
            return Response({'error': exc.message}, status=exc.status_code)
        except Exception:
            logger.exception('Unexpected error starting aptitude attempt for student_id=%s', profile.id)
            return Response(
                {'error': 'Unable to start aptitude test right now. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class AptitudeAttemptSubmitView(APIView):
    """Grade an owned in-progress aptitude test strictly on the backend and compute improvement advice."""
    permission_classes = [permissions.IsAuthenticated, IsStudentUser]

    def post(self, request, pk):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        attempt = get_object_or_404(AptitudeTestAttempt, pk=pk, student=profile)
        serializer = AptitudeSubmitInputSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {'error': 'Invalid answer submission payload.', 'details': serializer.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            completed = submit_aptitude_attempt(
                attempt,
                submitted_answers=serializer.validated_data.get('answers', {}),
                duration_seconds=serializer.validated_data.get('duration_seconds', 0),
            )
            return Response(build_attempt_detail_payload(completed), status=status.HTTP_200_OK)
        except AptitudeServiceError as exc:
            return Response({'error': exc.message}, status=exc.status_code)
        except Exception:
            logger.exception('Unexpected error submitting aptitude attempt_id=%s student_id=%s', pk, profile.id)
            return Response(
                {'error': 'Unable to submit aptitude test right now. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class AptitudeAttemptDetailView(APIView):
    """Retrieve a single owned aptitude test attempt (solutions included only after completion)."""
    permission_classes = [permissions.IsAuthenticated, IsStudentUser]

    def get(self, request, pk):
        profile = get_student_profile(request.user)
        if not profile:
            return Response({'error': 'Student profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        attempt = get_object_or_404(AptitudeTestAttempt, pk=pk, student=profile)
        return Response(build_attempt_detail_payload(attempt), status=status.HTTP_200_OK)

