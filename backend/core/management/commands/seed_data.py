from datetime import timedelta
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from core.ai_engine import analyze_project
from core.models import (
    AcademicBatch,
    Department,
    FacultyProfile,
    Feedback,
    Milestone,
    Notification,
    ProgressUpdate,
    Project,
    ProjectAssignment,
    ProjectSubmission,
    StudentProfile,
    Task,
    User,
)


class Command(BaseCommand):
    help = "Seed the MySQL database with realistic demo data for TrackAI Academic Project Tracker."

    @transaction.atomic
    def handle(self, *args, **options):
        today = timezone.localdate()
        self.stdout.write(self.style.NOTICE("Seeding TrackAI Academic Project Tracker database..."))

        # 1. Departments
        cse, _ = Department.objects.get_or_create(
            code="CSE",
            defaults={
                "name": "Computer Science & Engineering",
                "description": "Core software engineering, distributed systems, and intelligent applications.",
                "head_name": "Dr. Raghavendra Prasad",
            },
        )
        aids, _ = Department.objects.get_or_create(
            code="AIDS",
            defaults={
                "name": "Artificial Intelligence & Data Science",
                "description": "Machine learning, NLP, computer vision, and predictive analytics.",
                "head_name": "Dr. Meenakshi Sundaram",
            },
        )
        ece, _ = Department.objects.get_or_create(
            code="ECE",
            defaults={
                "name": "Electronics & Communication Engineering",
                "description": "Embedded systems, IoT networks, signal processing, and edge AI.",
                "head_name": "Dr. Srinivas Reddy",
            },
        )

        # 2. Academic Batches
        batch_cse_26, _ = AcademicBatch.objects.get_or_create(
            name="2023-2027",
            department=cse,
            defaults={"academic_year": "2026-2027", "semester": 8},
        )
        batch_aids_26, _ = AcademicBatch.objects.get_or_create(
            name="2023-2027",
            department=aids,
            defaults={"academic_year": "2026-2027", "semester": 8},
        )
        batch_ece_26, _ = AcademicBatch.objects.get_or_create(
            name="2023-2027",
            department=ece,
            defaults={"academic_year": "2026-2027", "semester": 8},
        )

        # 3. Admin User
        admin, created = User.objects.get_or_create(
            email="admin@trackai.edu",
            defaults={
                "first_name": "Vikram",
                "last_name": "Adithya",
                "role": User.Role.ADMIN,
                "is_staff": True,
                "is_superuser": True,
                "phone": "+91 98480 10001",
                "avatar_color": "#2563EB",
            },
        )
        if created:
            admin.set_password("Admin@123")
            admin.save()

        # 4. Faculty Users
        faculty_specs = [
            ("faculty@trackai.edu", "Priya", "Nair", "FAC-101", cse, "Associate Professor", "Full-Stack Systems & Cloud Architecture", "#7C3AED"),
            ("anitha.rao@trackai.edu", "Anitha", "Rao", "FAC-102", aids, "Professor", "Machine Learning & Explainable AI", "#6D28D9"),
            ("suresh.k@trackai.edu", "Suresh", "Kumar", "FAC-103", ece, "Assistant Professor", "IoT, Edge Computing & Embedded AI", "#4F46E5"),
        ]
        faculty_users = []
        for email, fn, ln, emp_id, dept, desig, spec, color in faculty_specs:
            fuser, fcreated = User.objects.get_or_create(
                email=email,
                defaults={
                    "first_name": fn,
                    "last_name": ln,
                    "role": User.Role.FACULTY,
                    "phone": "+91 98480 20001",
                    "avatar_color": color,
                },
            )
            if fcreated:
                fuser.set_password("Faculty@123")
                fuser.save()
            FacultyProfile.objects.get_or_create(
                user=fuser,
                defaults={
                    "employee_id": emp_id,
                    "department": dept,
                    "designation": desig,
                    "specialization": spec,
                    "max_projects": 8,
                    "bio": f"Guiding final-year major projects in {spec}.",
                },
            )
            faculty_users.append(fuser)

        # 5. Student Users
        student_specs = [
            ("student@trackai.edu", "Sai", "Kiran", "23CS001", cse, batch_cse_26, 8, 8.95, "React, Django, MySQL, Python, REST APIs", "#4F46E5"),
            ("kavya.m@trackai.edu", "Kavya", "Menon", "23AI014", aids, batch_aids_26, 8, 9.20, "Python, PyTorch, FastAPI, NLP, PostgreSQL", "#2563EB"),
            ("rohan.v@trackai.edu", "Rohan", "Varma", "23CS028", cse, batch_cse_26, 8, 8.40, "Node.js, React, Docker, Kubernetes, MongoDB", "#6366F1"),
            ("divya.s@trackai.edu", "Divya", "Sree", "23EC009", ece, batch_ece_26, 8, 8.78, "ESP32, MQTT, Python, React, Time-Series DB", "#7C3AED"),
            ("arjun.t@trackai.edu", "Arjun", "Teja", "23AI031", aids, batch_aids_26, 8, 8.15, "TensorFlow, OpenCV, Flask, React, MySQL", "#0EA5E9"),
            ("sneha.p@trackai.edu", "Sneha", "Patel", "23CS042", cse, batch_cse_26, 8, 9.45, "TypeScript, Next.js, Django, Redis, AWS", "#8B5CF6"),
        ]
        student_users = []
        for email, fn, ln, roll, dept, batch, sem, cgpa, skills, color in student_specs:
            suser, screated = User.objects.get_or_create(
                email=email,
                defaults={
                    "first_name": fn,
                    "last_name": ln,
                    "role": User.Role.STUDENT,
                    "phone": "+91 98480 30001",
                    "avatar_color": color,
                },
            )
            if screated:
                suser.set_password("Student@123")
                suser.save()
            StudentProfile.objects.get_or_create(
                user=suser,
                defaults={
                    "roll_number": roll,
                    "department": dept,
                    "batch": batch,
                    "semester": sem,
                    "cgpa": cgpa,
                    "skills": skills,
                    "bio": f"Final-year undergraduate specializing in {skills.split(',')[0]}.",
                },
            )
            student_users.append(suser)

        # Skip duplicating projects if already seeded
        if Project.objects.exists():
            self.stdout.write(self.style.WARNING("Projects already exist; skipping duplicate seed."))
            self._print_credentials()
            return

        # 6. Realistic Projects spanning On Track / At Risk / Delayed / Completed
        projects_data = [
            {
                "title": "Smart Campus Energy Analytics & Forecasting",
                "description": (
                    "Full-stack platform that ingests smart-meter telemetry from campus blocks, "
                    "detects consumption anomalies, and forecasts peak load using ensemble ML models."
                ),
                "objectives": (
                    "1. Real-time power monitoring dashboard.\n"
                    "2. Detect unusual energy spikes across hostels and labs.\n"
                    "3. Forecast weekly consumption within 8% MAPE."
                ),
                "tech_stack": "React, Django REST, MySQL, Scikit-learn, Recharts",
                "domain": "Data Analytics & Sustainability",
                "student": student_users[0],
                "faculty": faculty_users[0],
                "dept": cse,
                "batch": batch_cse_26,
                "status": Project.Status.ACTIVE,
                "start_offset": -55,
                "end_offset": 35,
                "repository_url": "https://github.com/example/smart-campus-energy",
                "milestones": [
                    ("Literature Survey & SRS", -42, 15, "completed"),
                    ("Database Schema & API Design", -28, 20, "completed"),
                    ("Forecasting Model & Pipeline", -8, 25, "completed"),
                    ("React Dashboard & Alerts", 10, 25, "in_progress"),
                    ("Testing & Final Documentation", 30, 15, "pending"),
                ],
                "progress_curve": [12, 24, 35, 48, 56, 63, 70, 76],
            },
            {
                "title": "Explainable Medical Triage Assistant (NLP)",
                "description": (
                    "Clinical symptom triage assistant using transformer embeddings with SHAP-based "
                    "explanations so doctors can audit every predicted urgency tier."
                ),
                "objectives": (
                    "1. Multi-label symptom extraction from patient notes.\n"
                    "2. Transparent feature attribution cards.\n"
                    "3. REST API with clinician review workflow."
                ),
                "tech_stack": "Python, PyTorch, FastAPI, React, MySQL",
                "domain": "Healthcare AI",
                "student": student_users[1],
                "faculty": faculty_users[1],
                "dept": aids,
                "batch": batch_aids_26,
                "status": Project.Status.ACTIVE,
                "start_offset": -60,
                "end_offset": 30,
                "repository_url": "https://github.com/example/explainable-triage-nlp",
                "milestones": [
                    ("Dataset Curation & Ethics Approval", -45, 20, "completed"),
                    ("Baseline NLP Classifier", -25, 20, "completed"),
                    ("SHAP Explainability Integration", -6, 25, "in_progress"),
                    ("Clinician Feedback UI", 12, 20, "pending"),
                    ("Evaluation Report & Viva PPT", 27, 15, "pending"),
                ],
                "progress_curve": [10, 20, 28, 35, 41, 44, 48, 52],
            },
            {
                "title": "Microservices Log Anomaly Detector",
                "description": (
                    "Automated observability platform that parses distributed container logs, "
                    "clusters error patterns, and triggers real-time Slack/in-app incidents."
                ),
                "objectives": (
                    "1. High-throughput log ingestion pipeline.\n"
                    "2. Isolation Forest anomaly detection.\n"
                    "3. Interactive timeline debugging interface."
                ),
                "tech_stack": "React, Node.js, Django, Docker, MySQL",
                "domain": "Cloud & DevOps",
                "student": student_users[2],
                "faculty": faculty_users[0],
                "dept": cse,
                "batch": batch_cse_26,
                "status": Project.Status.ACTIVE,
                "start_offset": -65,
                "end_offset": 18,
                "repository_url": "https://github.com/example/log-anomaly-detector",
                "milestones": [
                    ("Architecture & Tooling Selection", -50, 15, "completed"),
                    ("Log Collector Service", -32, 25, "delayed"),
                    ("Anomaly Detection Engine", -12, 25, "delayed"),
                    ("Frontend Incident Console", 5, 20, "pending"),
                    ("Load Testing & Final Report", 16, 15, "pending"),
                ],
                "progress_curve": [8, 14, 18, 20, 22, 24, 25, 27],
            },
            {
                "title": "IoT Precision Irrigation Controller",
                "description": (
                    "Smart agriculture system combining soil moisture, humidity, and weather API "
                    "forecasts to automate drip irrigation zones with solar power optimization."
                ),
                "objectives": (
                    "1. Low-power ESP32 sensor mesh.\n"
                    "2. Automated relay scheduling with weather override.\n"
                    "3. Mobile-ready monitoring portal."
                ),
                "tech_stack": "ESP32, MQTT, Python, React, MySQL",
                "domain": "IoT & Smart Agriculture",
                "student": student_users[3],
                "faculty": faculty_users[2],
                "dept": ece,
                "batch": batch_ece_26,
                "status": Project.Status.REVIEW,
                "start_offset": -70,
                "end_offset": 20,
                "repository_url": "https://github.com/example/iot-precision-irrigation",
                "milestones": [
                    ("Hardware BOM & Circuit Design", -55, 20, "completed"),
                    ("Sensor Calibration & MQTT Broker", -35, 25, "completed"),
                    ("Rule Engine & Weather Integration", -18, 25, "completed"),
                    ("Web Dashboard & Field Trials", -2, 20, "completed"),
                    ("Final Thesis & Submission", 15, 10, "in_progress"),
                ],
                "progress_curve": [15, 30, 46, 59, 71, 80, 88, 92],
            },
            {
                "title": "Automated Road Defect Detection (CV)",
                "description": (
                    "Computer vision pipeline that detects potholes, cracks, and surface wear "
                    "from dashcam video frames and geo-tags repair priorities on a city map."
                ),
                "objectives": (
                    "1. YOLOv8 training on labeled road imagery.\n"
                    "2. Severity scoring per detected defect.\n"
                    "3. Geo-mapped civic repair dashboard."
                ),
                "tech_stack": "Python, OpenCV, YOLOv8, React, MySQL",
                "domain": "Computer Vision",
                "student": student_users[4],
                "faculty": faculty_users[1],
                "dept": aids,
                "batch": batch_aids_26,
                "status": Project.Status.ACTIVE,
                "start_offset": -52,
                "end_offset": 38,
                "repository_url": "https://github.com/example/road-defect-cv",
                "milestones": [
                    ("Dataset Annotation & Augmentation", -38, 20, "completed"),
                    ("YOLOv8 Model Training", -16, 25, "in_progress"),
                    ("Severity Scoring & Geo-tagging", 8, 25, "pending"),
                    ("Web Portal & Visualization", 22, 15, "pending"),
                    ("Field Demo & Report", 35, 15, "pending"),
                ],
                "progress_curve": [9, 18, 25, 31, 36, 40, 42, 46],
            },
            {
                "title": "Academic Peer Review & Rubric Portal",
                "description": (
                    "Double-blind academic peer review system supporting structured rubrics, "
                    "plagiarism flags, revision cycles, and automated grading analytics."
                ),
                "objectives": (
                    "1. Blind reviewer assignment algorithm.\n"
                    "2. Dynamic rubric builder.\n"
                    "3. Exportable evaluation summaries."
                ),
                "tech_stack": "React, Django, MySQL, JWT, Recharts",
                "domain": "EdTech & SaaS",
                "student": student_users[5],
                "faculty": faculty_users[0],
                "dept": cse,
                "batch": batch_cse_26,
                "status": Project.Status.COMPLETED,
                "start_offset": -95,
                "end_offset": -5,
                "repository_url": "https://github.com/example/peer-review-portal",
                "milestones": [
                    ("Requirements & Wireframes", -82, 15, "completed"),
                    ("Backend Models & Auth", -62, 25, "completed"),
                    ("Review Workflow Engine", -38, 25, "completed"),
                    ("Analytics & PDF Export", -18, 20, "completed"),
                    ("Final QA & Deployment", -6, 15, "completed"),
                ],
                "progress_curve": [18, 34, 52, 68, 79, 89, 96, 100],
            },
        ]

        for idx, pdata in enumerate(projects_data):
            project = Project.objects.create(
                title=pdata["title"],
                description=pdata["description"],
                objectives=pdata["objectives"],
                tech_stack=pdata["tech_stack"],
                domain=pdata["domain"],
                student=pdata["student"],
                department=pdata["dept"],
                batch=pdata["batch"],
                status=pdata["status"],
                start_date=today + timedelta(days=pdata["start_offset"]),
                target_end_date=today + timedelta(days=pdata["end_offset"]),
                repository_url=pdata["repository_url"],
            )

            ProjectAssignment.objects.create(
                project=project,
                faculty=pdata["faculty"],
                student=pdata["student"],
                assigned_by=admin,
                notes="Assigned for Final Year Major Project Evaluation 2026-27.",
            )

            # Milestones & Tasks
            for m_order, (m_title, due_off, weight, m_status) in enumerate(pdata["milestones"], start=1):
                ms = Milestone.objects.create(
                    project=project,
                    title=m_title,
                    description=f"Deliverable phase covering {m_title.lower()} for {project.title}.",
                    due_date=today + timedelta(days=due_off),
                    weightage=weight,
                    status=m_status,
                    order=m_order,
                    created_by=pdata["faculty"],
                )
                # 2 tasks per milestone
                t_status_1 = "completed" if m_status == "completed" else ("in_progress" if m_status == "in_progress" else "todo")
                t_status_2 = "completed" if m_status == "completed" else ("review" if m_status == "in_progress" else "todo")
                priority = "high" if m_status in ("delayed", "in_progress") else "medium"
                Task.objects.create(
                    project=project,
                    milestone=ms,
                    title=f"Implement core components for {m_title}",
                    description=f"Complete primary implementation deliverable for '{m_title}'.",
                    priority=priority,
                    status=t_status_1,
                    due_date=today + timedelta(days=due_off - 3),
                    assigned_to=pdata["student"],
                    created_by=pdata["faculty"],
                )
                Task.objects.create(
                    project=project,
                    milestone=ms,
                    title=f"Validate & document {m_title}",
                    description=f"Write verification notes and attach test evidence for '{m_title}'.",
                    priority="medium" if priority != "high" else "critical" if m_status == "delayed" else "high",
                    status=t_status_2,
                    due_date=today + timedelta(days=due_off),
                    assigned_to=pdata["student"],
                    created_by=pdata["faculty"],
                )

            # 8 weekly Progress Updates for realistic Recharts trend lines
            for w_idx, pct in enumerate(pdata["progress_curve"]):
                week_offset = 7 - w_idx
                log_date = today - timedelta(days=week_offset * 7 + 1)
                hours = 9.0 + ((idx + w_idx) % 6) * 2.0
                ProgressUpdate.objects.create(
                    project=project,
                    author=pdata["student"],
                    update_type=ProgressUpdate.UpdateType.WEEKLY,
                    title=f"Week {w_idx + 1} Progress Log",
                    work_completed=(
                        f"Progressed project deliverables to {pct}% completion, focusing on "
                        f"milestone reviews, API integration, and test validation."
                    ),
                    challenges=(
                        "Tuning model accuracy and finalizing API edge cases."
                        if pct < 80
                        else "Minor formatting adjustments in final documentation."
                    ),
                    next_plan=(
                        "Complete upcoming milestone tasks and prepare guide review notes."
                        if pct < 100
                        else "Final demo rehearsal complete."
                    ),
                    reported_progress=pct,
                    hours_spent=hours,
                    week_number=w_idx + 1,
                    log_date=log_date,
                )

            # Project Submissions
            sub1 = ProjectSubmission.objects.create(
                project=project,
                submitted_by=pdata["student"],
                submission_type=ProjectSubmission.SubmissionType.PROPOSAL,
                title=f"{project.title} - Proposal v1",
                description="Initial problem statement, objectives, scope, and technology stack.",
                external_link=pdata["repository_url"],
                version=1,
                status=ProjectSubmission.Status.APPROVED,
                reviewed_by=pdata["faculty"],
                review_comment="Clear problem definition and well-scoped architecture. Approved to proceed.",
                reviewed_at=timezone.now() - timedelta(days=30),
            )

            if idx in (0, 3, 5):
                sub_status = "approved" if idx == 5 else "pending"
                ProjectSubmission.objects.create(
                    project=project,
                    submitted_by=pdata["student"],
                    submission_type=ProjectSubmission.SubmissionType.MID_REPORT,
                    title=f"{project.title} - Mid-Term Report",
                    description="System architecture, ER diagrams, implementation progress, and test screenshots.",
                    external_link=pdata["repository_url"],
                    version=1,
                    status=sub_status,
                    reviewed_by=pdata["faculty"] if sub_status == "approved" else None,
                    review_comment="Excellent documentation and test coverage." if sub_status == "approved" else "",
                    reviewed_at=timezone.now() - timedelta(days=4) if sub_status == "approved" else None,
                )
            elif idx in (1, 2):
                ProjectSubmission.objects.create(
                    project=project,
                    submitted_by=pdata["student"],
                    submission_type=ProjectSubmission.SubmissionType.SRS,
                    title=f"{project.title} - SRS Document",
                    description="Software Requirements Specification with functional and non-functional requirements.",
                    external_link=pdata["repository_url"],
                    version=1,
                    status=ProjectSubmission.Status.REVISION_REQUESTED,
                    reviewed_by=pdata["faculty"],
                    review_comment="Please add detailed sequence diagrams and error-handling specifications.",
                    reviewed_at=timezone.now() - timedelta(days=5),
                )

            # Feedback
            Feedback.objects.create(
                project=project,
                submission=sub1,
                author=pdata["faculty"],
                recipient=pdata["student"],
                category=Feedback.Category.TECHNICAL,
                rating=5 if idx in (0, 3, 5) else 4 if idx == 4 else 3,
                comment=(
                    "Strong technical foundation. Keep commit history clean and link PRs to milestones."
                    if idx in (0, 3, 5)
                    else "Good concept, but please accelerate upcoming milestone deliverables and log blockers early."
                ),
                suggestions="Include benchmark metrics and automated unit test reports in the next review.",
            )

            # Recalculate & persist AI Insight Log in MySQL
            analyze_project(project, persist=True)

            # Seed sample notifications
            Notification.objects.create(
                recipient=pdata["student"],
                sender=pdata["faculty"],
                notification_type="feedback",
                title=f"Guide Feedback on '{project.title}'",
                message=f"{pdata['faculty'].full_name} posted new technical feedback on your project.",
                link=f"/projects/{project.id}",
                is_read=(idx % 2 == 0),
            )
            Notification.objects.create(
                recipient=pdata["student"],
                sender=None,
                notification_type="ai",
                title="AI Progress Health Check Updated",
                message=f"Latest AI health status for '{project.title}': {project.get_health_status_display()} ({project.progress_percentage}%).",
                link="/ai-guidance",
                is_read=False,
            )

        # Admin notification
        Notification.objects.create(
            recipient=admin,
            notification_type="alert",
            title="Delayed Project Alert",
            message="AI Guidance flagged 1 delayed project requiring faculty guide check-in.",
            link="/ai-guidance",
            is_read=False,
        )

        # Faculty notification
        Notification.objects.create(
            recipient=faculty_users[0],
            notification_type="submission",
            title="Report Awaiting Review",
            message="Mid-Term Report for 'Smart Campus Energy Analytics & Forecasting' is pending review.",
            link="/submissions",
            is_read=False,
        )

        self.stdout.write(self.style.SUCCESS("Seed data created successfully in MySQL!"))
        self._print_credentials()

    def _print_credentials(self):
        self.stdout.write("\nDemo Login Credentials:")
        self.stdout.write("  Admin   : admin@trackai.edu    / Admin@123")
        self.stdout.write("  Faculty : faculty@trackai.edu  / Faculty@123")
        self.stdout.write("  Student : student@trackai.edu  / Student@123")
