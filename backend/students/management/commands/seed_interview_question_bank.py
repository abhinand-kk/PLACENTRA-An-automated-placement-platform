"""
Idempotent management command to seed the curated FallbackInterviewQuestion bank.
Safe to rerun repeatedly; updates existing prompts by exact `question_text` without
affecting student records or other tables.
"""

from django.core.management.base import BaseCommand
from django.db import transaction

from students.models import FallbackInterviewQuestion


FALLBACK_QUESTIONS = [
    # --- TECHNICAL: EASY ---
    {
        'category': 'Technical',
        'difficulty': 'Easy',
        'related_skill': 'Python',
        'target_role': 'Software Engineer',
        'question_text': 'What are the key differences between a list, a tuple, and a set in Python, and when would you choose each?',
        'context_hint': 'Assesses foundational Python data-structure selection for clean backend code.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Easy',
        'related_skill': 'SQL',
        'target_role': 'Backend Developer',
        'question_text': 'Explain the difference between INNER JOIN, LEFT JOIN, and GROUP BY in SQL with a student-placement table example.',
        'context_hint': 'Evaluates core relational query fundamentals needed across enterprise roles.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Easy',
        'related_skill': 'JavaScript',
        'target_role': 'Frontend Developer',
        'question_text': 'What is the difference between let, const, and var in JavaScript, and how does block scoping work?',
        'context_hint': 'Tests essential modern ES6+ JavaScript syntax understanding.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Easy',
        'related_skill': 'React',
        'target_role': 'Frontend Developer',
        'question_text': 'How do props and component state differ in React, and when does a component re-render?',
        'context_hint': 'Covers fundamental React component data flow.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Easy',
        'related_skill': 'Git',
        'target_role': 'General',
        'question_text': 'Explain the purpose of branching in Git and the difference between git pull and git fetch.',
        'context_hint': 'Checks day-to-day collaborative version control readiness.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Easy',
        'related_skill': 'OOP',
        'target_role': 'Software Engineer',
        'question_text': 'Describe the four pillars of Object-Oriented Programming with a brief real-world software example.',
        'context_hint': 'Core foundation expected across Java, Python, and C++ fresher interviews.',
    },
    # --- TECHNICAL: MEDIUM ---
    {
        'category': 'Technical',
        'difficulty': 'Medium',
        'related_skill': 'Django REST Framework',
        'target_role': 'Backend Developer',
        'question_text': 'How do serializers, permission classes, and viewsets work together in Django REST Framework to protect an API endpoint?',
        'context_hint': 'Evaluates practical API validation and access-control architecture.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Medium',
        'related_skill': 'PostgreSQL',
        'target_role': 'Backend Developer',
        'question_text': 'When would you add a database index in PostgreSQL, and what trade-offs exist between read speed and write overhead?',
        'context_hint': 'Tests applied relational database performance awareness.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Medium',
        'related_skill': 'React',
        'target_role': 'Full-Stack Developer',
        'question_text': 'How do useEffect dependency arrays work in React, and how do you prevent redundant API requests or stale closures?',
        'context_hint': 'Checks real-world frontend hook debugging and lifecycle control.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Medium',
        'related_skill': 'JWT Authentication',
        'target_role': 'Full-Stack Developer',
        'question_text': 'Compare session-based authentication and JWT authentication for a decoupled React and REST API application.',
        'context_hint': 'Relevant for modern web applications using stateless token auth.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Medium',
        'related_skill': 'Docker',
        'target_role': 'Cloud / DevOps',
        'question_text': 'What problem does Docker solve across development and production environments, and how do layers in a Dockerfile affect build caching?',
        'context_hint': 'Evaluates containerization fundamentals.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Medium',
        'related_skill': 'Data Structures & Algorithms',
        'target_role': 'Software Engineer',
        'question_text': 'How would you detect a cycle in a singly linked list or graph, and what are the time and space complexities of your approach?',
        'context_hint': 'Classic medium problem-solving check for campus technical rounds.',
    },
    # --- TECHNICAL: HARD ---
    {
        'category': 'Technical',
        'difficulty': 'Hard',
        'related_skill': 'Django',
        'target_role': 'Backend Developer',
        'question_text': 'How do you identify and resolve N+1 query bottlenecks in a high-traffic ORM application using select_related, prefetch_related, and query profiling?',
        'context_hint': 'Probes deep backend performance tuning and ORM execution knowledge.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Hard',
        'related_skill': 'PostgreSQL',
        'target_role': 'Software Engineer',
        'question_text': 'How do database isolation levels prevent race conditions such as double-submission or lost updates under concurrent transactions?',
        'context_hint': 'Tests concurrency correctness, locking, and transactional guarantees.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Hard',
        'related_skill': 'REST APIs',
        'target_role': 'Full-Stack Developer',
        'question_text': 'How would you design idempotent API endpoints with rate limiting and graceful retry handling for external third-party integrations?',
        'context_hint': 'Assesses resilient distributed system and API reliability engineering.',
    },
    {
        'category': 'Technical',
        'difficulty': 'Hard',
        'related_skill': 'AWS',
        'target_role': 'Cloud / DevOps',
        'question_text': 'Design a scalable deployment architecture separating stateless web APIs, object storage, and background workers while keeping secrets isolated.',
        'context_hint': 'Evaluates system architecture, security boundaries, and cloud design.',
    },
    # --- PROJECT-BASED ---
    {
        'category': 'Project-Based',
        'difficulty': 'Easy',
        'related_skill': 'Architecture',
        'target_role': 'General',
        'question_text': 'Walk me through the main problem your academic or technical project solves and explain your exact individual contribution.',
        'context_hint': 'Clarifies ownership, problem framing, and role boundaries.',
    },
    {
        'category': 'Project-Based',
        'difficulty': 'Easy',
        'related_skill': 'Tech Stack',
        'target_role': 'General',
        'question_text': 'Why did you choose the specific programming language, framework, or database used in your primary project?',
        'context_hint': 'Tests intentional engineering choices over blind tooling selection.',
    },
    {
        'category': 'Project-Based',
        'difficulty': 'Easy',
        'related_skill': 'Testing',
        'target_role': 'Software Engineer',
        'question_text': 'How did you verify and test that your application worked reliably before submitting or demonstrating it?',
        'context_hint': 'Assesses debugging discipline and quality verification habits.',
    },
    {
        'category': 'Project-Based',
        'difficulty': 'Medium',
        'related_skill': 'Database Design',
        'target_role': 'Backend Developer',
        'question_text': 'Describe how data flows from the user interface to database persistence in one of your projects, including validation and error handling.',
        'context_hint': 'Connects frontend input validation, API endpoints, and database integrity.',
    },
    {
        'category': 'Project-Based',
        'difficulty': 'Medium',
        'related_skill': 'Problem Solving',
        'target_role': 'Software Engineer',
        'question_text': 'What was the toughest technical bug or bottleneck you encountered while building your coursework or project work, and how did you trace and fix it?',
        'context_hint': 'Reveals real troubleshooting methodology and root-cause analysis.',
    },
    {
        'category': 'Project-Based',
        'difficulty': 'Medium',
        'related_skill': 'Security',
        'target_role': 'Full-Stack Developer',
        'question_text': 'How did you handle user authentication, sensitive configuration secrets, or role permissions in your software work?',
        'context_hint': 'Checks practical awareness of application security basics.',
    },
    {
        'category': 'Project-Based',
        'difficulty': 'Hard',
        'related_skill': 'Scalability',
        'target_role': 'Software Engineer',
        'question_text': 'If user traffic on your primary application grew 50x overnight, which component would become the bottleneck first and how would you redesign it?',
        'context_hint': 'Tests architectural foresight, caching, indexing, and scaling trade-offs.',
    },
    {
        'category': 'Project-Based',
        'difficulty': 'Hard',
        'related_skill': 'System Trade-offs',
        'target_role': 'Full-Stack Developer',
        'question_text': 'Looking back at a project or system you built, what major architectural decision would you change today and why?',
        'context_hint': 'Evaluates engineering maturity and ability to critique past trade-offs.',
    },
    # --- HR ---
    {
        'category': 'HR',
        'difficulty': 'Easy',
        'related_skill': 'Communication',
        'target_role': 'General',
        'question_text': 'Introduce yourself briefly, highlighting your academic journey, key technical strengths, and what excites you about this role.',
        'context_hint': 'Standard opening HR prompt for structured, concise self-presentation.',
    },
    {
        'category': 'HR',
        'difficulty': 'Easy',
        'related_skill': 'Self-Awareness',
        'target_role': 'General',
        'question_text': 'What are two strengths you rely on during technical work, and one area you are currently working to improve?',
        'context_hint': 'Evaluates honesty, self-awareness, and growth mindset.',
    },
    {
        'category': 'HR',
        'difficulty': 'Easy',
        'related_skill': 'Career Alignment',
        'target_role': 'General',
        'question_text': 'Why are you interested in starting your career in this role, and what kind of engineering environment helps you perform best?',
        'context_hint': 'Assesses role motivation and cultural alignment.',
    },
    {
        'category': 'HR',
        'difficulty': 'Medium',
        'related_skill': 'Career Goals',
        'target_role': 'General',
        'question_text': 'Where do you hope to grow technically over the next two to three years after graduating?',
        'context_hint': 'Gauges long-term commitment and structured learning ambitions.',
    },
    {
        'category': 'HR',
        'difficulty': 'Medium',
        'related_skill': 'Teamwork',
        'target_role': 'General',
        'question_text': 'What role do you naturally take when working inside a college project team or technical group?',
        'context_hint': 'Explores collaboration style and accountability.',
    },
    {
        'category': 'HR',
        'difficulty': 'Hard',
        'related_skill': 'Adaptability',
        'target_role': 'General',
        'question_text': 'If placed on a team using an unfamiliar technology stack or rotating project domain, how would you ramp up in your first 30 days?',
        'context_hint': 'Tests adaptability common in IT consulting and enterprise graduate cohorts.',
    },
    {
        'category': 'HR',
        'difficulty': 'Hard',
        'related_skill': 'Decision Making',
        'target_role': 'General',
        'question_text': 'Suppose you receive two different project assignments or role offers—what criteria beyond compensation would guide your decision?',
        'context_hint': 'Assesses professional maturity, values, and career prioritization.',
    },
    # --- BEHAVIOURAL ---
    {
        'category': 'Behavioural',
        'difficulty': 'Easy',
        'related_skill': 'Learning Agility',
        'target_role': 'General',
        'question_text': 'Tell me about a time you had to learn a new tool, programming concept, or framework quickly to finish an assignment or project.',
        'context_hint': 'STAR-method prompt evaluating self-directed learning speed.',
    },
    {
        'category': 'Behavioural',
        'difficulty': 'Easy',
        'related_skill': 'Collaboration',
        'target_role': 'General',
        'question_text': 'Describe a situation where you helped a teammate or classmate overcome a blocker during coursework or lab work.',
        'context_hint': 'Looks for teamwork, empathy, and clear communication.',
    },
    {
        'category': 'Behavioural',
        'difficulty': 'Medium',
        'related_skill': 'Time Management',
        'target_role': 'General',
        'question_text': 'Tell me about a time you faced competing academic deadlines and how you prioritized tasks to deliver on time.',
        'context_hint': 'Assesses planning and composure under deadline pressure.',
    },
    {
        'category': 'Behavioural',
        'difficulty': 'Medium',
        'related_skill': 'Conflict Resolution',
        'target_role': 'General',
        'question_text': 'Describe a technical disagreement you had with a teammate on implementation approach and how you reached a shared decision.',
        'context_hint': 'Evaluates constructive communication and ego-free collaboration.',
    },
    {
        'category': 'Behavioural',
        'difficulty': 'Medium',
        'related_skill': 'Ownership',
        'target_role': 'General',
        'question_text': 'Share an example where something you built failed or broke unexpectedly right before a deadline or demo. How did you respond?',
        'context_hint': 'Checks ownership, calm triage, and recovery under pressure.',
    },
    {
        'category': 'Behavioural',
        'difficulty': 'Hard',
        'related_skill': 'Feedback & Growth',
        'target_role': 'General',
        'question_text': 'Tell me about critical feedback you received on your code, design, or presentation—how did you handle it and what changed afterward?',
        'context_hint': 'Tests coachability and willingness to act on feedback.',
    },
    {
        'category': 'Behavioural',
        'difficulty': 'Hard',
        'related_skill': 'Leadership Under Ambiguity',
        'target_role': 'General',
        'question_text': 'Describe a situation where project requirements were unclear or changed mid-way—what steps did you take to clarify scope and keep momentum?',
        'context_hint': 'Probes initiative and structured problem solving in ambiguous environments.',
    },
]


class Command(BaseCommand):
    help = 'Idempotently seed curated fallback interview questions across categories and difficulties.'

    def handle(self, *args, **options):
        created = 0
        updated = 0
        with transaction.atomic():
            for item in FALLBACK_QUESTIONS:
                _, was_created = FallbackInterviewQuestion.objects.update_or_create(
                    question_text=item['question_text'],
                    defaults={
                        'category': item['category'],
                        'difficulty': item['difficulty'],
                        'related_skill': item.get('related_skill', ''),
                        'target_role': item.get('target_role', 'General'),
                        'context_hint': item.get('context_hint', ''),
                        'is_active': True,
                    },
                )
                if was_created:
                    created += 1
                else:
                    updated += 1
        self.stdout.write(
            self.style.SUCCESS(
                f'Fallback interview bank ready: {created} created, {updated} updated (total {len(FALLBACK_QUESTIONS)}).'
            )
        )
