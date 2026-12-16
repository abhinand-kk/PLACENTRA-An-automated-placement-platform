from collections import Counter
import hashlib
import json
import logging
import math
import re
from functools import lru_cache
from typing import Any

from .models import ResumeAnalysis, SkillMatchAnalysis
from .resume_scorer import SmartResumeError, extract_text_from_pdf, read_student_resume_bytes

logger = logging.getLogger('placentra')


# Canonical technology taxonomy: key -> {display, aliases, recommendation}
# Note: Boundary-sensitive short or punctuated tokens (C, C++, C#, .NET, Go, R)
# also use dedicated regex matchers below so false positives are avoided.
SKILL_TAXONOMY: dict[str, dict[str, Any]] = {
    'python': {
        'display': 'Python',
        'aliases': ('python', 'python3'),
        'recommendation': 'Strengthen core Python syntax, data structures, OOP, and standard library scripting.',
    },
    'java': {
        'display': 'Java',
        'aliases': ('java', 'core java', 'j2ee'),
        'recommendation': 'Practice Core Java collections, OOP design, exception handling, and Spring fundamentals.',
    },
    'javascript': {
        'display': 'JavaScript',
        'aliases': ('javascript', 'js', 'ecmascript', 'es6'),
        'recommendation': 'Build fluency in modern ES6+ JavaScript, async/await, DOM APIs, and event handling.',
    },
    'typescript': {
        'display': 'TypeScript',
        'aliases': ('typescript', 'ts'),
        'recommendation': 'Learn TypeScript static typing, interfaces, generics, and integration with React or Node.js.',
    },
    'c': {
        'display': 'C Programming',
        'aliases': ('c programming', 'c language'),
        'recommendation': 'Review C pointers, memory management, arrays, and foundational problem solving.',
    },
    'cpp': {
        'display': 'C++',
        'aliases': ('cpp',),
        'recommendation': 'Practice C++ STL containers, OOP concepts, pointers, and algorithmic problem solving.',
    },
    'csharp': {
        'display': 'C#',
        'aliases': ('c sharp',),
        'recommendation': 'Learn C# object-oriented programming, LINQ, and ASP.NET Core basics.',
    },
    'kotlin': {
        'display': 'Kotlin',
        'aliases': ('kotlin',),
        'recommendation': 'Practice Kotlin coroutines, null safety, and Android/JVM application development.',
    },
    'golang': {
        'display': 'Go',
        'aliases': ('golang', 'go programming', 'go language'),
        'recommendation': 'Learn Go syntax, goroutines, channels, and building lightweight REST services.',
    },
    'rust': {
        'display': 'Rust',
        'aliases': ('rust', 'rustlang'),
        'recommendation': 'Practice Rust ownership, borrowing, error handling, and systems programming basics.',
    },
    'php': {
        'display': 'PHP',
        'aliases': ('php', 'laravel'),
        'recommendation': 'Review server-side PHP fundamentals, database connectivity, and Laravel MVC patterns.',
    },
    'ruby': {
        'display': 'Ruby',
        'aliases': ('ruby', 'ruby on rails', 'rails'),
        'recommendation': 'Learn Ruby scripting and MVC web development workflows with Rails.',
    },
    'swift': {
        'display': 'Swift',
        'aliases': ('swift', 'swiftui'),
        'recommendation': 'Build foundational iOS app components using Swift and SwiftUI.',
    },
    'dart': {
        'display': 'Dart',
        'aliases': ('dart',),
        'recommendation': 'Learn Dart null-safety and async patterns for Flutter app development.',
    },
    'r_lang': {
        'display': 'R',
        'aliases': ('r programming', 'r language', 'rstudio'),
        'recommendation': 'Practice statistical computing, data frames, and visualization in R.',
    },
    'sql': {
        'display': 'SQL',
        'aliases': ('sql', 't-sql', 'pl/sql', 'structured query language'),
        'recommendation': 'Practice SQL joins, aggregations, subqueries, indexing, and query optimization.',
    },
    'bash': {
        'display': 'Bash / Shell Scripting',
        'aliases': ('bash', 'shell scripting', 'shell script', 'powershell'),
        'recommendation': 'Learn Unix/Linux command-line automation and shell scripting basics.',
    },
    'html': {
        'display': 'HTML5',
        'aliases': ('html', 'html5'),
        'recommendation': 'Review semantic HTML5 elements, forms, and accessibility best practices.',
    },
    'css': {
        'display': 'CSS3',
        'aliases': ('css', 'css3', 'scss', 'sass'),
        'recommendation': 'Practice responsive CSS layouts using Flexbox, CSS Grid, and media queries.',
    },
    'react': {
        'display': 'React',
        'aliases': ('react', 'reactjs', 'react.js'),
        'recommendation': 'Practice React components, hooks, state management, and REST API integration.',
    },
    'nextjs': {
        'display': 'Next.js',
        'aliases': ('nextjs', 'next.js'),
        'recommendation': 'Learn Next.js routing, server/client rendering patterns, and API routes.',
    },
    'angular': {
        'display': 'Angular',
        'aliases': ('angular', 'angularjs'),
        'recommendation': 'Learn Angular components, services, RxJS observables, and dependency injection.',
    },
    'vue': {
        'display': 'Vue.js',
        'aliases': ('vue', 'vuejs', 'vue.js'),
        'recommendation': 'Practice Vue components, reactive state, and single-page app routing.',
    },
    'redux': {
        'display': 'Redux',
        'aliases': ('redux', 'redux toolkit'),
        'recommendation': 'Learn centralized client state management with Redux Toolkit.',
    },
    'tailwind': {
        'display': 'Tailwind CSS',
        'aliases': ('tailwind', 'tailwind css', 'tailwindcss'),
        'recommendation': 'Practice utility-first responsive UI styling using Tailwind CSS.',
    },
    'bootstrap': {
        'display': 'Bootstrap',
        'aliases': ('bootstrap', 'bootstrap 5'),
        'recommendation': 'Use Bootstrap grid and responsive UI components efficiently.',
    },
    'vite': {
        'display': 'Vite',
        'aliases': ('vite',),
        'recommendation': 'Understand modern frontend bundling and dev-server configuration with Vite.',
    },
    'django': {
        'display': 'Django',
        'aliases': ('django',),
        'recommendation': 'Learn Django models, ORM queries, authentication, views, and migrations.',
    },
    'drf': {
        'display': 'Django REST Framework',
        'aliases': ('django rest framework', 'drf', 'django rest'),
        'recommendation': 'Practice Django REST Framework serializers, APIViews/ViewSets, and JWT permissions.',
    },
    'fastapi': {
        'display': 'FastAPI',
        'aliases': ('fastapi',),
        'recommendation': 'Learn FastAPI async endpoints, Pydantic schemas, and OpenAPI documentation.',
    },
    'flask': {
        'display': 'Flask',
        'aliases': ('flask',),
        'recommendation': 'Practice Flask routing, REST API creation, and request validation.',
    },
    'nodejs': {
        'display': 'Node.js',
        'aliases': ('nodejs', 'node.js'),
        'recommendation': 'Learn asynchronous Node.js, npm ecosystem, and backend API development.',
    },
    'express': {
        'display': 'Express.js',
        'aliases': ('expressjs', 'express.js'),
        'recommendation': 'Practice Express.js middleware, routing, error handling, and REST endpoints.',
    },
    'spring_boot': {
        'display': 'Spring Boot',
        'aliases': ('spring boot', 'springboot', 'spring framework', 'spring mvc'),
        'recommendation': 'Learn Spring Boot REST controllers, JPA/Hibernate repositories, and dependency injection.',
    },
    'dotnet': {
        'display': '.NET',
        'aliases': ('asp.net', 'asp.net core', 'dotnet'),
        'recommendation': 'Practice building web APIs and MVC services using ASP.NET Core.',
    },
    'rest_api': {
        'display': 'REST APIs',
        'aliases': ('rest api', 'rest apis', 'restful api', 'restful apis', 'restful services'),
        'recommendation': 'Understand HTTP methods, status codes, JSON payload design, and RESTful API conventions.',
    },
    'graphql': {
        'display': 'GraphQL',
        'aliases': ('graphql',),
        'recommendation': 'Learn GraphQL schemas, queries, mutations, and resolver design.',
    },
    'microservices': {
        'display': 'Microservices',
        'aliases': ('microservices', 'microservice architecture'),
        'recommendation': 'Learn service decomposition, inter-service communication, and API gateway patterns.',
    },
    'jwt': {
        'display': 'JWT Authentication',
        'aliases': ('jwt', 'json web token', 'json web tokens'),
        'recommendation': 'Practice stateless token-based authentication and role-based access control using JWT.',
    },
    'postgresql': {
        'display': 'PostgreSQL',
        'aliases': ('postgresql', 'postgres', 'psql'),
        'recommendation': 'Practice PostgreSQL schema design, indexing, transactions, and complex SQL queries.',
    },
    'mysql': {
        'display': 'MySQL',
        'aliases': ('mysql',),
        'recommendation': 'Strengthen MySQL relational database modeling, normalization, and query writing.',
    },
    'sqlite': {
        'display': 'SQLite',
        'aliases': ('sqlite', 'sqlite3'),
        'recommendation': 'Understand embedded relational storage and SQLite usage for local development/mobile.',
    },
    'mongodb': {
        'display': 'MongoDB',
        'aliases': ('mongodb', 'mongo'),
        'recommendation': 'Learn document database modeling, CRUD queries, and aggregation pipelines in MongoDB.',
    },
    'redis': {
        'display': 'Redis',
        'aliases': ('redis',),
        'recommendation': 'Learn in-memory caching, key expiration, and message queuing basics with Redis.',
    },
    'supabase': {
        'display': 'Supabase',
        'aliases': ('supabase',),
        'recommendation': 'Practice managed Postgres database, storage buckets, and authentication with Supabase.',
    },
    'firebase': {
        'display': 'Firebase',
        'aliases': ('firebase', 'firestore'),
        'recommendation': 'Learn Firebase authentication, Firestore NoSQL collections, and cloud hosting.',
    },
    'docker': {
        'display': 'Docker',
        'aliases': ('docker', 'dockerfile', 'docker compose', 'containerization'),
        'recommendation': 'Learn Docker fundamentals: writing Dockerfiles, building images, and running containers.',
    },
    'kubernetes': {
        'display': 'Kubernetes',
        'aliases': ('kubernetes', 'k8s'),
        'recommendation': 'Explore Kubernetes pods, deployments, services, and container orchestration basics.',
    },
    'aws': {
        'display': 'AWS',
        'aliases': ('aws', 'amazon web services', 'ec2', 'aws lambda'),
        'recommendation': 'Learn AWS cloud basics (IAM, EC2, S3, RDS) and practice deploying a sample app.',
    },
    'azure': {
        'display': 'Microsoft Azure',
        'aliases': ('azure', 'microsoft azure'),
        'recommendation': 'Explore Azure cloud fundamentals, App Service hosting, and storage services.',
    },
    'gcp': {
        'display': 'Google Cloud (GCP)',
        'aliases': ('gcp', 'google cloud', 'google cloud platform'),
        'recommendation': 'Learn Google Cloud fundamentals, Cloud Run deployment, and managed storage.',
    },
    'git': {
        'display': 'Git',
        'aliases': ('git', 'version control'),
        'recommendation': 'Practice Git branching, merging, rebasing, and collaborative pull-request workflows.',
    },
    'github': {
        'display': 'GitHub',
        'aliases': ('github', 'github actions'),
        'recommendation': 'Use GitHub repositories, pull requests, and CI/CD workflows cleanly.',
    },
    'cicd': {
        'display': 'CI/CD',
        'aliases': ('ci/cd', 'cicd', 'continuous integration', 'continuous deployment', 'jenkins'),
        'recommendation': 'Learn automated build, test, and deployment pipelines (CI/CD) using GitHub Actions or Jenkins.',
    },
    'linux': {
        'display': 'Linux',
        'aliases': ('linux', 'ubuntu', 'unix'),
        'recommendation': 'Build familiarity with Linux filesystem navigation, permissions, processes, and SSH.',
    },
    'selenium': {
        'display': 'Selenium',
        'aliases': ('selenium', 'playwright', 'cypress'),
        'recommendation': 'Practice automated end-to-end browser testing with Selenium or Playwright.',
    },
    'testing': {
        'display': 'Automated Testing',
        'aliases': ('unit testing', 'pytest', 'jest', 'junit', 'automation testing', 'software testing'),
        'recommendation': 'Practice writing unit and integration tests using pytest, Jest, or Django TestCase.',
    },
    'machine_learning': {
        'display': 'Machine Learning',
        'aliases': ('machine learning', 'ml algorithms', 'supervised learning'),
        'recommendation': 'Review supervised/unsupervised ML concepts, feature engineering, and model evaluation.',
    },
    'deep_learning': {
        'display': 'Deep Learning',
        'aliases': ('deep learning', 'neural networks', 'cnn', 'rnn'),
        'recommendation': 'Learn neural network architectures, backpropagation, and deep learning workflows.',
    },
    'nlp': {
        'display': 'NLP',
        'aliases': ('nlp', 'natural language processing', 'spacy'),
        'recommendation': 'Explore text preprocessing, tokenization, TF-IDF, and NLP pipelines using spaCy.',
    },
    'scikit_learn': {
        'display': 'Scikit-learn',
        'aliases': ('scikit-learn', 'scikit learn', 'sklearn'),
        'recommendation': 'Practice classification, regression, TF-IDF vectorization, and metrics in Scikit-learn.',
    },
    'pandas': {
        'display': 'Pandas',
        'aliases': ('pandas',),
        'recommendation': 'Practice tabular data cleaning, grouping, and analysis using Pandas DataFrames.',
    },
    'numpy': {
        'display': 'NumPy',
        'aliases': ('numpy',),
        'recommendation': 'Learn vectorized array computation and numerical operations with NumPy.',
    },
    'tensorflow': {
        'display': 'TensorFlow',
        'aliases': ('tensorflow', 'keras'),
        'recommendation': 'Build and train foundational neural models using TensorFlow / Keras.',
    },
    'pytorch': {
        'display': 'PyTorch',
        'aliases': ('pytorch',),
        'recommendation': 'Practice tensors, autograd, and neural network training workflows in PyTorch.',
    },
    'power_bi': {
        'display': 'Power BI',
        'aliases': ('power bi', 'powerbi', 'tableau'),
        'recommendation': 'Learn data modeling and interactive dashboard creation in Power BI or Tableau.',
    },
    'dsa': {
        'display': 'Data Structures & Algorithms',
        'aliases': ('data structures', 'algorithms', 'dsa', 'data structures and algorithms', 'problem solving'),
        'recommendation': 'Practice arrays, linked lists, trees, graphs, dynamic programming, and complexity analysis.',
    },
    'oop': {
        'display': 'Object-Oriented Programming',
        'aliases': ('oop', 'object-oriented programming', 'object oriented programming', 'object-oriented design', 'object oriented design'),
        'recommendation': 'Master classes, inheritance, polymorphism, encapsulation, and SOLID design principles.',
    },
    'dbms': {
        'display': 'Database Design (DBMS)',
        'aliases': ('dbms', 'database design', 'database schemas', 'database management systems', 'rdbms'),
        'recommendation': 'Review ER modeling, normalization forms, ACID properties, and indexing.',
    },
    'agile': {
        'display': 'Agile / Scrum',
        'aliases': ('agile', 'scrum', 'agile methodologies'),
        'recommendation': 'Understand Agile sprint planning, standups, iterative delivery, and backlog management.',
    },
    'android': {
        'display': 'Android Development',
        'aliases': ('android', 'android sdk', 'jetpack compose'),
        'recommendation': 'Practice Android activities/fragments, lifecycle, local storage, and REST networking.',
    },
    'flutter': {
        'display': 'Flutter',
        'aliases': ('flutter',),
        'recommendation': 'Build cross-platform mobile UI widgets and state management flows in Flutter.',
    },
    'react_native': {
        'display': 'React Native',
        'aliases': ('react native',),
        'recommendation': 'Practice cross-platform mobile components and navigation with React Native.',
    },
    'cloud_computing': {
        'display': 'Cloud Computing',
        'aliases': ('cloud computing', 'cloud applications', 'cloud saas', 'cloud'),
        'recommendation': 'Learn cloud fundamentals, hosting models, and practice deploying apps on AWS or Azure.',
    },
    'full_stack': {
        'display': 'Full-Stack Web Development',
        'aliases': ('full-stack web', 'full-stack development', 'full stack web', 'full stack development', 'full-stack', 'web development', 'web applications'),
        'recommendation': 'Build an end-to-end web application connecting a React/HTML frontend to a REST API backend and database.',
    },
    'software_engineering': {
        'display': 'Software Engineering',
        'aliases': ('software engineering', 'software development', 'programming fundamentals'),
        'recommendation': 'Practice modular code structure, SDLC workflows, debugging, and clean design principles.',
    },
    'artificial_intelligence': {
        'display': 'Artificial Intelligence',
        'aliases': ('artificial intelligence', 'generative ai'),
        'recommendation': 'Explore applied AI concepts, LLM/API workflows, and prompt-driven application features.',
    },
    'data_engineering': {
        'display': 'Data Engineering',
        'aliases': ('data engineering', 'etl pipelines', 'data pipelines'),
        'recommendation': 'Learn ETL data pipelines, SQL transformations, and structured data warehousing basics.',
    },
    'erp': {
        'display': 'Enterprise Applications (ERP)',
        'aliases': ('erp', 'enterprise applications'),
        'recommendation': 'Understand enterprise software workflows, modular business processes, and system integration.',
    },
}

# Precomputed alias lookup for fast exact normalization of manually entered skill chips
_EXACT_ALIAS_TO_KEY: dict[str, str] = {}
for _key, _cfg in SKILL_TAXONOMY.items():
    _EXACT_ALIAS_TO_KEY[_cfg['display'].lower()] = _key
    for _alias in _cfg['aliases']:
        _EXACT_ALIAS_TO_KEY[_alias.lower()] = _key
# Additional strict token aliases only safe for explicit discrete skill strings
_EXACT_ALIAS_TO_KEY.update({
    'c': 'c',
    'c++': 'cpp',
    'c#': 'csharp',
    'r': 'r_lang',
    'go': 'golang',
    '.net': 'dotnet',
    'node': 'nodejs',
    'node.js': 'nodejs',
    'express': 'express',
    'ml': 'machine_learning',
})

# Boundary-aware regex rules for tricky punctuation/short symbols in free text
SPECIAL_TEXT_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ('cpp', re.compile(r'(?<![A-Za-z0-9_])C\+\+(?![A-Za-z0-9_])', re.IGNORECASE)),
    ('csharp', re.compile(r'(?<![A-Za-z0-9_])C#(?![A-Za-z0-9_])', re.IGNORECASE)),
    ('dotnet', re.compile(r'(?<![A-Za-z0-9_])\.NET(?:\s+Core)?(?![A-Za-z0-9_])', re.IGNORECASE)),
    ('nodejs', re.compile(r'(?<![A-Za-z0-9_])Node\.?js(?![A-Za-z0-9_])', re.IGNORECASE)),
    ('nextjs', re.compile(r'(?<![A-Za-z0-9_])Next\.?js(?![A-Za-z0-9_])', re.IGNORECASE)),
    ('vue', re.compile(r'(?<![A-Za-z0-9_])Vue\.?js(?![A-Za-z0-9_])', re.IGNORECASE)),
    ('express', re.compile(r'(?<![A-Za-z0-9_])Express\.?js(?![A-Za-z0-9_])', re.IGNORECASE)),
    ('cicd', re.compile(r'(?<![A-Za-z0-9_])CI\s*/\s*CD(?![A-Za-z0-9_])', re.IGNORECASE)),
    ('rest_api', re.compile(r'(?<![A-Za-z0-9_])REST(?:ful)?\s+APIs?(?![A-Za-z0-9_])', re.IGNORECASE)),
    # Require explicit programming/list context for standalone 'C'
    ('c', re.compile(r'(?:^|[,/;(\s])C(?:\s+programming|\s+language|(?=\s*[,/;)]))')),
    ('r_lang', re.compile(r'(?:^|[,/;(\s])R(?:\s+programming|\s+language|\s+Studio)(?![A-Za-z0-9_])', re.IGNORECASE)),
    ('golang', re.compile(r'(?:\bGolang\b|\bGo\s+(?:programming|language|backend|services)\b)', re.IGNORECASE)),
    ('artificial_intelligence', re.compile(r'(?<![A-Za-z0-9_])AI(?=-enabled|\s+models|\s+tools|\s+applications|(?![A-Za-z0-9_]))')),
]

PREFERRED_CUE_RE = re.compile(
    r'\b(preferred|nice\s+to\s+have|good\s+to\s+have|optional|bonus|plus|desirable|advantageous|added\s+advantage)\b',
    re.IGNORECASE,
)


_SPACY_DLL_BLOCKED = False


@lru_cache(maxsize=1)
def _get_nlp_and_matcher() -> tuple[Any, Any]:
    """
    Lazily initialize spaCy NLP pipeline and PhraseMatcher once per process.
    Falls back cleanly to pure-Python phrase matching if native extensions are
    blocked by host Application Control or unavailable.
    """
    global _SPACY_DLL_BLOCKED
    try:
        import spacy
        from spacy.matcher import PhraseMatcher

        try:
            if spacy.util.is_package('en_core_web_sm'):
                nlp = spacy.load('en_core_web_sm', disable=['ner', 'lemmatizer'])
            else:
                nlp = spacy.blank('en')
        except Exception:
            nlp = spacy.blank('en')

        matcher = PhraseMatcher(nlp.vocab, attr='LOWER')
        for key, cfg in SKILL_TAXONOMY.items():
            patterns = []
            for phrase in cfg['aliases']:
                if len(phrase.strip()) >= 2:
                    patterns.append(nlp.make_doc(phrase))
            if patterns:
                matcher.add(key, patterns)
        return nlp, matcher
    except (ImportError, OSError) as exc:
        msg = str(exc).lower()
        if 'dll load failed' in msg or 'application control' in msg:
            _SPACY_DLL_BLOCKED = True
        logger.warning('spaCy unavailable (%s); using boundary-safe Python skill matcher fallback.', exc)
        return None, None


@lru_cache(maxsize=1)
def _get_fallback_phrase_patterns() -> list[tuple[str, re.Pattern[str]]]:
    """Boundary-safe compiled patterns mirroring spaCy PhraseMatcher token boundaries."""
    compiled: list[tuple[str, re.Pattern[str]]] = []
    for key, cfg in SKILL_TAXONOMY.items():
        for alias in cfg['aliases']:
            cleaned = alias.strip()
            if len(cleaned) >= 2:
                pat = re.compile(rf'(?<![A-Za-z0-9_]){re.escape(cleaned)}(?![A-Za-z0-9_])', re.IGNORECASE)
                compiled.append((key, pat))
    return compiled


def normalize_skill_token(raw_skill: str) -> tuple[str, str]:
    """
    Normalize a raw skill name into `(canonical_key, display_name)` while preserving
    the original trimmed display name.
    """
    cleaned = str(raw_skill or '').strip()
    if not cleaned:
        return '', ''
    key = _EXACT_ALIAS_TO_KEY.get(cleaned.lower())
    if key:
        return key, cleaned
    # Fallback slug key for unrecognized niche/domain skills explicitly added
    slug = re.sub(r'[^a-z0-9]+', '_', cleaned.lower()).strip('_')
    return f'custom_{slug}' if slug else '', cleaned


def extract_skills_from_text(text: str) -> dict[str, str]:
    """
    Extract canonical skills -> original matched surface display text from free text
    using spaCy PhraseMatcher (with boundary-safe Python fallback) and regex rules.
    """
    raw_text = str(text or '').strip()
    if not raw_text:
        return {}

    found: dict[str, str] = {}
    nlp, matcher = _get_nlp_and_matcher()
    if nlp is not None and matcher is not None:
        doc = nlp(raw_text)
        for match_id, start, end in matcher(doc):
            key = nlp.vocab.strings[match_id]
            span_text = doc[start:end].text.strip()
            if key not in found and span_text:
                found[key] = span_text
    else:
        for key, pat in _get_fallback_phrase_patterns():
            m = pat.search(raw_text)
            if m and key not in found:
                found[key] = m.group(0).strip()

    for key, regex in SPECIAL_TEXT_PATTERNS:
        m = regex.search(raw_text)
        if m and key not in found:
            surface = m.group(0).strip(' ,;/()')
            found[key] = surface or SKILL_TAXONOMY[key]['display']

    return found


def _merge_skill_dicts(target: dict[str, str], source: dict[str, str]) -> None:
    for key, label in source.items():
        if key and key not in target:
            target[key] = label


def _format_skill_display(key: str, surface_label: str) -> str:
    """Return preserved surface name when recognizable, keeping clean casing."""
    if not surface_label:
        cfg = SKILL_TAXONOMY.get(key)
        return cfg['display'] if cfg else key
    # If extracted from lowercase prose (e.g. 'python', 'django'), use canonical display casing;
    # if candidate/job wrote an uppercase/mixed alias like 'JS', 'DRF', 'Postgres', preserve it!
    if surface_label.islower() and key in SKILL_TAXONOMY:
        return SKILL_TAXONOMY[key]['display']
    return surface_label


def collect_student_skills_and_corpus(profile) -> dict[str, Any]:
    """
    Extract skills and text corpus strictly from the authenticated student's own profile,
    experiences, ATS builder data, ResumeAnalysis extract, and uploaded PDF resume.
    Never invents skills and never exposes private storage URLs.
    """
    skills_map: dict[str, str] = {}
    corpus_chunks: list[str] = []
    sources_used: list[str] = []

    # 1. Education metadata
    current_edu = getattr(profile, 'current_education', None)
    if current_edu:
        edu_parts = [
            current_edu.program.name if getattr(current_edu, 'program', None) else '',
            current_edu.branch.name if getattr(current_edu, 'branch', None) else '',
            getattr(current_edu, 'field_of_study', '') or '',
        ]
        edu_text = " ".join(p for p in edu_parts if p).strip()
        if edu_text:
            corpus_chunks.append(edu_text)
            sources_used.append('current_education')
            _merge_skill_dicts(skills_map, extract_skills_from_text(edu_text))

    # 2. Recorded Work & Internship Experiences
    experiences = list(profile.experiences.all())
    if experiences:
        sources_used.append('experiences')
    for exp in experiences:
        for raw_skill in (getattr(exp, 'skills', None) or []):
            k, lbl = normalize_skill_token(raw_skill)
            if k and k not in skills_map:
                skills_map[k] = _format_skill_display(k, lbl)
        exp_text = f"{exp.designation or ''} {exp.description or ''}".strip()
        if exp_text:
            corpus_chunks.append(exp_text)
            _merge_skill_dicts(skills_map, extract_skills_from_text(exp_text))

    # 3. ATS Resume Builder Profile (skills, projects, summary, certifications)
    resume_profile = getattr(profile, 'resume_profile', None)
    if resume_profile:
        sources_used.append('ats_resume_profile')
        for group in (resume_profile.technical_skills or []):
            if isinstance(group, dict):
                for item in (group.get('items') or []):
                    k, lbl = normalize_skill_token(item)
                    if k and k not in skills_map:
                        skills_map[k] = _format_skill_display(k, lbl)
                    corpus_chunks.append(str(item))
        if resume_profile.professional_summary:
            corpus_chunks.append(resume_profile.professional_summary)
            _merge_skill_dicts(skills_map, extract_skills_from_text(resume_profile.professional_summary))
        for proj in (resume_profile.projects or []):
            if isinstance(proj, dict):
                proj_text = " ".join([
                    str(proj.get('title') or ''),
                    str(proj.get('tech_stack') or ''),
                    " ".join(str(b) for b in (proj.get('bullets') or [])),
                ]).strip()
                if proj_text:
                    corpus_chunks.append(proj_text)
                    _merge_skill_dicts(skills_map, extract_skills_from_text(proj_text))
                # Explicit tech_stack items separated by comma
                for part in str(proj.get('tech_stack') or '').split(','):
                    k, lbl = normalize_skill_token(part)
                    if k and k not in skills_map:
                        skills_map[k] = _format_skill_display(k, lbl)
        for cert in (resume_profile.certifications_achievements or []):
            corpus_chunks.append(str(cert))
            _merge_skill_dicts(skills_map, extract_skills_from_text(str(cert)))

    # 4. Uploaded PDF Resume (reuse Smart Resume Score extract if current, plus pdfplumber text)
    doc = getattr(profile, 'documents', None)
    resume_hash = ''
    resume_warning = ''
    if doc and getattr(doc, 'resume', None) and doc.resume.name:
        try:
            pdf_bytes, _ = read_student_resume_bytes(doc)
            resume_hash = hashlib.sha256(pdf_bytes).hexdigest()

            latest_analysis = (
                ResumeAnalysis.objects.filter(
                    student=profile,
                    resume_hash=resume_hash,
                    status=ResumeAnalysis.Status.COMPLETED,
                )
                .order_by('-created_at')
                .first()
            )
            if latest_analysis and isinstance(latest_analysis.extracted_data, dict):
                sources_used.append('smart_resume_extract')
                for s in (latest_analysis.extracted_data.get('skills') or []):
                    k, lbl = normalize_skill_token(s)
                    if k and k not in skills_map:
                        skills_map[k] = _format_skill_display(k, lbl)
                    corpus_chunks.append(str(s))
                for proj in (latest_analysis.extracted_data.get('projects') or []):
                    if isinstance(proj, dict):
                        p_txt = " ".join([
                            str(proj.get('title') or ''),
                            str(proj.get('description') or ''),
                            " ".join(str(t) for t in (proj.get('technologies') or [])),
                        ])
                        corpus_chunks.append(p_txt)
                        _merge_skill_dicts(skills_map, extract_skills_from_text(p_txt))

            # Always include extracted PDF text so TF-IDF and phrase matching cover full resume text
            pdf_text = extract_text_from_pdf(pdf_bytes)
            if pdf_text:
                sources_used.append('uploaded_resume_pdf')
                corpus_chunks.append(pdf_text)
                _merge_skill_dicts(skills_map, extract_skills_from_text(pdf_text))
        except SmartResumeError as exc:
            resume_warning = exc.message
        except Exception:
            resume_warning = 'Uploaded resume PDF could not be read cleanly for skill extraction.'

    formatted_skills = {k: _format_skill_display(k, v) for k, v in skills_map.items()}
    return {
        'skills_map': formatted_skills,
        'corpus': " ".join(c for c in corpus_chunks if c).strip(),
        'sources_used': sorted(set(sources_used)),
        'resume_hash': resume_hash,
        'resume_warning': resume_warning,
    }


def extract_job_skills_and_corpus(*, job=None, public_job=None) -> dict[str, Any]:
    """
    Extract required and preferred skills separately from either a Campus Placement `Job`
    or a `PublicReferenceJob`. Assigns higher weight (1.5x) to explicit required skills
    and job title skills than body-extracted requirements (1.0x).
    """
    required_map: dict[str, tuple[str, float]] = {}  # key -> (display_label, weight)
    preferred_map: dict[str, str] = {}               # key -> display_label
    corpus_chunks: list[str] = []

    if job is not None:
        title = str(job.job_title or '').strip()
        desc = str(job.job_description or '').strip()
        role_names = [r.name for r in job.target_job_roles.all()]
        branch_names = [b.name for b in job.eligible_branches.all()]
        corpus_chunks.extend([title, desc, " ".join(role_names), " ".join(branch_names)])

        # 1. Explicit structured fields on Job (authoritative when populated)
        for raw_req in (getattr(job, 'required_skills', None) or []):
            k, lbl = normalize_skill_token(raw_req)
            if k:
                required_map[k] = (_format_skill_display(k, lbl), 1.5)

        for raw_pref in (getattr(job, 'preferred_skills', None) or []):
            k, lbl = normalize_skill_token(raw_pref)
            if k and k not in required_map:
                preferred_map[k] = _format_skill_display(k, lbl)

        has_explicit_req = len(required_map) > 0
        has_explicit_pref = len(preferred_map) > 0

        # 2. Extract from Title & description when explicit required/preferred lists are absent
        if not has_explicit_req:
            for k, lbl in extract_skills_from_text(" ".join([title] + role_names)).items():
                if k not in required_map:
                    required_map[k] = (_format_skill_display(k, lbl), 1.5)

        if not has_explicit_req or not has_explicit_pref:
            for clause in re.split(r'[\n.;•]+', desc):
                clause_clean = clause.strip()
                if not clause_clean:
                    continue
                extracted = extract_skills_from_text(clause_clean)
                if not extracted:
                    continue
                if PREFERRED_CUE_RE.search(clause_clean):
                    if not has_explicit_pref:
                        for k, lbl in extracted.items():
                            if k not in required_map and k not in preferred_map:
                                preferred_map[k] = _format_skill_display(k, lbl)
                elif not has_explicit_req:
                    for k, lbl in extracted.items():
                        if k not in required_map:
                            required_map[k] = (_format_skill_display(k, lbl), 1.0)
                        preferred_map.pop(k, None)
                    # If later seen in core requirement, ensure it isn't duplicated as preferred
                    preferred_map.pop(k, None)

    elif public_job is not None:
        title = str(public_job.job_title or '').strip()
        desc = str(public_job.job_description or '').strip()
        elig = str(public_job.eligibility_criteria or '').strip()
        corpus_chunks.extend([title, desc, elig])

        for k, lbl in extract_skills_from_text(title).items():
            required_map[k] = (_format_skill_display(k, lbl), 1.5)

        for clause in re.split(r'[\n.;•]+', f"{desc}\n{elig}"):
            clause_clean = clause.strip()
            if not clause_clean:
                continue
            extracted = extract_skills_from_text(clause_clean)
            if not extracted:
                continue
            if PREFERRED_CUE_RE.search(clause_clean):
                for k, lbl in extracted.items():
                    if k not in required_map and k not in preferred_map:
                        preferred_map[k] = _format_skill_display(k, lbl)
            else:
                for k, lbl in extracted.items():
                    if k not in required_map:
                        required_map[k] = (_format_skill_display(k, lbl), 1.0)
                    preferred_map.pop(k, None)

    return {
        'required_map': required_map,
        'preferred_map': preferred_map,
        'corpus': " ".join(c for c in corpus_chunks if c).strip(),
    }


_BASIC_STOPWORDS = frozenset({
    'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'he',
    'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the', 'to', 'was', 'were',
    'will', 'with', 'using', 'used', 'work', 'working', 'good', 'strong', 'have',
})


@lru_cache(maxsize=1)
def _try_load_sklearn():
    """Load scikit-learn TF-IDF vectorizer & cosine_similarity when native binaries permit."""
    _get_nlp_and_matcher()
    if _SPACY_DLL_BLOCKED:
        return None, None
    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity
        return TfidfVectorizer, cosine_similarity
    except (ImportError, OSError) as exc:
        logger.warning('scikit-learn unavailable (%s); using pure-Python TF-IDF fallback.', exc)
        return None, None


def _pure_python_tfidf_cosine(doc1: str, doc2: str) -> float:
    """Exact L2-normalized unigram + bigram TF-IDF cosine similarity without C extensions."""
    def _terms(txt: str) -> list[str]:
        tokens = [t for t in re.findall(r'[a-z0-9]{2,}', txt.lower()) if t not in _BASIC_STOPWORDS]
        bigrams = [f'{tokens[i]} {tokens[i + 1]}' for i in range(len(tokens) - 1)]
        return tokens + bigrams

    t1 = _terms(doc1)
    t2 = _terms(doc2)
    if not t1 or not t2:
        return 0.0

    c1 = Counter(t1)
    c2 = Counter(t2)
    vocab = set(c1.keys()) | set(c2.keys())
    if not vocab:
        return 0.0

    # Smooth IDF with N=2 corpus matching scikit-learn smooth_idf=True
    n_docs = 2
    v1: dict[str, float] = {}
    v2: dict[str, float] = {}
    for term in vocab:
        df = (1 if c1[term] > 0 else 0) + (1 if c2[term] > 0 else 0)
        idf = math.log((1 + n_docs) / (1 + df)) + 1.0
        if c1[term] > 0:
            v1[term] = c1[term] * idf
        if c2[term] > 0:
            v2[term] = c2[term] * idf

    norm1 = math.sqrt(sum(val * val for val in v1.values()))
    norm2 = math.sqrt(sum(val * val for val in v2.values()))
    if norm1 == 0.0 or norm2 == 0.0:
        return 0.0
    dot = sum(v1.get(term, 0.0) * v2.get(term, 0.0) for term in v1)
    return round(min(100.0, max(0.0, (dot / (norm1 * norm2)) * 100.0)), 1)


def compute_tfidf_similarity(student_corpus: str, job_corpus: str) -> float:
    """Compute Scikit-learn TF-IDF cosine similarity (0–100) strictly as a supplementary indicator."""
    s_txt = re.sub(r'\s+', ' ', str(student_corpus or '')).strip()
    j_txt = re.sub(r'\s+', ' ', str(job_corpus or '')).strip()
    if len(s_txt) < 3 or len(j_txt) < 3:
        return 0.0

    TfidfVectorizer, cosine_similarity = _try_load_sklearn()
    if TfidfVectorizer is None or cosine_similarity is None:
        return _pure_python_tfidf_cosine(s_txt, j_txt)

    try:
        vectorizer = TfidfVectorizer(stop_words='english', ngram_range=(1, 2), lowercase=True)
        matrix = vectorizer.fit_transform([s_txt, j_txt])
        if matrix.shape[1] == 0:
            return 0.0
        sim = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
        return round(min(100.0, max(0.0, sim * 100.0)), 1)
    except ValueError:
        return 0.0


def build_recommendations(
    missing_required: list[tuple[str, str]],
    missing_preferred: list[tuple[str, str]],
    student_has_resume_warning: str = '',
    incomplete_profile: bool = False,
) -> list[dict[str, str]]:
    """Generate practical, skill-grounded learning recommendations (never claims disqualification)."""
    recs: list[dict[str, str]] = []
    if incomplete_profile:
        recs.append({
            'skill': 'Profile & Resume Skills',
            'priority': 'required',
            'advice': 'Add your technical skills, projects, or upload a readable PDF resume to get a full match assessment.',
        })
    if student_has_resume_warning:
        recs.append({
            'skill': 'Uploaded Resume PDF',
            'priority': 'info',
            'advice': f'{student_has_resume_warning} Uploading a text-based PDF improves extraction accuracy.',
        })

    for key, display_name in missing_required[:6]:
        cfg = SKILL_TAXONOMY.get(key)
        advice = cfg['recommendation'] if cfg else f'Learn {display_name} fundamentals and build a small hands-on project using {display_name}.'
        recs.append({
            'skill': display_name,
            'priority': 'required',
            'advice': advice,
        })

    for key, display_name in missing_preferred[:4]:
        cfg = SKILL_TAXONOMY.get(key)
        advice = cfg['recommendation'] if cfg else f'Familiarize yourself with {display_name} as an added bonus for this role.'
        recs.append({
            'skill': display_name,
            'priority': 'preferred',
            'advice': advice,
        })

    return recs


def compute_student_fingerprint(profile, resume_hash: str = '') -> str:
    """Deterministic SHA-256 fingerprint of all student skill/resume inputs."""
    exps = [
        {
            'id': e.id,
            'des': e.designation,
            'desc': e.description,
            'skills': list(e.skills or []),
        }
        for e in profile.experiences.all()
    ]
    rp = getattr(profile, 'resume_profile', None)
    rp_data = (
        {
            'updated_at': rp.updated_at.isoformat() if rp.updated_at else '',
            'skills': rp.technical_skills,
            'projects': rp.projects,
            'summary': rp.professional_summary,
            'certs': rp.certifications_achievements,
        }
        if rp
        else {}
    )
    edu = getattr(profile, 'current_education', None)
    edu_data = (
        {
            'program': edu.program_id,
            'branch': edu.branch_id,
            'field': edu.field_of_study,
        }
        if edu
        else {}
    )
    doc = getattr(profile, 'documents', None)
    doc_ts = doc.uploaded_at.isoformat() if (doc and doc.uploaded_at) else ''

    raw = json.dumps(
        {
            'edu': edu_data,
            'exps': exps,
            'rp': rp_data,
            'doc_ts': doc_ts,
            'resume_hash': resume_hash,
        },
        sort_keys=True,
    )
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


def compute_job_fingerprint(*, job=None, public_job=None) -> str:
    """Deterministic SHA-256 fingerprint of job requirements and description."""
    taxonomy_version = 'v2'
    if job is not None:
        payload = {
            'v': taxonomy_version,
            'type': 'job',
            'id': job.id,
            'updated_at': job.updated_at.isoformat() if job.updated_at else '',
            'title': job.job_title,
            'desc': job.job_description,
            'req': list(getattr(job, 'required_skills', None) or []),
            'pref': list(getattr(job, 'preferred_skills', None) or []),
            'roles': list(job.target_job_roles.values_list('name', flat=True)),
        }
    else:
        payload = {
            'v': taxonomy_version,
            'type': 'public_job',
            'id': public_job.id,
            'updated_at': public_job.updated_at.isoformat() if public_job.updated_at else '',
            'title': public_job.job_title,
            'desc': public_job.job_description,
            'elig': public_job.eligibility_criteria,
        }
    raw = json.dumps(payload, sort_keys=True)
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


def run_skill_gap_analysis(profile, *, job=None, public_job=None, force_refresh: bool = False) -> tuple[SkillMatchAnalysis, bool]:
    """
    Execute or retrieve cached explainable Skill-Gap & Match Percentage analysis.
    Returns `(SkillMatchAnalysis instance, cached_bool)`.
    """
    student_data = collect_student_skills_and_corpus(profile)
    student_fp = compute_student_fingerprint(profile, resume_hash=student_data['resume_hash'])
    job_fp = compute_job_fingerprint(job=job, public_job=public_job)

    existing_qs = SkillMatchAnalysis.objects.filter(student=profile)
    existing = existing_qs.filter(job=job).first() if job is not None else existing_qs.filter(public_job=public_job).first()

    if (
        not force_refresh
        and existing is not None
        and existing.student_fingerprint == student_fp
        and existing.job_fingerprint == job_fp
    ):
        return existing, True

    job_data = extract_job_skills_and_corpus(job=job, public_job=public_job)
    req_map: dict[str, tuple[str, float]] = job_data['required_map']
    pref_map: dict[str, str] = job_data['preferred_map']
    student_skills: dict[str, str] = student_data['skills_map']

    tfidf_score = compute_tfidf_similarity(student_data['corpus'], job_data['corpus'])

    matched_req_pairs: list[tuple[str, str, float]] = []
    missing_req_pairs: list[tuple[str, str, float]] = []
    for key, (label, weight) in req_map.items():
        if key in student_skills:
            matched_req_pairs.append((key, label, weight))
        else:
            missing_req_pairs.append((key, label, weight))

    matched_pref_pairs: list[tuple[str, str]] = []
    missing_pref_pairs: list[tuple[str, str]] = []
    for key, label in pref_map.items():
        if key in student_skills:
            matched_pref_pairs.append((key, label))
        else:
            missing_pref_pairs.append((key, label))

    total_req_weight = sum(w for _, w in req_map.values())
    matched_req_weight = sum(w for _, _, w in matched_req_pairs)

    if total_req_weight <= 0:
        match_status = SkillMatchAnalysis.MatchStatus.INSUFFICIENT_REQUIREMENTS
        required_pct = None
        preferred_pct = (
            round(min(100.0, max(0.0, (len(matched_pref_pairs) / len(pref_map)) * 100.0)), 1)
            if pref_map
            else None
        )
        overall_pct = None
        incomplete_profile = len(student_skills) == 0
        summary_msg = (
            'This job posting does not list specific required technical skills yet, '
            'so a required-skill match percentage cannot be reliably computed.'
        )
    elif len(student_skills) == 0:
        match_status = SkillMatchAnalysis.MatchStatus.INCOMPLETE_PROFILE
        required_pct = 0.0
        preferred_pct = 0.0 if pref_map else None
        overall_pct = 0.0
        incomplete_profile = True
        summary_msg = (
            'No technical skills were detected from your current profile or uploaded resume. '
            'Update your skills/projects or upload a readable PDF resume and recalculate.'
        )
    else:
        match_status = SkillMatchAnalysis.MatchStatus.COMPLETED
        incomplete_profile = False
        required_pct = round(min(100.0, max(0.0, (matched_req_weight / total_req_weight) * 100.0)), 1)
        if pref_map:
            preferred_pct = round(min(100.0, max(0.0, (len(matched_pref_pairs) / len(pref_map)) * 100.0)), 1)
            overall_pct = round(min(100.0, max(0.0, 0.85 * required_pct + 0.15 * preferred_pct)), 1)
        else:
            preferred_pct = None
            overall_pct = required_pct

        summary_msg = (
            f'Matched {len(matched_req_pairs)} of {len(req_map)} required skills '
            f'(weighted score {matched_req_weight:.1f} / {total_req_weight:.1f} = {required_pct}%).'
        )

    recommendations = build_recommendations(
        [(k, lbl) for k, lbl, _ in missing_req_pairs],
        missing_pref_pairs,
        student_has_resume_warning=student_data['resume_warning'],
        incomplete_profile=incomplete_profile,
    )

    nlp_engine = (
        'spacy+scikit-learn'
        if (_get_nlp_and_matcher()[0] is not None and _try_load_sklearn()[0] is not None)
        else 'python-boundary-matcher+tfidf-fallback'
    )

    explanation = {
        'engine': nlp_engine,
        'formula': (
            'Required Skill Match % = (Matched Required Skill Weights / Total Required Skill Weights) * 100. '
            'When preferred skills exist, Overall Match % = 0.85 * Required % + 0.15 * Preferred %; '
            'otherwise Overall Match % equals Required %.'
        ),
        'weights_used': {
            'explicit_or_title_required': 1.5,
            'description_required': 1.0,
            'overall_required_weight_share': 0.85 if pref_map else 1.0,
            'overall_preferred_weight_share': 0.15 if pref_map else 0.0,
        },
        'matched_required_weight': round(matched_req_weight, 2),
        'total_required_weight': round(total_req_weight, 2),
        'tfidf_note': (
            'TF-IDF cosine similarity measures overall text overlap between your profile/resume and the job posting; '
            'it is displayed separately and is not used as the percentage of required skills fulfilled.'
        ),
        'summary': summary_msg,
        'student_sources_used': student_data['sources_used'],
        'resume_warning': student_data['resume_warning'],
        'disclaimer': (
            'This Skill-Gap check is an advisory preparation aid to help identify missing skills. '
            'It is not an automated eligibility rejection, shortlist, or ranking.'
        ),
    }

    defaults = {
        'student_fingerprint': student_fp,
        'job_fingerprint': job_fp,
        'match_status': match_status,
        'overall_match_percentage': overall_pct,
        'required_match_percentage': required_pct,
        'preferred_match_percentage': preferred_pct,
        'text_similarity_score': tfidf_score,
        'matched_required_skills': [lbl for _, lbl, _ in matched_req_pairs],
        'missing_required_skills': [lbl for _, lbl, _ in missing_req_pairs],
        'matched_preferred_skills': [lbl for _, lbl in matched_pref_pairs],
        'missing_preferred_skills': [lbl for _, lbl in missing_pref_pairs],
        'identified_student_skills': list(student_skills.values()),
        'recommendations': recommendations,
        'explanation': explanation,
    }

    if job is not None:
        analysis, _ = SkillMatchAnalysis.objects.update_or_create(
            student=profile,
            job=job,
            defaults={**defaults, 'public_job': None},
        )
    else:
        analysis, _ = SkillMatchAnalysis.objects.update_or_create(
            student=profile,
            public_job=public_job,
            defaults={**defaults, 'job': None},
        )

    return analysis, False
