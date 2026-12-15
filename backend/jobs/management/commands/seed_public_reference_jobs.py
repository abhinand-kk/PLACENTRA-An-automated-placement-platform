"""
Django Management Command: seed_public_reference_jobs

Idempotently seeds verified off-campus / graduate & early-career reference
opportunities from official company career portals without modifying or
deleting existing records, user profiles, or campus placement jobs.
"""

import datetime
from django.core.management.base import BaseCommand
from django.db import transaction

from jobs.models import PublicReferenceJob


OFFICIAL_CAREER_OPPORTUNITIES = [
    {
        "company_name": "Tata Consultancy Services Limited",
        "company_website": "https://www.tcs.com",
        "industry": "Information Technology Services & Consulting",
        "job_title": "Graduate Software Engineer (TCS NQT - Digital & Prime Cadres)",
        "job_description": (
            "Tata Consultancy Services invites applications from MCA, B.E., B.Tech, and M.Sc (CS/IT) graduates "
            "through the National Qualifier Test (NQT). Candidates are assessed on foundation cognitive abilities and "
            "advanced programming skills. High performers qualify for elevated Digital and Prime software engineering cadres."
        ),
        "location": "Pan-India (Bengaluru, Kochi, Chennai, Hyderabad, Pune, Mumbai, Delhi-NCR)",
        "work_mode": "Hybrid / On-Site",
        "eligibility_criteria": (
            "Full-time MCA, B.Tech, B.E., or M.Sc (CS/IT) graduating students. Minimum 60% or 6.0 CGPA throughout "
            "Class X, Class XII, Diploma, UG, and PG. Maximum permitted academic gap: 24 months. No active backlogs at joining."
        ),
        "package_details": "₹3.36 LPA (Ninja) to ₹7.00 - ₹9.00 LPA (Digital & Prime Cadres)",
        "application_deadline": "Active / Scheduled NQT Cycle",
        "application_url": "https://nextstep.tcs.com",
        "source_url": "https://www.tcs.com/careers/india",
        "verified_at": datetime.date(2026, 10, 27),
    },
    {
        "company_name": "Infosys Limited",
        "company_website": "https://www.infosys.com",
        "industry": "Information Technology & Consulting Services",
        "job_title": "Systems Engineer (Graduate Campus & Off-Campus Hiring)",
        "job_description": (
            "Infosys is hiring passionate graduate engineers and MCA postgraduates for Systems Engineer, "
            "Digital Specialist Engineer (DSE), and Specialist Programmer (SP) roles. Selected candidates undergo "
            "foundational and advanced software engineering training at the Infosys Global Education Centre in Mysuru."
        ),
        "location": "Bengaluru, Mysuru, Thiruvananthapuram, Chennai, Hyderabad, Pune",
        "work_mode": "Hybrid / On-Site (Mysuru Campus Training)",
        "eligibility_criteria": (
            "Full-time MCA, B.E., B.Tech, M.E., or M.Tech in Computer Science, IT, or related streams. Consistent academic "
            "record with at least 60% or 6.0 CGPA across 10th, 12th, and Post-Graduation. Zero active backlogs at joining."
        ),
        "package_details": "₹3.60 LPA (Systems Engineer) up to ₹6.25 - ₹9.50 LPA (DSE / Specialist Programmer)",
        "application_deadline": "Active / Rolling National Intake",
        "application_url": "https://career.infosys.com/",
        "source_url": "https://www.infosys.com/careers/graduates.html",
        "verified_at": datetime.date(2026, 10, 27),
    },
    {
        "company_name": "Zoho Corporation Pvt. Ltd.",
        "company_website": "https://www.zoho.com",
        "industry": "Enterprise Software & Cloud SaaS Applications",
        "job_title": "Software Developer (Entry-Level / Product Engineering)",
        "job_description": (
            "Zoho Product Engineering teams build scalable business applications and developer platforms. "
            "The Software Developer role involves writing clean, efficient code in Java, C/C++, or JavaScript, "
            "designing database schemas, and solving real-world computing problems."
        ),
        "location": "Chennai, Tenkasi, Kottarakkara (Kerala), Coimbatore, Salem",
        "work_mode": "On-Site",
        "eligibility_criteria": (
            "Graduates / Postgraduates in MCA, B.Tech, M.Sc (CS/IT), or equivalent computing disciplines. "
            "Strong foundation in Data Structures, Algorithms, Object-Oriented Design, and hands-on coding."
        ),
        "package_details": "₹5.50 LPA to ₹8.50 LPA (commensurate with technical assessment)",
        "application_deadline": "Active / Year-Round Direct Hiring",
        "application_url": "https://careers.zohocorp.com",
        "source_url": "https://www.zoho.com/careers/",
        "verified_at": datetime.date(2026, 10, 27),
    },
    {
        "company_name": "Cognizant Technology Solutions",
        "company_website": "https://www.cognizant.com",
        "industry": "Information Technology, Consulting & Digital Engineering",
        "job_title": "Graduate Trainee Engineer / Programmer Analyst Trainee (GenC)",
        "job_description": (
            "Cognizant GenC and GenC Next programs hire fresh graduates to build digital solutions in Cloud, "
            "Full-Stack Web Development, Data Engineering, and Artificial Intelligence across enterprise engagements."
        ),
        "location": "Kochi (Infopark), Bengaluru, Chennai, Coimbatore, Hyderabad, Kolkata",
        "work_mode": "Hybrid",
        "eligibility_criteria": (
            "Full-time MCA or B.E./B.Tech graduates. Minimum 60% aggregate across 10th, 12th, UG, and PG degrees. "
            "Zero active backlogs at time of onboarding."
        ),
        "package_details": "₹4.00 LPA (GenC) to ₹6.75 LPA (GenC Next / Elevate)",
        "application_deadline": "Active / Campus Drive Cycle",
        "application_url": "https://careers.cognizant.com/global/en/campus-india",
        "source_url": "https://careers.cognizant.com/global/en",
        "verified_at": datetime.date(2026, 10, 27),
    },
    {
        "company_name": "Wipro Limited",
        "company_website": "https://www.wipro.com",
        "industry": "Information Technology & Consulting Services",
        "job_title": "Project Engineer (Elite National Talent Hunt - NTH)",
        "job_description": (
            "Wipro Elite National Talent Hunt (NTH) recruits engineering and MCA graduates for the Project Engineer role "
            "across web engineering, cloud platforms, enterprise systems, and cybersecurity."
        ),
        "location": "Pan-India (Bengaluru, Kochi, Chennai, Hyderabad, Pune, Kolkata)",
        "work_mode": "Hybrid",
        "eligibility_criteria": (
            "Full-time MCA or B.E./B.Tech graduates. 60% or 6.0 CGPA throughout 10th, 12th, and Degree/Post-Graduation. "
            "Zero backlogs upon joining."
        ),
        "package_details": "₹3.50 LPA to ₹6.50 LPA (with Turbo / Velocity elevation options)",
        "application_deadline": "Active / Annual Graduate Intake",
        "application_url": "https://careers.wipro.com/elite-national-talent-hunt",
        "source_url": "https://careers.wipro.com/",
        "verified_at": datetime.date(2026, 10, 27),
    },
    {
        "company_name": "Accenture India",
        "company_website": "https://www.accenture.com",
        "industry": "Technology Consulting & Digital Transformation",
        "job_title": "Associate Software Engineer (Packaged App Development Associate)",
        "job_description": (
            "Accenture hires early-career MCA and engineering graduates to design, build, test, and support cloud, "
            "full-stack web, ERP, and AI-enabled enterprise applications across global delivery centers in India."
        ),
        "location": "Bengaluru, Hyderabad, Chennai, Pune, Mumbai, Gurugram, Kolkata",
        "work_mode": "Hybrid",
        "eligibility_criteria": (
            "MCA, B.E., B.Tech, M.E., or M.Tech graduates across CS/IT and allied streams with no active backlogs "
            "at onboarding and strong programming fundamentals."
        ),
        "package_details": "₹4.50 LPA to ₹6.50 LPA (ASE / AASE entry bands)",
        "application_deadline": "Active / Rolling Early Careers",
        "application_url": "https://www.accenture.com/in-en/careers",
        "source_url": "https://www.accenture.com/in-en/careers",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "Capgemini India",
        "company_website": "https://www.capgemini.com",
        "industry": "IT Consulting, Cloud & Engineering Services",
        "job_title": "Software Engineer / Analyst (Fresher & Graduate Hiring)",
        "job_description": (
            "Capgemini recruits computing graduates into Software Engineering, Cloud Infrastructure, Quality Engineering, "
            "and Data Analytics practices with structured onboarding and enterprise project mentorship."
        ),
        "location": "Bengaluru, Pune, Mumbai, Chennai, Hyderabad, Noida, Kolkata",
        "work_mode": "Hybrid",
        "eligibility_criteria": (
            "MCA, B.E., or B.Tech graduates meeting academic percentage/CGPA cutoffs with zero active backlogs "
            "at the time of joining."
        ),
        "package_details": "₹4.00 LPA to ₹7.50 LPA (Analyst / Senior Analyst tracks)",
        "application_deadline": "Active / Official Careers Intake",
        "application_url": "https://www.capgemini.com/in-en/careers/",
        "source_url": "https://www.capgemini.com/in-en/careers/",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "Tech Mahindra",
        "company_website": "https://www.techmahindra.com",
        "industry": "Digital Engineering, Telecom & IT Services",
        "job_title": "Associate Software Engineer (Graduate Engineering Intake)",
        "job_description": (
            "Tech Mahindra invites applications from software engineering and MCA freshers for full-stack application "
            "development, network automation, cloud migration, and enterprise support engagements."
        ),
        "location": "Pune, Hyderabad, Bengaluru, Chennai, Noida, Kochi",
        "work_mode": "Hybrid / On-Site",
        "eligibility_criteria": (
            "MCA, B.E., or B.Tech (CS/IT/ECE) graduates with consistent academic record (60%+) and strong problem-solving "
            "in Java, Python, or JavaScript."
        ),
        "package_details": "₹3.25 LPA to ₹5.50 LPA (based on technical evaluation tier)",
        "application_deadline": "Active / Rolling Careers Portal",
        "application_url": "https://careers.techmahindra.com/",
        "source_url": "https://careers.techmahindra.com/",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "IBM India",
        "company_website": "https://www.ibm.com",
        "industry": "Enterprise Cloud, AI & Consulting",
        "job_title": "Associate Systems Engineer / Entry-Level Software Developer",
        "job_description": (
            "IBM India offers entry-level developer and systems engineering opportunities across IBM Consulting, "
            "IBM Software Labs, and Red Hat hybrid cloud technologies."
        ),
        "location": "Bengaluru, Kochi, Pune, Hyderabad, Chennai, Gurugram",
        "work_mode": "Hybrid",
        "eligibility_criteria": (
            "MCA, B.Tech, B.E., or M.Tech graduating students with strong data structures, SQL, Python/Java, "
            "and cloud fundamentals."
        ),
        "package_details": "₹4.50 LPA to ₹9.00+ LPA (role and business unit dependent)",
        "application_deadline": "Active / Official IBM Careers",
        "application_url": "https://www.ibm.com/in-en/careers",
        "source_url": "https://www.ibm.com/in-en/careers",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "Oracle India",
        "company_website": "https://www.oracle.com",
        "industry": "Enterprise Cloud Infrastructure & Database Software",
        "job_title": "Applications / Member of Technical Staff (Students & Grads)",
        "job_description": (
            "Oracle University & Graduate Hiring recruits software developers and cloud engineers to build Oracle Cloud "
            "Infrastructure (OCI), autonomous database systems, and enterprise SaaS applications."
        ),
        "location": "Bengaluru, Hyderabad, Noida, Pune, Thiruvananthapuram",
        "work_mode": "Hybrid",
        "eligibility_criteria": (
            "MCA, B.Tech, or M.Tech graduates in Computer Science / IT with strong algorithms, databases, Java/Python, "
            "and distributed systems foundations."
        ),
        "package_details": "Competitive Product Engineering Compensation (varies by role & level)",
        "application_deadline": "Active / University & Graduate Cycles",
        "application_url": "https://www.oracle.com/careers/students-grads/",
        "source_url": "https://www.oracle.com/careers/students-grads/",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "Microsoft India",
        "company_website": "https://www.microsoft.com",
        "industry": "Cloud Platforms, AI & Productivity Software",
        "job_title": "Software Engineer — University Recruiting & Internships",
        "job_description": (
            "Microsoft University Recruiting hires early-career software engineers and interns across Azure, Microsoft 365, "
            "Developer Tools, and AI Research & Engineering teams in India."
        ),
        "location": "Hyderabad, Bengaluru, Noida",
        "work_mode": "Hybrid",
        "eligibility_criteria": (
            "Students pursuing or graduating with MCA, B.Tech, M.Tech, or equivalent Computer Science degrees with strong "
            "coding, data structures, and system design foundations."
        ),
        "package_details": "Industry-leading Product Engineering Package & Benefits",
        "application_deadline": "Active / Seasonal University Openings",
        "application_url": "https://careers.microsoft.com/v2/global/en/students",
        "source_url": "https://careers.microsoft.com/v2/global/en/students",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "Google India",
        "company_website": "https://www.google.com",
        "industry": "Search, Cloud, AI & Consumer Platforms",
        "job_title": "Software Engineer, University Graduate & Student Internships",
        "job_description": (
            "Google University Programs connect graduating CS/MCA/Engineering students with full-time Software Engineering "
            "and STEP/SWE internship opportunities across Search, Android, Cloud, and AI products."
        ),
        "location": "Bengaluru, Hyderabad, Pune, Gurugram",
        "work_mode": "Hybrid",
        "eligibility_criteria": (
            "Currently enrolled or graduating MCA, B.Tech, or M.Tech students in Computer Science or related technical "
            "fields with proficiency in C++, Java, Python, or Go."
        ),
        "package_details": "Tier-1 Product Compensation + Equity & Benefits",
        "application_deadline": "Active / University Application Windows",
        "application_url": "https://www.google.com/about/careers/applications/students/",
        "source_url": "https://www.google.com/about/careers/applications/students/",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "Amazon India",
        "company_website": "https://www.amazon.jobs",
        "industry": "Cloud Computing (AWS) & E-Commerce Technology",
        "job_title": "Software Development Engineer (SDE-1 / University Grad & Intern)",
        "job_description": (
            "Amazon India hires entry-level Software Development Engineers and SDE interns to build high-scale "
            "distributed services for Amazon Retail, Payments, Logistics, and Amazon Web Services (AWS)."
        ),
        "location": "Bengaluru, Hyderabad, Chennai, Pune, Delhi-NCR",
        "work_mode": "Hybrid / On-Site",
        "eligibility_criteria": (
            "MCA, B.Tech, or M.Tech CS/IT graduates or final-year students with strong Data Structures, Algorithms, "
            "and object-oriented programming proficiency."
        ),
        "package_details": "Tier-1 Product SDE Compensation (role & location dependent)",
        "application_deadline": "Active / Official Amazon Jobs Portal",
        "application_url": "https://www.amazon.jobs/en/",
        "source_url": "https://www.amazon.jobs/en/",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "Freshworks",
        "company_website": "https://www.freshworks.com",
        "industry": "Cloud SaaS & Customer Experience Software",
        "job_title": "Software Engineer / Associate Product Developer",
        "job_description": (
            "Freshworks builds modern SaaS products for CRM, ITSM, and AI customer support. Early-career engineers work "
            "with React, Ruby on Rails, Java, Node.js, and AWS microservices."
        ),
        "location": "Chennai, Bengaluru, Hyderabad",
        "work_mode": "Hybrid",
        "eligibility_criteria": (
            "MCA, B.E., or B.Tech graduates with strong web development, REST API, SQL, and problem-solving skills."
        ),
        "package_details": "Competitive SaaS Product Engineering Package",
        "application_deadline": "Active / Official Careers Portal",
        "application_url": "https://www.freshworks.com/company/careers/",
        "source_url": "https://www.freshworks.com/company/careers/",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "Persistent Systems",
        "company_website": "https://www.persistent.com",
        "industry": "Digital Engineering & Enterprise Modernization",
        "job_title": "Software Engineer (Entry-Level & Campus Recruitment)",
        "job_description": (
            "Persistent Systems hires MCA and engineering freshers for cloud-native application engineering, "
            "Salesforce/platform development, data pipelines, and AI-assisted software delivery."
        ),
        "location": "Pune, Nagpur, Goa, Bengaluru, Hyderabad, Kochi",
        "work_mode": "Hybrid",
        "eligibility_criteria": (
            "MCA, B.E., or B.Tech (CS/IT) graduates with 60%+ aggregate and solid programming foundations in Java, "
            "Python, or JavaScript."
        ),
        "package_details": "₹4.71 LPA to ₹7.50+ LPA (role & assessment band dependent)",
        "application_deadline": "Active / Official Careers Portal",
        "application_url": "https://careers.persistent.com/",
        "source_url": "https://careers.persistent.com/",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "Flipkart",
        "company_website": "https://www.flipkart.com",
        "industry": "E-Commerce & Supply Chain Technology",
        "job_title": "Software Development Engineer 1 (SDE-1) & Runway / Campus Roles",
        "job_description": (
            "Flipkart engineering teams hire graduates and early-career developers to build scalable marketplace, "
            "payments, search, and supply chain platforms handling millions of daily transactions."
        ),
        "location": "Bengaluru",
        "work_mode": "Hybrid",
        "eligibility_criteria": (
            "MCA, B.Tech, or M.Tech graduates in Computer Science or IT with strong algorithmic problem solving "
            "and backend/frontend engineering skills."
        ),
        "package_details": "Tier-1 E-Commerce Product Compensation",
        "application_deadline": "Active / Official Flipkart Careers",
        "application_url": "https://www.flipkartcareers.com/",
        "source_url": "https://www.flipkartcareers.com/",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "Razorpay",
        "company_website": "https://razorpay.com",
        "industry": "FinTech & Digital Payments Infrastructure",
        "job_title": "Software Development Engineer (Frontend / Backend — Early Career)",
        "job_description": (
            "Razorpay builds payment gateways, neo-banking, and financial automation APIs for Indian businesses. "
            "Early-career engineers collaborate on reliable distributed Go, PHP, Python, and React systems."
        ),
        "location": "Bengaluru",
        "work_mode": "Hybrid",
        "eligibility_criteria": (
            "Graduates in MCA, B.Tech, or B.E. with strong project portfolios, clean coding practices, and API/database "
            "fundamentals."
        ),
        "package_details": "Competitive FinTech Product Compensation",
        "application_deadline": "Active / Official Careers Portal",
        "application_url": "https://razorpay.com/careers/",
        "source_url": "https://razorpay.com/careers/",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "Postman",
        "company_website": "https://www.postman.com",
        "industry": "Developer Tools & API Platform",
        "job_title": "Software Engineer (Early Career & Internships)",
        "job_description": (
            "Postman builds the world's leading API platform used by millions of developers. Engineering roles focus on "
            "JavaScript/TypeScript, Node.js, React, distributed cloud architecture, and developer workflows."
        ),
        "location": "Bengaluru",
        "work_mode": "Hybrid / Remote-Friendly",
        "eligibility_criteria": (
            "MCA, B.Tech, or CS/IT graduates and final-year students with strong full-stack JavaScript/TypeScript "
            "and API design skills."
        ),
        "package_details": "Competitive Global SaaS Product Compensation",
        "application_deadline": "Active / Official Careers Portal",
        "application_url": "https://www.postman.com/company/careers/",
        "source_url": "https://www.postman.com/company/careers/",
        "verified_at": datetime.date(2026, 12, 15),
    },
    {
        "company_name": "Atlassian",
        "company_website": "https://www.atlassian.com",
        "industry": "Enterprise Collaboration & Developer Software",
        "job_title": "Software Engineer — Early Careers & Graduate Program",
        "job_description": (
            "Atlassian Early Careers hires graduating software engineers to contribute to Jira, Confluence, Bitbucket, "
            "and cloud developer tooling with structured mentorship."
        ),
        "location": "Bengaluru / Remote (India)",
        "work_mode": "Remote / Hybrid",
        "eligibility_criteria": (
            "Graduating MCA, B.Tech, or M.Tech students in Computer Science or IT with strong coding, testing, "
            "and distributed systems fundamentals."
        ),
        "package_details": "Tier-1 Global SaaS Product Compensation",
        "application_deadline": "Active / Seasonal Early Careers",
        "application_url": "https://www.atlassian.com/company/careers/earlycareers",
        "source_url": "https://www.atlassian.com/company/careers/earlycareers",
        "verified_at": datetime.date(2026, 12, 15),
    },
]


class Command(BaseCommand):
    help = "Idempotently seeds verified official company career opportunities for Browse Jobs without altering existing data."

    def handle(self, *args, **options):
        created_count = 0
        existing_count = 0

        with transaction.atomic():
            for opp in OFFICIAL_CAREER_OPPORTUNITIES:
                _, created = PublicReferenceJob.objects.get_or_create(
                    company_name=opp["company_name"],
                    job_title=opp["job_title"],
                    defaults={
                        "company_website": opp["company_website"],
                        "industry": opp["industry"],
                        "job_description": opp["job_description"],
                        "location": opp["location"],
                        "work_mode": opp["work_mode"],
                        "eligibility_criteria": opp["eligibility_criteria"],
                        "package_details": opp["package_details"],
                        "application_deadline": opp["application_deadline"],
                        "application_url": opp["application_url"],
                        "source_url": opp["source_url"],
                        "verified_at": opp["verified_at"],
                        "is_active": True,
                        "is_reference_only": True,
                    },
                )
                if created:
                    created_count += 1
                else:
                    existing_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Public reference jobs seeded: {created_count} created, {existing_count} already existing."
            )
        )
