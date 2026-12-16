from django.db import models
from django.db.models import Q
from django.conf import settings
from institutions.models import Institution
from master_data.models import Program, Branch, QualificationType, EmploymentType


class StudentProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='student_profile'
    )
    institution = models.ForeignKey(
        Institution,
        on_delete=models.CASCADE,
        related_name='students'
    )
    register_number = models.CharField(max_length=50, unique=True)
    first_name = models.CharField(max_length=100)
    middle_name = models.CharField(max_length=100, blank=True)
    last_name = models.CharField(max_length=100)
    gender = models.CharField(max_length=20)
    date_of_birth = models.DateField()
    blood_group = models.CharField(max_length=10)
    profile_photo = models.ImageField(upload_to='student_photos/', blank=True, null=True)
    profile_completion = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['first_name', 'last_name']

    def __str__(self):
        full_name = f"{self.first_name} {self.middle_name} {self.last_name}".replace("  ", " ").strip()
        return f"{full_name} ({self.register_number})"


class StudentContact(models.Model):
    student = models.OneToOneField(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name='contact'
    )
    primary_email = models.EmailField()
    personal_email = models.EmailField()
    mobile_number = models.CharField(max_length=20)
    country = models.CharField(max_length=100, default='India')
    state = models.CharField(max_length=100)
    district = models.CharField(max_length=100)
    city = models.CharField(max_length=100)
    pincode = models.CharField(max_length=10)
    permanent_address = models.TextField()

    def __str__(self):
        return f"Contact for {self.student}"


class StudentCurrentEducation(models.Model):
    student = models.OneToOneField(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name='current_education'
    )
    program = models.ForeignKey(Program, on_delete=models.RESTRICT, related_name='student_educations')
    branch = models.ForeignKey(Branch, on_delete=models.RESTRICT, related_name='student_educations')
    field_of_study = models.CharField(max_length=150)
    start_date = models.DateField()
    end_date = models.DateField()
    batch = models.CharField(max_length=50)
    semester = models.CharField(max_length=20)
    cgpa = models.DecimalField(max_digits=4, decimal_places=2)
    active_backlogs = models.PositiveIntegerField(default=0)

    def __str__(self):
        return f"Current Education ({self.program.name}) - {self.student}"


class StudentPreviousEducation(models.Model):
    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name='previous_educations'
    )
    qualification_type = models.ForeignKey(QualificationType, on_delete=models.RESTRICT)
    institution_name = models.CharField(max_length=255)
    board_or_university = models.CharField(max_length=255)
    year_of_passing = models.PositiveIntegerField()
    percentage = models.DecimalField(max_digits=5, decimal_places=2)

    class Meta:
        ordering = ['-year_of_passing']

    def __str__(self):
        return f"{self.qualification_type.name} - {self.student}"


class StudentExperience(models.Model):
    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name='experiences'
    )
    company_name = models.CharField(max_length=255)
    designation = models.CharField(max_length=150)
    employment_type = models.ForeignKey(EmploymentType, on_delete=models.RESTRICT)
    location = models.CharField(max_length=150)
    start_date = models.DateField()
    end_date = models.DateField(blank=True, null=True)
    description = models.TextField(blank=True)
    skills = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ['-start_date']

    def __str__(self):
        return f"{self.designation} at {self.company_name} - {self.student}"


class StudentDocument(models.Model):
    student = models.OneToOneField(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name='documents'
    )
    resume = models.FileField(upload_to='student_documents/resumes/', blank=True, null=True)
    class10_certificate = models.FileField(upload_to='student_documents/class10/', blank=True, null=True)
    class12_certificate = models.FileField(upload_to='student_documents/class12/', blank=True, null=True)
    degree_marksheet = models.FileField(upload_to='student_documents/degree/', blank=True, null=True)
    uploaded_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Documents - {self.student}"


class ResumeAnalysis(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        COMPLETED = 'completed', 'Completed'
        FAILED = 'failed', 'Failed'

    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name='resume_analyses'
    )
    document = models.ForeignKey(
        StudentDocument,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='analyses'
    )
    resume_file_name = models.CharField(max_length=255)
    resume_hash = models.CharField(max_length=64, db_index=True)
    resume_uploaded_at = models.DateTimeField(null=True, blank=True)
    overall_score = models.PositiveSmallIntegerField(default=0)
    category_scores = models.JSONField(default=dict)
    extracted_data = models.JSONField(default=dict)
    strengths = models.JSONField(default=list)
    weaknesses = models.JSONField(default=list)
    improvement_suggestions = models.JSONField(default=list)
    is_fresher = models.BooleanField(default=False)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True
    )
    error_message = models.TextField(blank=True)
    model_name = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['student', 'resume_hash'],
                condition=Q(status='pending'),
                name='uniq_pending_resume_analysis_per_version',
            )
        ]

    def __str__(self):
        return f"ResumeAnalysis ({self.overall_score}/100, {self.status}) - {self.student}"


class StudentResumeProfile(models.Model):
    """Stores ATS-specific resume sections (links, summary, categorized skills, projects, achievements)."""
    student = models.OneToOneField(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name='resume_profile'
    )
    linkedin_url = models.CharField(max_length=255, blank=True)
    github_url = models.CharField(max_length=255, blank=True)
    portfolio_url = models.CharField(max_length=255, blank=True)
    professional_summary = models.TextField(blank=True)
    technical_skills = models.JSONField(default=list, blank=True)
    projects = models.JSONField(default=list, blank=True)
    certifications_achievements = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"ATS Resume Profile - {self.student}"


class SkillMatchAnalysis(models.Model):
    """Persists explainable skill-gap matching results per student and job/reference role."""

    class MatchStatus(models.TextChoices):
        COMPLETED = 'completed', 'Completed'
        INSUFFICIENT_REQUIREMENTS = 'insufficient_requirements', 'Insufficient Requirements'
        INCOMPLETE_PROFILE = 'incomplete_profile', 'Incomplete Profile'

    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name='skill_match_analyses'
    )
    job = models.ForeignKey(
        'jobs.Job',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='skill_matches'
    )
    public_job = models.ForeignKey(
        'jobs.PublicReferenceJob',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='skill_matches'
    )
    student_fingerprint = models.CharField(max_length=64, db_index=True)
    job_fingerprint = models.CharField(max_length=64, db_index=True)
    match_status = models.CharField(
        max_length=40,
        choices=MatchStatus.choices,
        default=MatchStatus.COMPLETED,
    )
    overall_match_percentage = models.FloatField(null=True, blank=True)
    required_match_percentage = models.FloatField(null=True, blank=True)
    preferred_match_percentage = models.FloatField(null=True, blank=True)
    text_similarity_score = models.FloatField(default=0.0)
    matched_required_skills = models.JSONField(default=list, blank=True)
    missing_required_skills = models.JSONField(default=list, blank=True)
    matched_preferred_skills = models.JSONField(default=list, blank=True)
    missing_preferred_skills = models.JSONField(default=list, blank=True)
    identified_student_skills = models.JSONField(default=list, blank=True)
    recommendations = models.JSONField(default=list, blank=True)
    explanation = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']
        constraints = [
            models.UniqueConstraint(
                fields=['student', 'job'],
                condition=Q(job__isnull=False),
                name='uniq_skill_match_student_job',
            ),
            models.UniqueConstraint(
                fields=['student', 'public_job'],
                condition=Q(public_job__isnull=False),
                name='uniq_skill_match_student_public_job',
            ),
        ]

    def __str__(self):
        target = self.job or self.public_job
        return f"SkillMatch ({self.match_status}) - {self.student} -> {target}"


class FallbackInterviewQuestion(models.Model):
    """Curated PostgreSQL fallback question bank used when Gemini is unavailable."""

    class Category(models.TextChoices):
        TECHNICAL = 'Technical', 'Technical'
        PROJECT = 'Project-Based', 'Project-Based'
        HR = 'HR', 'HR'
        BEHAVIOURAL = 'Behavioural', 'Behavioural'

    class Difficulty(models.TextChoices):
        EASY = 'Easy', 'Easy'
        MEDIUM = 'Medium', 'Medium'
        HARD = 'Hard', 'Hard'

    question_text = models.TextField(unique=True)
    category = models.CharField(max_length=25, choices=Category.choices, db_index=True)
    difficulty = models.CharField(max_length=15, choices=Difficulty.choices, db_index=True)
    related_skill = models.CharField(max_length=100, blank=True, db_index=True)
    target_role = models.CharField(max_length=120, blank=True, default='General', db_index=True)
    context_hint = models.CharField(max_length=300, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['category', 'difficulty', 'id']

    def __str__(self):
        return f"[{self.category}/{self.difficulty}] {self.question_text[:60]}"


class InterviewPrepSession(models.Model):
    """Persisted interview preparation question set owned by a single student."""

    class GenerationSource(models.TextChoices):
        GEMINI = 'gemini', 'Gemini AI'
        FALLBACK = 'fallback', 'Fallback Question Bank'

    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name='interview_prep_sessions'
    )
    job = models.ForeignKey(
        'jobs.Job',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='interview_prep_sessions'
    )
    public_job = models.ForeignKey(
        'jobs.PublicReferenceJob',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='interview_prep_sessions'
    )
    selected_job_role = models.CharField(max_length=255)
    categories = models.JSONField(default=list)
    difficulty = models.CharField(max_length=15)
    question_count = models.PositiveSmallIntegerField(default=5)
    questions = models.JSONField(default=list)
    generation_source = models.CharField(
        max_length=20,
        choices=GenerationSource.choices,
        default=GenerationSource.GEMINI
    )
    fallback_reason = models.CharField(max_length=300, blank=True)
    model_name = models.CharField(max_length=100, blank=True)
    personalisation_summary = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"InterviewPrep ({self.selected_job_role}, {self.generation_source}) - {self.student}"


class AptitudeQuestion(models.Model):
    """Curated, verified MCQ bank for student aptitude practice and assessment."""

    class Category(models.TextChoices):
        QUANTITATIVE = 'Quantitative', 'Quantitative'
        LOGICAL = 'Logical', 'Logical'
        VERBAL = 'Verbal', 'Verbal'
        TECHNICAL = 'Technical', 'Technical'

    class Difficulty(models.TextChoices):
        EASY = 'Easy', 'Easy'
        MEDIUM = 'Medium', 'Medium'
        HARD = 'Hard', 'Hard'

    class OptionChoice(models.TextChoices):
        A = 'A', 'A'
        B = 'B', 'B'
        C = 'C', 'C'
        D = 'D', 'D'

    question_text = models.TextField(unique=True)
    category = models.CharField(max_length=25, choices=Category.choices, db_index=True)
    topic = models.CharField(max_length=80, db_index=True)
    difficulty = models.CharField(max_length=15, choices=Difficulty.choices, db_index=True)
    option_a = models.CharField(max_length=400)
    option_b = models.CharField(max_length=400)
    option_c = models.CharField(max_length=400)
    option_d = models.CharField(max_length=400)
    correct_option = models.CharField(max_length=1, choices=OptionChoice.choices)
    explanation = models.TextField()
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['category', 'topic', 'difficulty', 'id']

    def __str__(self):
        return f"[{self.category}/{self.topic}/{self.difficulty}] {self.question_text[:60]}"


class AptitudeTestAttempt(models.Model):
    """Persisted aptitude practice test attempt, score breakdown, and weak-area plan."""

    class Mode(models.TextChoices):
        PRACTICE = 'practice', 'Practice Test'
        WEAK_TOPICS = 'weak_topics', 'Weak Topics Drill'
        MOCK = 'mock', 'Full Mock Test'

    class Status(models.TextChoices):
        IN_PROGRESS = 'in_progress', 'In Progress'
        COMPLETED = 'completed', 'Completed'

    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name='aptitude_attempts'
    )
    mode = models.CharField(max_length=20, choices=Mode.choices, default=Mode.PRACTICE)
    selected_categories = models.JSONField(default=list)
    target_topics = models.JSONField(default=list, blank=True)
    difficulty = models.CharField(max_length=15, default='Mixed')
    question_count = models.PositiveSmallIntegerField(default=10)
    time_limit_seconds = models.PositiveIntegerField(default=900)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.IN_PROGRESS,
        db_index=True,
    )
    question_ids = models.JSONField(default=list)
    answers = models.JSONField(default=dict, blank=True)
    score_obtained = models.PositiveSmallIntegerField(default=0)
    total_questions = models.PositiveSmallIntegerField(default=0)
    accuracy_percentage = models.FloatField(default=0.0)
    topic_breakdown = models.JSONField(default=list, blank=True)
    weak_topics = models.JSONField(default=list, blank=True)
    improvement_plan = models.JSONField(default=list, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    duration_seconds = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['-started_at']

    def __str__(self):
        return f"AptitudeAttempt ({self.status}, {self.accuracy_percentage}%) - {self.student}"
