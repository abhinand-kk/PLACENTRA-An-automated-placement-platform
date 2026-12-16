from rest_framework import serializers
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
from .resume_scorer import ANALYSIS_DISCLAIMER
from master_data.serializers import ProgramSerializer, BranchSerializer, QualificationTypeSerializer, EmploymentTypeSerializer


class StudentContactSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentContact
        fields = (
            'id', 'student', 'primary_email', 'personal_email', 'mobile_number',
            'country', 'state', 'district', 'city', 'pincode', 'permanent_address'
        )
        read_only_fields = ('id', 'student')

    def validate_mobile_number(self, value):
        from common.validators import validate_mobile_number
        country = 'India'
        if hasattr(self, 'initial_data') and isinstance(self.initial_data, dict):
            country = self.initial_data.get('country') or 'India'
        elif self.instance and hasattr(self.instance, 'country') and self.instance.country:
            country = self.instance.country
        return validate_mobile_number(value, country)

    def validate(self, attrs):
        state = attrs.get('state') or (self.instance.state if self.instance else None)
        district = attrs.get('district') or (self.instance.district if self.instance else None)

        STATE_DISTRICT_MAP = {
            "Kerala": [
                "Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam",
                "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta",
                "Thiruvananthapuram", "Thrissur", "Wayanad"
            ],
            "Tamil Nadu": [
                "Ariyalur", "Chengalpattu", "Chennai", "Coimbatore", "Cuddalore",
                "Dharmapuri", "Dindigul", "Erode", "Kanchipuram", "Kanyakumari",
                "Karur", "Krishnagiri", "Madurai", "Mayiladuthurai", "Nagapattinam",
                "Namakkal", "Nilgiris", "Perambalur", "Pudukkottai", "Ramanathapuram",
                "Ranipet", "Salem", "Sivaganga", "Tenkasi", "Thanjavur", "Theni",
                "Thoothukudi", "Tiruchirappalli", "Tirunelveli", "Tirupathur",
                "Tiruppur", "Tiruvallur", "Tiruvannamalai", "Tiruvarur", "Vellore",
                "Viluppuram", "Virudhunagar"
            ],
            "Karnataka": [
                "Bagalkot", "Ballari", "Belagavi", "Bengaluru Rural", "Bengaluru Urban",
                "Bidar", "Chamarajanagar", "Chikkaballapur", "Chikkamagaluru",
                "Chitradurga", "Dakshina Kannada", "Davanagere", "Dharwad", "Gadag",
                "Hassan", "Haveri", "Kalaburagi", "Kodagu", "Kolar", "Koppal",
                "Mandya", "Mysore", "Raichur", "Ramanagara", "Shivamogga", "Tumakuru",
                "Udupi", "Uttara Kannada", "Vijayanagara", "Vijayapura", "Yadgir"
            ],
            "Maharashtra": [
                "Ahmednagar", "Akola", "Amravati", "Beed", "Bhandara", "Buldhana",
                "Chandrapur", "Chhatrapati Sambhaji Nagar", "Dharashiv", "Dhule",
                "Gadchiroli", "Gondia", "Hingoli", "Jalgaon", "Jalna", "Kolhapur",
                "Latur", "Mumbai City", "Mumbai Suburban", "Nagpur", "Nanded",
                "Nandurbar", "Nashik", "Palghar", "Parbhani", "Pune", "Raigad",
                "Ratnagiri", "Sangli", "Satara", "Sindhudurg", "Solapur", "Thane",
                "Wardha", "Washim", "Yavatmal"
            ]
        }

        if state and district and state in STATE_DISTRICT_MAP:
            allowed_districts = STATE_DISTRICT_MAP[state]
            if district not in allowed_districts:
                raise serializers.ValidationError({
                    "district": f"District '{district}' is invalid for state '{state}'."
                })
        return attrs


class StudentCurrentEducationSerializer(serializers.ModelSerializer):
    program_detail = ProgramSerializer(source='program', read_only=True)
    branch_detail = BranchSerializer(source='branch', read_only=True)

    class Meta:
        model = StudentCurrentEducation
        fields = (
            'id', 'student', 'program', 'program_detail', 'branch', 'branch_detail',
            'field_of_study', 'start_date', 'end_date', 'batch', 'semester',
            'cgpa', 'active_backlogs'
        )
        read_only_fields = ('id', 'student')

    def validate_cgpa(self, value):
        if value < 0 or value > 10.0:
            raise serializers.ValidationError("CGPA must be between 0.0 and 10.0.")
        return value


class StudentPreviousEducationSerializer(serializers.ModelSerializer):
    qualification_type_detail = QualificationTypeSerializer(source='qualification_type', read_only=True)

    class Meta:
        model = StudentPreviousEducation
        fields = (
            'id', 'student', 'qualification_type', 'qualification_type_detail',
            'institution_name', 'board_or_university', 'year_of_passing', 'percentage'
        )
        read_only_fields = ('id', 'student')

    def validate_percentage(self, value):
        if value < 0 or value > 100.0:
            raise serializers.ValidationError("Percentage must be between 0.0 and 100.0.")
        return value


class StudentExperienceSerializer(serializers.ModelSerializer):
    employment_type_detail = EmploymentTypeSerializer(source='employment_type', read_only=True)
    skills = serializers.ListField(
        child=serializers.CharField(max_length=100),
        required=False,
        default=list
    )

    class Meta:
        model = StudentExperience
        fields = (
            'id', 'student', 'company_name', 'designation', 'employment_type',
            'employment_type_detail', 'location', 'start_date', 'end_date',
            'description', 'skills'
        )
        read_only_fields = ('id', 'student')

    def to_internal_value(self, data):
        if hasattr(data, 'copy'):
            data = data.copy()
        elif isinstance(data, dict):
            data = dict(data)
        else:
            return super().to_internal_value(data)

        # Map camelCase and alias field names
        if 'company' in data and 'company_name' not in data:
            data['company_name'] = data['company']
        if 'companyName' in data and 'company_name' not in data:
            data['company_name'] = data['companyName']
        if 'jobTitle' in data and 'designation' not in data:
            data['designation'] = data['jobTitle']
        if 'startDate' in data and 'start_date' not in data:
            data['start_date'] = data['startDate']
        if 'endDate' in data and 'end_date' not in data:
            data['end_date'] = data['endDate']
        if data.get('isCurrent') or data.get('is_current'):
            data['end_date'] = None
        if 'type' in data and 'employment_type' not in data:
            data['employment_type'] = data['type']
        if 'employmentType' in data and 'employment_type' not in data:
            data['employment_type'] = data['employmentType']

        # Allow employment_type as string name (e.g. 'Internship', 'Full-Time')
        emp_type_val = data.get('employment_type')
        if emp_type_val and isinstance(emp_type_val, str) and not emp_type_val.isdigit():
            from master_data.models import EmploymentType
            emp_obj, _ = EmploymentType.objects.get_or_create(name=emp_type_val.strip())
            data['employment_type'] = emp_obj.id

        return super().to_internal_value(data)

    def validate_skills(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("Skills must be a list of strings.")
        cleaned = []
        seen = set()
        for item in value:
            if not isinstance(item, str):
                continue
            trimmed = item.strip()
            if not trimmed:
                continue
            lower = trimmed.lower()
            if lower not in seen:
                seen.add(lower)
                cleaned.append(trimmed)
        return cleaned

    def validate(self, attrs):
        start_date = attrs.get('start_date')
        end_date = attrs.get('end_date')
        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({"end_date": "End date cannot be prior to start date."})
        return attrs


class StudentDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentDocument
        fields = (
            'id', 'student', 'resume', 'class10_certificate',
            'class12_certificate', 'degree_marksheet', 'uploaded_at'
        )
        read_only_fields = ('id', 'student', 'uploaded_at')


from institutions.serializers import InstitutionSerializer


class StudentProfileSerializer(serializers.ModelSerializer):
    institution_detail = InstitutionSerializer(source='institution', read_only=True)
    contact = StudentContactSerializer(read_only=True)
    current_education = StudentCurrentEducationSerializer(read_only=True)
    previous_educations = StudentPreviousEducationSerializer(many=True, read_only=True)
    experiences = StudentExperienceSerializer(many=True, read_only=True)
    documents = StudentDocumentSerializer(read_only=True)
    profile_photo = serializers.SerializerMethodField()

    class Meta:
        model = StudentProfile
        fields = (
            'id', 'user', 'institution', 'institution_detail', 'register_number', 'first_name',
            'middle_name', 'last_name', 'gender', 'date_of_birth', 'blood_group',
            'profile_photo', 'profile_completion', 'contact', 'current_education',
            'previous_educations', 'experiences', 'documents', 'created_at', 'updated_at'
        )
        read_only_fields = ('id', 'user', 'profile_completion', 'created_at', 'updated_at')

    def get_profile_photo(self, obj):
        if not obj.profile_photo:
            return None
        try:
            url = obj.profile_photo.url
        except Exception:
            return None
        request = self.context.get('request')
        if request is not None:
            return request.build_absolute_uri(url)
        return url


class ResumeAnalysisSerializer(serializers.ModelSerializer):
    disclaimer = serializers.SerializerMethodField()

    class Meta:
        model = ResumeAnalysis
        fields = (
            'id',
            'resume_file_name',
            'resume_hash',
            'resume_uploaded_at',
            'overall_score',
            'category_scores',
            'extracted_data',
            'strengths',
            'weaknesses',
            'improvement_suggestions',
            'is_fresher',
            'status',
            'model_name',
            'disclaimer',
            'created_at',
            'updated_at',
        )
        read_only_fields = fields

    def get_disclaimer(self, obj):
        return ANALYSIS_DISCLAIMER


class StudentResumeProfileSerializer(serializers.ModelSerializer):
    """Validates and normalizes editable ATS resume builder sections."""
    linkedin_url = serializers.CharField(max_length=255, required=False, allow_blank=True)
    github_url = serializers.CharField(max_length=255, required=False, allow_blank=True)
    portfolio_url = serializers.CharField(max_length=255, required=False, allow_blank=True)
    professional_summary = serializers.CharField(required=False, allow_blank=True)
    technical_skills = serializers.ListField(required=False, default=list)
    projects = serializers.ListField(required=False, default=list)
    certifications_achievements = serializers.ListField(
        child=serializers.CharField(max_length=500, allow_blank=True),
        required=False,
        default=list,
    )

    class Meta:
        model = StudentResumeProfile
        fields = (
            'id',
            'student',
            'linkedin_url',
            'github_url',
            'portfolio_url',
            'professional_summary',
            'technical_skills',
            'projects',
            'certifications_achievements',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'student', 'created_at', 'updated_at')

    @staticmethod
    def _clean_profile_link(value):
        cleaned = (value or '').strip()
        if not cleaned:
            return ''
        lower = cleaned.lower()
        if lower.startswith(('javascript:', 'data:', 'vbscript:')):
            raise serializers.ValidationError("Please enter a valid profile URL.")
        return cleaned

    def validate_linkedin_url(self, value):
        return self._clean_profile_link(value)

    def validate_github_url(self, value):
        return self._clean_profile_link(value)

    def validate_portfolio_url(self, value):
        return self._clean_profile_link(value)

    def validate_professional_summary(self, value):
        cleaned = (value or '').strip()
        if len(cleaned) > 2000:
            raise serializers.ValidationError("Professional summary must be 2000 characters or fewer.")
        return cleaned

    def validate_technical_skills(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("Technical skills must be a list of categories.")
        normalized = []
        for entry in value:
            if not isinstance(entry, dict):
                continue
            category = str(entry.get('category') or '').strip()
            raw_items = entry.get('items', [])
            if isinstance(raw_items, str):
                items_list = [part.strip() for part in raw_items.split(',') if part.strip()]
            elif isinstance(raw_items, list):
                items_list = [str(part).strip() for part in raw_items if str(part).strip()]
            else:
                items_list = []
            if not items_list:
                continue
            normalized.append({
                'category': category or 'Technical Skills',
                'items': items_list[:30],
            })
        return normalized

    def validate_projects(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("Projects must be a list of project entries.")
        normalized = []
        for entry in value:
            if not isinstance(entry, dict):
                continue
            title = str(entry.get('title') or '').strip()
            tech_stack = str(entry.get('tech_stack') or '').strip()
            raw_bullets = entry.get('bullets')
            if isinstance(raw_bullets, list):
                bullets = [str(line).strip().lstrip('•-* ').strip() for line in raw_bullets if str(line).strip()]
            elif isinstance(raw_bullets, str):
                bullets = [line.strip().lstrip('•-* ').strip() for line in raw_bullets.splitlines() if line.strip()]
            else:
                desc = str(entry.get('description') or '').strip()
                bullets = [line.strip().lstrip('•-* ').strip() for line in desc.splitlines() if line.strip()]
            if not title:
                continue
            normalized.append({
                'title': title[:220],
                'tech_stack': tech_stack[:250],
                'bullets': bullets[:10],
            })
        return normalized

    def validate_certifications_achievements(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("Certifications and achievements must be a list of strings.")
        cleaned = []
        for item in value:
            text = str(item or '').strip().lstrip('•-* ').strip()
            if text:
                cleaned.append(text[:500])
        return cleaned[:25]


class SkillMatchAnalysisSerializer(serializers.ModelSerializer):
    """Serializes persisted explainable skill-gap analysis without exposing private resume URLs."""
    job_title = serializers.SerializerMethodField()
    company_name = serializers.SerializerMethodField()

    class Meta:
        model = SkillMatchAnalysis
        fields = (
            'id',
            'job',
            'public_job',
            'job_title',
            'company_name',
            'match_status',
            'overall_match_percentage',
            'required_match_percentage',
            'preferred_match_percentage',
            'text_similarity_score',
            'matched_required_skills',
            'missing_required_skills',
            'matched_preferred_skills',
            'missing_preferred_skills',
            'identified_student_skills',
            'recommendations',
            'explanation',
            'created_at',
            'updated_at',
        )
        read_only_fields = fields

    def get_job_title(self, obj):
        if obj.job:
            return obj.job.job_title
        if obj.public_job:
            return obj.public_job.job_title
        return ''

    def get_company_name(self, obj):
        if obj.job and getattr(obj.job, 'recruiter', None):
            return obj.job.recruiter.company_name
        if obj.public_job:
            return obj.public_job.company_name
        return ''


class InterviewPrepGenerateInputSerializer(serializers.Serializer):
    """Validates student configuration for Interview Question Generator requests."""
    job_id = serializers.IntegerField(required=False, allow_null=True)
    public_job_id = serializers.IntegerField(required=False, allow_null=True)
    job_role = serializers.CharField(required=False, allow_blank=True, max_length=150)
    categories = serializers.ListField(
        child=serializers.ChoiceField(choices=('Technical', 'Project-Based', 'HR', 'Behavioural')),
        allow_empty=False,
    )
    difficulty = serializers.ChoiceField(
        choices=('Easy', 'Medium', 'Hard'),
        default='Medium',
    )
    question_count = serializers.IntegerField(min_value=1, max_value=15, default=8)

    def validate_categories(self, value):
        deduped = []
        seen = set()
        for cat in value:
            if cat not in seen:
                seen.add(cat)
                deduped.append(cat)
        if not deduped:
            raise serializers.ValidationError('Select at least one interview question category.')
        return deduped

    def validate(self, attrs):
        job_id = attrs.get('job_id')
        public_job_id = attrs.get('public_job_id')
        job_role = (attrs.get('job_role') or '').strip()

        if job_id is not None and public_job_id is not None:
            raise serializers.ValidationError('Provide either a job posting or a reference job, not both.')
        if job_id is None and public_job_id is None and len(job_role) < 2:
            raise serializers.ValidationError({
                'job_role': 'Select an existing job or enter a target job role (at least 2 characters).'
            })
        attrs['job_role'] = job_role
        return attrs


class InterviewPrepSessionSerializer(serializers.ModelSerializer):
    """Serializes generated interview preparation sessions cleanly without student PII."""
    generation_timestamp = serializers.DateTimeField(source='created_at', read_only=True)
    selected_job_reference = serializers.SerializerMethodField()

    class Meta:
        model = InterviewPrepSession
        fields = (
            'id',
            'job',
            'public_job',
            'selected_job_role',
            'selected_job_reference',
            'categories',
            'difficulty',
            'question_count',
            'generation_source',
            'fallback_reason',
            'model_name',
            'personalisation_summary',
            'questions',
            'generation_timestamp',
            'created_at',
        )
        read_only_fields = fields

    def get_selected_job_reference(self, obj):
        if obj.job:
            return {
                'type': 'campus_placement',
                'id': obj.job.id,
                'job_title': obj.job.job_title,
                'company_name': obj.job.recruiter.company_name if getattr(obj.job, 'recruiter', None) else '',
            }
        if obj.public_job:
            return {
                'type': 'verified_reference',
                'id': obj.public_job.id,
                'job_title': obj.public_job.job_title,
                'company_name': obj.public_job.company_name,
            }
        return None


class AptitudeStartInputSerializer(serializers.Serializer):
    """Validates student configuration when starting an aptitude practice test."""
    mode = serializers.ChoiceField(choices=('practice', 'weak_topics', 'mock'), default='practice')
    categories = serializers.ListField(
        child=serializers.ChoiceField(choices=('Quantitative', 'Logical', 'Verbal', 'Technical')),
        required=False,
        default=lambda: ['Quantitative', 'Logical', 'Verbal', 'Technical'],
    )
    difficulty = serializers.ChoiceField(choices=('Easy', 'Medium', 'Hard', 'Mixed'), default='Mixed')
    question_count = serializers.IntegerField(min_value=1, max_value=20, default=10)
    target_topics = serializers.ListField(
        child=serializers.CharField(max_length=80),
        required=False,
        default=list,
    )

    def validate_categories(self, value):
        deduped = []
        seen = set()
        for item in value:
            if item not in seen:
                seen.add(item)
                deduped.append(item)
        if not deduped:
            raise serializers.ValidationError('Select at least one aptitude category.')
        return deduped


class AptitudeSubmitInputSerializer(serializers.Serializer):
    """Validates submitted MCQ answers and elapsed duration for server-side grading."""
    answers = serializers.DictField(
        child=serializers.CharField(allow_blank=True, max_length=5),
        required=False,
        default=dict,
    )
    duration_seconds = serializers.IntegerField(min_value=0, max_value=7200, default=0)
