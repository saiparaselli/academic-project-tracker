from datetime import timedelta
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import Department, Milestone, Project, ProjectAssignment, Task, User


class AcademicTrackerAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.dept = Department.objects.create(name="Computer Science", code="CSE")
        self.admin = User.objects.create_superuser(
            email="admin@test.edu", password="password123", first_name="Admin", last_name="One"
        )
        self.faculty = User.objects.create_user(
            email="faculty@test.edu", password="password123", first_name="Prof", last_name="Guide", role="faculty"
        )
        self.student = User.objects.create_user(
            email="student@test.edu", password="password123", first_name="Stud", last_name="One", role="student"
        )

    def _auth(self, email, password="password123"):
        resp = self.client.post("/api/auth/login/", {"email": email, "password": password}, format="json")
        self.assertEqual(resp.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.data['access']}")
        return resp.data

    def test_register_and_profile(self):
        resp = self.client.post(
            "/api/auth/register/",
            {
                "email": "newstudent@test.edu",
                "password": "password123",
                "confirm_password": "password123",
                "first_name": "New",
                "last_name": "Student",
                "role": "student",
                "department": self.dept.id,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertIn("access", resp.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.data['access']}")
        me = self.client.get("/api/auth/me/")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.data["email"], "newstudent@test.edu")

    def test_project_workflow_and_ai_analysis(self):
        today = timezone.localdate()
        self._auth("student@test.edu")
        proj_resp = self.client.post(
            "/api/projects/",
            {
                "title": "AI Attendance System",
                "description": "Facial recognition attendance tracker.",
                "tech_stack": "React, Django, MySQL",
                "start_date": str(today - timedelta(days=30)),
                "target_end_date": str(today + timedelta(days=30)),
            },
            format="json",
        )
        self.assertEqual(proj_resp.status_code, 201)
        pid = proj_resp.data["id"]

        # Admin assigns faculty guide
        self._auth("admin@test.edu")
        assign = self.client.post(
            f"/api/projects/{pid}/assign_guide/",
            {"faculty_id": self.faculty.id},
            format="json",
        )
        self.assertEqual(assign.status_code, 200)

        # Create overdue milestone and check AI marks at_risk/delayed
        ms_resp = self.client.post(
            "/api/milestones/",
            {
                "project": pid,
                "title": "SRS Approval",
                "due_date": str(today - timedelta(days=5)),
                "weightage": 50,
                "status": "pending",
            },
            format="json",
        )
        self.assertEqual(ms_resp.status_code, 201)

        ai = self.client.get(f"/api/projects/{pid}/ai_analysis/")
        self.assertEqual(ai.status_code, 200)
        self.assertIn(ai.data["health_status"], ("at_risk", "delayed"))
        self.assertEqual(len(ai.data["delayed_milestones"]), 1)

        # Dashboard analytics
        dash = self.client.get("/api/analytics/dashboard/")
        self.assertEqual(dash.status_code, 200)
        self.assertEqual(dash.data["kpis"]["total_projects"], 1)

    def test_submission_review_flow(self):
        today = timezone.localdate()
        project = Project.objects.create(
            title="Smart Grid Monitor",
            description="Monitor energy distribution.",
            student=self.student,
            department=self.dept,
            start_date=today - timedelta(days=20),
            target_end_date=today + timedelta(days=40),
        )
        ProjectAssignment.objects.create(
            project=project, faculty=self.faculty, student=self.student, assigned_by=self.admin
        )
        self._auth("student@test.edu")
        sub = self.client.post(
            "/api/submissions/",
            {
                "project": project.id,
                "submission_type": "proposal",
                "title": "Proposal Doc",
                "external_link": "https://example.com/proposal.pdf",
            },
            format="json",
        )
        self.assertEqual(sub.status_code, 201)
        sid = sub.data["id"]

        self._auth("faculty@test.edu")
        rev = self.client.post(
            f"/api/submissions/{sid}/review/",
            {"status": "approved", "review_comment": "Well structured."},
            format="json",
        )
        self.assertEqual(rev.status_code, 200)
        self.assertEqual(rev.data["status"], "approved")
