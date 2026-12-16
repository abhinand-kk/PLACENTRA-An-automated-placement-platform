#!/usr/bin/env bash
# Exit on error
set -o errexit

# Install production dependencies
pip install -r requirements.txt

# Collect static assets for WhiteNoise
python manage.py collectstatic --no-input

# Apply database migrations
python manage.py migrate --no-input

# Seed verified institutions (idempotent, safe to rerun)
python manage.py seed_verified_institutions

# Seed required master data (HiringType, EmploymentType, WorkMode, etc. idempotent, safe to rerun)
python manage.py seed_master_data

# Seed verified official company career opportunities (idempotent, safe to rerun)
python manage.py seed_public_reference_jobs

# Seed curated fallback interview question bank (idempotent, safe to rerun)
python manage.py seed_interview_question_bank

# Seed curated aptitude practice MCQ bank (idempotent, safe to rerun)
python manage.py seed_aptitude_question_bank



