import random
from collections import defaultdict
from typing import Any

from django.core.management import call_command
from django.db import transaction
from django.utils import timezone

from .models import AptitudeQuestion, AptitudeTestAttempt

APTITUDE_CATEGORIES: tuple[str, ...] = ('Quantitative', 'Logical', 'Verbal', 'Technical')
APTITUDE_DIFFICULTIES: tuple[str, ...] = ('Easy', 'Medium', 'Hard', 'Mixed')
APTITUDE_MODES: tuple[str, ...] = ('practice', 'weak_topics', 'mock')
VALID_OPTIONS: tuple[str, ...] = ('A', 'B', 'C', 'D')
MAX_APTITUDE_QUESTIONS = 20
DEFAULT_APTITUDE_QUESTIONS = 10
SECONDS_PER_QUESTION = 90
WEAK_TOPIC_THRESHOLD = 60.0

TOPIC_IMPROVEMENT_TIPS: dict[str, str] = {
    'Percentages': 'Revise fraction-to-percentage equivalents and successive percentage change formulas.',
    'Averages': 'Practise weighted average problems and quick deviation methods around a base value.',
    'Ratio & Proportion': 'Focus on equalizing common terms and solving mixture/alligation ratios.',
    'Time, Speed & Distance': 'Practise unit conversions (5/18 vs 18/5) and relative speed / boat problems.',
    'Simple Interest': 'Review principal-rate-time relations and solving backwards from total amount.',
    'Time & Work': 'Use LCM work-unit framing to handle combined rates, negative pipes, and alternate days.',
    'Profit & Loss': 'Separate markup, discount, and profit percentage calculations around cost vs selling price.',
    'Compound Interest': 'Drill 2-year and 3-year successive multiplier factors and SI-vs-CI difference formulas.',
    'Probability': 'List sample spaces carefully for dice/coins and practise complementary counting (1 - P).',
    'Permutations & Combinations': 'Account for repeated letters/digits by dividing by duplicate factorials.',
    'Number Series': 'Check first/second-order differences, squares/cubes offsets, and x2 +/- k patterns.',
    'Coding-Decoding': 'Write alphabetical indices (1-26) quickly and inspect forward, reverse, or alternating shifts.',
    'Direction Sense': 'Sketch quick N/E/S/W coordinates after each turn to avoid orientation errors.',
    'Classification': 'Look for structural, dimensional, or functional properties shared by three of four items.',
    'Analogies': 'Name the exact relationship in the first pair (tool-user, part-whole, cause-effect) before checking options.',
    'Blood Relations': 'Break indirect statements step by step from the speaker backwards with a mini tree.',
    'Syllogisms': 'Test Venn-diagram counterexamples; accept a conclusion only when it holds in every valid diagram.',
    'Seating Arrangement': 'Place fixed absolute clues (ends/middle) first, then place negative constraints cleanly.',
    'Calendars & Clocks': 'Count odd days accurately per normal (1) and leap year (2) shifts.',
    'Data Sufficiency': 'Evaluate Statement I and II independently first before combining them.',
    'Order & Ranking': 'Remember Total = Left + Right - 1 to avoid off-by-one errors.',
    'Logical Deduction': 'Verify conditional equivalence: P -> Q matches its contrapositive (~Q -> ~P), not its converse.',
    'Grammar & Error Spotting': 'Check subject-verb agreement with collective nouns, neither/nor, and each/every.',
    'Synonyms & Antonyms': 'Use prefix/root clues and test the word in a concrete sentence before choosing.',
    'Sentence Completion': 'Watch tense markers (since/for, past simple vs perfect) and contrast conjunctions.',
    'Prepositions & Articles': 'Choose "a" vs "an" by initial spoken vowel/consonant sound rather than spelling.',
    'Idioms & Phrases': 'Interpret workplace idioms figuratively from common technical usage.',
    'Vocabulary in Context': 'Match tone and logical cause-and-effect in the sentence rather than isolated definitions.',
    'Sentence Improvement': 'Check standard correlative conjunction pairs such as hardly/scarcely...when and no sooner...than.',
    'Active & Passive Voice': 'Preserve original tense cleanly when swapping subject and object.',
    'Reading & Inference': 'Stick strictly to what the passage states without importing outside assumptions.',
    'Para Jumbles & Coherence': 'Identify the opening context sentence and follow cause -> mechanism -> result transitions.',
    'Critical Reasoning': 'Look for unstated bridges required for the argument\'s conclusion to hold.',
    'DBMS & SQL': 'Review GROUP BY vs HAVING, normalization up to 3NF/BCNF, and ACID transaction guarantees.',
    'OOP Concepts': 'Contrast encapsulation, abstraction, runtime polymorphism, and composition vs inheritance.',
    'Data Structures': 'Revisit Stack/Queue/Tree operations, traversal orders, and hash collision basics.',
    'Algorithms & Complexity': 'Compare Big-O bounds and preconditions for Binary Search, BFS/DFS, and shortest paths.',
    'Operating Systems': 'Revise Coffman deadlock conditions, paging/thrashing, and scheduling trade-offs.',
    'Computer Networks': 'Review TCP vs UDP guarantees, OSI/TCP-IP layers, and HTTP/DNS fundamentals.',
    'Web & HTTP': 'Review REST idempotency and standard 2xx/4xx/5xx HTTP status semantics.',
    'Web & Security': 'Reinforce parameterized SQL queries, auth validation, and input sanitization patterns.',
    'Python & Programming': 'Practise mutability rules (tuple vs list, default arguments) and core Python semantics.',
    'System Design & APIs': 'Practise avoiding N+1 ORM queries (select_related / prefetch_related) and caching basics.',
}


class AptitudeServiceError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _ensure_aptitude_bank_seeded() -> None:
    if not AptitudeQuestion.objects.filter(is_active=True).exists():
        call_command('seed_aptitude_question_bank')


def serialize_question_for_attempt(
    question: AptitudeQuestion,
    *,
    include_solution: bool = False,
    selected_option: str = '',
) -> dict[str, Any]:
    """Serialize an MCQ cleanly; hides answer keys & explanations until completed."""
    payload: dict[str, Any] = {
        'id': question.id,
        'category': question.category,
        'topic': question.topic,
        'difficulty': question.difficulty,
        'question_text': question.question_text,
        'options': {
            'A': question.option_a,
            'B': question.option_b,
            'C': question.option_c,
            'D': question.option_d,
        },
        'selected_option': selected_option or '',
    }
    if include_solution:
        is_correct = bool(selected_option and selected_option == question.correct_option)
        payload['correct_option'] = question.correct_option
        payload['is_correct'] = is_correct
        payload['is_skipped'] = not bool(selected_option)
        payload['explanation'] = question.explanation
    return payload


def _aggregate_topic_mastery(profile) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    completed_attempts = AptitudeTestAttempt.objects.filter(
        student=profile,
        status=AptitudeTestAttempt.Status.COMPLETED,
    ).order_by('-submitted_at')[:30]

    agg: dict[str, dict[str, Any]] = {}
    for attempt in completed_attempts:
        for item in (attempt.topic_breakdown or []):
            if not isinstance(item, dict):
                continue
            topic = str(item.get('topic') or '').strip()
            if not topic:
                continue
            entry = agg.setdefault(topic, {
                'topic': topic,
                'category': str(item.get('category') or 'General'),
                'correct': 0,
                'total': 0,
            })
            entry['correct'] += int(item.get('correct') or 0)
            entry['total'] += int(item.get('total') or 0)

    mastery: list[dict[str, Any]] = []
    for entry in agg.values():
        total = entry['total']
        accuracy = round((entry['correct'] / total) * 100, 1) if total > 0 else 0.0
        mastery.append({
            'topic': entry['topic'],
            'category': entry['category'],
            'correct': entry['correct'],
            'total': total,
            'accuracy_percentage': accuracy,
            'is_weak': accuracy < WEAK_TOPIC_THRESHOLD,
        })

    mastery.sort(key=lambda x: (x['accuracy_percentage'], -x['total'], x['topic']))
    weak_list = [m for m in mastery if m['is_weak']]
    return mastery, weak_list


def start_aptitude_attempt(
    profile,
    *,
    mode: str = 'practice',
    categories: list[str] | None = None,
    difficulty: str = 'Mixed',
    question_count: int = DEFAULT_APTITUDE_QUESTIONS,
    target_topics: list[str] | None = None,
) -> AptitudeTestAttempt:
    """Create a timed aptitude test attempt for the student without leaking answer keys."""
    _ensure_aptitude_bank_seeded()

    clean_categories = [c for c in (categories or list(APTITUDE_CATEGORIES)) if c in APTITUDE_CATEGORIES]
    if mode == 'mock' or not clean_categories:
        clean_categories = list(APTITUDE_CATEGORIES)

    clean_difficulty = difficulty if difficulty in APTITUDE_DIFFICULTIES else 'Mixed'
    count = max(1, min(int(question_count or DEFAULT_APTITUDE_QUESTIONS), MAX_APTITUDE_QUESTIONS))

    clean_target_topics = [str(t).strip() for t in (target_topics or []) if str(t).strip()]
    if mode == 'weak_topics' and not clean_target_topics:
        _, weak_list = _aggregate_topic_mastery(profile)
        clean_target_topics = [w['topic'] for w in weak_list]

    pool = list(AptitudeQuestion.objects.filter(is_active=True, category__in=clean_categories))
    if not pool:
        raise AptitudeServiceError('No active aptitude questions are available for the selected categories.', status_code=404)

    # Avoid repeating questions from the most recent attempt where possible
    last_attempt = (
        AptitudeTestAttempt.objects.filter(student=profile)
        .order_by('-started_at')
        .first()
    )
    recent_qids = set(last_attempt.question_ids or []) if last_attempt else set()
    target_topic_set = {t.lower() for t in clean_target_topics}

    def _priority_key(q: AptitudeQuestion) -> tuple[int, int, int, float]:
        topic_hit = 1 if (target_topic_set and q.topic.lower() in target_topic_set) else 0
        diff_hit = 1 if (clean_difficulty == 'Mixed' or q.difficulty == clean_difficulty) else 0
        fresh_hit = 1 if q.id not in recent_qids else 0
        return (topic_hit, diff_hit, fresh_hit, random.random())

    # Distribute across requested categories cleanly using sorted pools
    by_cat: dict[str, list[AptitudeQuestion]] = defaultdict(list)
    for q in pool:
        by_cat[q.category].append(q)
    for cat_key in by_cat:
        by_cat[cat_key].sort(key=_priority_key, reverse=True)

    selected: list[AptitudeQuestion] = []
    seen_ids: set[int] = set()

    if target_topic_set:
        # When practicing weak topics, pull top priority matches across categories first
        ranked_all = sorted(pool, key=_priority_key, reverse=True)
        for q in ranked_all:
            if q.topic.lower() in target_topic_set and q.id not in seen_ids:
                selected.append(q)
                seen_ids.add(q.id)
                if len(selected) >= count:
                    break

    # Round-robin across requested categories for remaining slots
    cat_indices = {c: 0 for c in clean_categories}
    while len(selected) < count:
        progressed = False
        for c in clean_categories:
            cat_pool = by_cat.get(c, [])
            while cat_indices[c] < len(cat_pool):
                q = cat_pool[cat_indices[c]]
                cat_indices[c] += 1
                if q.id not in seen_ids:
                    selected.append(q)
                    seen_ids.add(q.id)
                    progressed = True
                    break
            if len(selected) >= count:
                break
        if not progressed:
            break

    if not selected:
        raise AptitudeServiceError('Unable to assemble aptitude questions for this selection.', status_code=400)

    total_q = len(selected)
    attempt = AptitudeTestAttempt.objects.create(
        student=profile,
        mode=mode if mode in APTITUDE_MODES else AptitudeTestAttempt.Mode.PRACTICE,
        selected_categories=clean_categories,
        target_topics=clean_target_topics,
        difficulty=clean_difficulty,
        question_count=total_q,
        time_limit_seconds=total_q * SECONDS_PER_QUESTION,
        status=AptitudeTestAttempt.Status.IN_PROGRESS,
        question_ids=[q.id for q in selected],
        total_questions=total_q,
    )
    return attempt


def submit_aptitude_attempt(
    attempt: AptitudeTestAttempt,
    *,
    submitted_answers: dict[str, str],
    duration_seconds: int = 0,
) -> AptitudeTestAttempt:
    """Grade an owned aptitude attempt strictly server-side and generate improvement feedback."""
    with transaction.atomic():
        locked = AptitudeTestAttempt.objects.select_for_update().get(pk=attempt.pk)
        if locked.status == AptitudeTestAttempt.Status.COMPLETED:
            raise AptitudeServiceError('This aptitude test attempt has already been submitted.', status_code=409)

        q_ids = [int(qid) for qid in (locked.question_ids or [])]
        q_map = {q.id: q for q in AptitudeQuestion.objects.filter(id__in=q_ids)}

        normalized_answers: dict[str, str] = {}
        for raw_k, raw_v in (submitted_answers or {}).items():
            try:
                k_int = int(raw_k)
            except (TypeError, ValueError):
                continue
            if k_int not in q_map:
                continue
            choice = str(raw_v or '').strip().upper()
            if choice in VALID_OPTIONS:
                normalized_answers[str(k_int)] = choice

        topic_stats: dict[str, dict[str, Any]] = {}
        score_obtained = 0
        ordered_questions = [q_map[qid] for qid in q_ids if qid in q_map]
        total_questions = len(ordered_questions)

        for q in ordered_questions:
            selected_opt = normalized_answers.get(str(q.id), '')
            is_correct = bool(selected_opt and selected_opt == q.correct_option)
            if is_correct:
                score_obtained += 1

            t_entry = topic_stats.setdefault(q.topic, {
                'topic': q.topic,
                'category': q.category,
                'correct': 0,
                'total': 0,
            })
            t_entry['total'] += 1
            if is_correct:
                t_entry['correct'] += 1

        accuracy_pct = round((score_obtained / total_questions) * 100, 1) if total_questions > 0 else 0.0

        topic_breakdown: list[dict[str, Any]] = []
        weak_topics: list[str] = []
        improvement_plan: list[dict[str, Any]] = []

        for t_entry in topic_stats.values():
            t_acc = round((t_entry['correct'] / t_entry['total']) * 100, 1) if t_entry['total'] > 0 else 0.0
            is_weak = t_acc < WEAK_TOPIC_THRESHOLD
            topic_breakdown.append({
                'topic': t_entry['topic'],
                'category': t_entry['category'],
                'correct': t_entry['correct'],
                'total': t_entry['total'],
                'accuracy_percentage': t_acc,
                'is_weak': is_weak,
            })
            if is_weak:
                weak_topics.append(t_entry['topic'])
                improvement_plan.append({
                    'topic': t_entry['topic'],
                    'category': t_entry['category'],
                    'current_accuracy': t_acc,
                    'recommendation': TOPIC_IMPROVEMENT_TIPS.get(
                        t_entry['topic'],
                        f'Review foundational concepts in {t_entry["topic"]} and retake a focused practice drill.',
                    ),
                })

        topic_breakdown.sort(key=lambda item: (item['accuracy_percentage'], item['topic']))

        if not improvement_plan and total_questions > 0:
            improvement_plan.append({
                'topic': 'Next Challenge',
                'category': 'Overall',
                'current_accuracy': accuracy_pct,
                'recommendation': 'Strong accuracy across tested topics. Try Hard difficulty or Mixed Full Mock sets to sharpen speed.',
            })

        clamped_duration = max(0, min(int(duration_seconds or 0), locked.time_limit_seconds + 300))

        locked.answers = normalized_answers
        locked.score_obtained = score_obtained
        locked.total_questions = total_questions
        locked.accuracy_percentage = accuracy_pct
        locked.topic_breakdown = topic_breakdown
        locked.weak_topics = weak_topics
        locked.improvement_plan = improvement_plan
        locked.duration_seconds = clamped_duration
        locked.status = AptitudeTestAttempt.Status.COMPLETED
        locked.submitted_at = timezone.now()
        locked.save()
        return locked


def build_attempt_detail_payload(attempt: AptitudeTestAttempt) -> dict[str, Any]:
    """Serialize an attempt for API responses; answer keys are omitted while in_progress."""
    is_completed = attempt.status == AptitudeTestAttempt.Status.COMPLETED
    q_ids = [int(qid) for qid in (attempt.question_ids or [])]
    q_map = {q.id: q for q in AptitudeQuestion.objects.filter(id__in=q_ids)}
    ans_map = attempt.answers or {}

    questions_payload = [
        serialize_question_for_attempt(
            q_map[qid],
            include_solution=is_completed,
            selected_option=str(ans_map.get(str(qid), '')),
        )
        for qid in q_ids
        if qid in q_map
    ]

    return {
        'id': attempt.id,
        'mode': attempt.mode,
        'selected_categories': attempt.selected_categories,
        'target_topics': attempt.target_topics,
        'difficulty': attempt.difficulty,
        'question_count': attempt.question_count,
        'time_limit_seconds': attempt.time_limit_seconds,
        'status': attempt.status,
        'score_obtained': attempt.score_obtained if is_completed else 0,
        'total_questions': attempt.total_questions,
        'accuracy_percentage': attempt.accuracy_percentage if is_completed else 0.0,
        'topic_breakdown': attempt.topic_breakdown if is_completed else [],
        'weak_topics': attempt.weak_topics if is_completed else [],
        'improvement_plan': attempt.improvement_plan if is_completed else [],
        'started_at': attempt.started_at.isoformat() if attempt.started_at else None,
        'submitted_at': attempt.submitted_at.isoformat() if attempt.submitted_at else None,
        'duration_seconds': attempt.duration_seconds,
        'questions': questions_payload,
    }


def get_student_aptitude_summary(profile) -> dict[str, Any]:
    """Return student's private aptitude practice progression, weak topics, and recent attempts."""
    _ensure_aptitude_bank_seeded()

    completed = list(
        AptitudeTestAttempt.objects.filter(
            student=profile,
            status=AptitudeTestAttempt.Status.COMPLETED,
        ).order_by('-submitted_at')[:20]
    )

    tests_completed = len(completed)
    accuracies = [float(a.accuracy_percentage or 0.0) for a in completed]
    avg_acc = round(sum(accuracies) / tests_completed, 1) if tests_completed else 0.0
    best_acc = round(max(accuracies), 1) if tests_completed else 0.0
    latest_acc = round(accuracies[0], 1) if tests_completed else 0.0

    cumulative_mastery, weak_topics = _aggregate_topic_mastery(profile)

    recent_attempts = [
        {
            'id': a.id,
            'mode': a.mode,
            'selected_categories': a.selected_categories,
            'difficulty': a.difficulty,
            'score_obtained': a.score_obtained,
            'total_questions': a.total_questions,
            'accuracy_percentage': a.accuracy_percentage,
            'weak_topics': a.weak_topics,
            'submitted_at': a.submitted_at.isoformat() if a.submitted_at else None,
            'duration_seconds': a.duration_seconds,
        }
        for a in completed[:10]
    ]

    return {
        'tests_completed': tests_completed,
        'average_accuracy': avg_acc,
        'best_accuracy': best_acc,
        'latest_accuracy': latest_acc,
        'weak_topics': weak_topics,
        'cumulative_topic_mastery': cumulative_mastery,
        'recent_attempts': recent_attempts,
        'available_question_count': AptitudeQuestion.objects.filter(is_active=True).count(),
    }
