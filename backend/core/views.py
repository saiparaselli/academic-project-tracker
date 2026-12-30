from datetime import timedelta

from django.db import transaction
from django.db.models import Avg, Count, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .ai_engine import analyze_project
from .models import (
    AcademicBatch,
    AIInsightLog,
    Department,
    Feedback,
    Milestone,
    Notification,
    ProgressUpdate,
    Project,
    ProjectAssignment,
    ProjectSubmission,
    Task,
    User,
)
from .permissions import IsAdmin, IsAdminOrFaculty, user_can_access_project
from .serializers import (
    AcademicBatchSerializer,
    AIInsightLogSerializer,
    CustomTokenObtainPairSerializer,
    DepartmentSerializer,
    FeedbackSerializer,
    MilestoneSerializer,
    NotificationSerializer,
    ProgressUpdateSerializer,
    ProjectAssignmentSerializer,
    ProjectSerializer,
    ProjectSubmissionSerializer,
    RegisterSerializer,
    TaskSerializer,
    UserCreateUpdateSerializer,
    UserSerializer,
)


def create_notification(recipient, title, message, notification_type="info", sender=None, link=""):
    """Helper to safely create an in-app notification in MySQL."""
    if not recipient:
        return None
    if sender and sender.id == recipient.id:
        return None
    return Notification.objects.create(
        recipient=recipient,
        sender=sender,
        notification_type=notification_type,
        title=title,
        message=message,
        link=link,
    )


def get_accessible_projects(user):
    """Return Project queryset scoped to the user's role."""
    qs = Project.objects.select_related(
        "student", "department", "batch", "assignment", "assignment__faculty"
    )
    if user.role == User.Role.ADMIN or user.is_superuser:
        return qs
    if user.role == User.Role.FACULTY:
        return qs.filter(assignment__faculty=user, assignment__is_active=True).distinct()
    return qs.filter(student=user)


# ---------------------------------------------------------------------------
# Authentication & Public Reference Endpoints
# ---------------------------------------------------------------------------

class LoginView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    permission_classes = [permissions.AllowAny]


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # Welcome notification
        create_notification(
            recipient=user,
            title="Welcome to TrackAI Academic Platform",
            message=(
                "Your account is ready. Complete your profile and start tracking "
                "your academic projects with AI-guided insights."
            ),
            notification_type="info",
            link="/profile",
        )

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass
        return Response({"detail": "Successfully logged out."})


class ProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        allowed_fields = {
            "first_name",
            "last_name",
            "phone",
            "avatar_color",
            "roll_number",
            "employee_id",
            "department",
            "batch",
            "semester",
            "cgpa",
            "skills",
            "designation",
            "specialization",
            "bio",
        }
        data = {k: v for k, v in request.data.items() if k in allowed_fields}
        serializer = UserCreateUpdateSerializer(
            request.user, data=data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserSerializer(request.user).data)


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        old_password = request.data.get("old_password", "")
        new_password = request.data.get("new_password", "")
        if not request.user.check_password(old_password):
            return Response(
                {"old_password": "Current password is incorrect."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(new_password) < 6:
            return Response(
                {"new_password": "New password must be at least 6 characters long."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        request.user.set_password(new_password)
        request.user.save(update_fields=["password"])
        return Response({"detail": "Password updated successfully."})


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def public_meta_view(request):
    """Public department and batch lists for the registration page."""
    departments = Department.objects.filter(is_active=True).values("id", "name", "code")
    batches = AcademicBatch.objects.filter(is_active=True).values(
        "id", "name", "department_id", "semester", "academic_year"
    )
    return Response({"departments": list(departments), "batches": list(batches)})


# ---------------------------------------------------------------------------
# Reference Management (Departments & Academic Batches)
# ---------------------------------------------------------------------------

class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    search_fields = ["name", "code", "head_name"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.IsAuthenticated()]
        return [IsAdmin()]


class AcademicBatchViewSet(viewsets.ModelViewSet):
    queryset = AcademicBatch.objects.select_related("department").all()
    serializer_class = AcademicBatchSerializer
    filterset_fields = ["department", "is_active", "semester"]
    search_fields = ["name", "academic_year"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.IsAuthenticated()]
        return [IsAdmin()]


# ---------------------------------------------------------------------------
# Users Management
# ---------------------------------------------------------------------------

class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.select_related(
        "student_profile",
        "student_profile__department",
        "student_profile__batch",
        "faculty_profile",
        "faculty_profile__department",
    ).all()
    filterset_fields = ["role", "is_active"]
    search_fields = ["email", "first_name", "last_name", "username"]

    def get_permissions(self):
        if self.action in ("faculty_list", "students_list"):
            return [permissions.IsAuthenticated()]
        if self.action == "retrieve" and self.request.user.role == User.Role.FACULTY:
            return [permissions.IsAuthenticated()]
        return [IsAdmin()]

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return UserCreateUpdateSerializer
        return UserSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data)

    @action(detail=False, methods=["get"], url_path="faculty")
    def faculty_list(self, request):
        qs = self.get_queryset().filter(role=User.Role.FACULTY, is_active=True)
        return Response(UserSerializer(qs, many=True).data)

    @action(detail=False, methods=["get"], url_path="students")
    def students_list(self, request):
        user = request.user
        qs = self.get_queryset().filter(role=User.Role.STUDENT)
        if user.role == User.Role.FACULTY:
            qs = qs.filter(
                student_assignments__faculty=user,
                student_assignments__is_active=True,
            ).distinct()
        elif user.role == User.Role.STUDENT:
            qs = qs.filter(id=user.id)
        return Response(UserSerializer(qs, many=True).data)


# ---------------------------------------------------------------------------
# Projects & Guide Assignments
# ---------------------------------------------------------------------------

class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    filterset_fields = ["status", "health_status", "department", "batch", "student"]
    search_fields = ["title", "description", "tech_stack", "domain", "student__first_name", "student__last_name"]
    ordering_fields = ["updated_at", "target_end_date", "progress_percentage", "created_at"]

    def get_queryset(self):
        return get_accessible_projects(self.request.user)

    def perform_create(self, serializer):
        user = self.request.user
        extra = {}
        if user.role == User.Role.STUDENT:
            extra["student"] = user
            if hasattr(user, "student_profile"):
                if not serializer.validated_data.get("department") and user.student_profile.department:
                    extra["department"] = user.student_profile.department
                if not serializer.validated_data.get("batch") and user.student_profile.batch:
                    extra["batch"] = user.student_profile.batch
        elif not serializer.validated_data.get("student"):
            extra["student"] = user

        project = serializer.save(**extra)
        project.recalculate_progress(save=True)

        # Optional initial faculty assignment when admin/faculty supplies faculty_id
        faculty_id = self.request.data.get("faculty_id")
        if faculty_id and user.role in (User.Role.ADMIN, User.Role.FACULTY):
            faculty = User.objects.filter(id=faculty_id, role=User.Role.FACULTY).first()
            if faculty:
                ProjectAssignment.objects.update_or_create(
                    project=project,
                    defaults={
                        "faculty": faculty,
                        "student": project.student,
                        "assigned_by": user,
                        "is_active": True,
                    },
                )
                create_notification(
                    recipient=faculty,
                    sender=user,
                    title="New Project Assigned",
                    message=f"You have been assigned as guide for '{project.title}'.",
                    notification_type="assignment",
                    link=f"/projects/{project.id}",
                )

    def perform_update(self, serializer):
        project = serializer.save()
        project.recalculate_progress(save=True)

    def destroy(self, request, *args, **kwargs):
        project = self.get_object()
        if request.user.role == User.Role.STUDENT and project.student_id != request.user.id:
            return Response({"detail": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)
        if request.user.role == User.Role.FACULTY:
            return Response(
                {"detail": "Only admins or owning students can delete a project."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=["post"], permission_classes=[IsAdmin])
    def assign_guide(self, request, pk=None):
        project = self.get_object()
        faculty_id = request.data.get("faculty_id")
        notes = request.data.get("notes", "")
        faculty = get_object_or_404(User, id=faculty_id, role=User.Role.FACULTY)

        assignment, _ = ProjectAssignment.objects.update_or_create(
            project=project,
            defaults={
                "faculty": faculty,
                "student": project.student,
                "assigned_by": request.user,
                "notes": notes,
                "is_active": True,
            },
        )
        create_notification(
            recipient=faculty,
            sender=request.user,
            title="Project Guide Assignment",
            message=f"You have been assigned as guide for '{project.title}' ({project.student.full_name}).",
            notification_type="assignment",
            link=f"/projects/{project.id}",
        )
        create_notification(
            recipient=project.student,
            sender=request.user,
            title="Faculty Guide Assigned",
            message=f"{faculty.full_name} has been assigned as your guide for '{project.title}'.",
            notification_type="assignment",
            link=f"/projects/{project.id}",
        )
        return Response(ProjectAssignmentSerializer(assignment).data)

    @action(detail=True, methods=["post"])
    def recalculate(self, request, pk=None):
        project = self.get_object()
        project.recalculate_progress(save=True)
        return Response(ProjectSerializer(project).data)

    @action(detail=True, methods=["get"])
    def ai_analysis(self, request, pk=None):
        project = self.get_object()
        persist = request.query_params.get("persist", "true").lower() == "true"
        result = analyze_project(project, persist=persist)
        return Response(result)


class ProjectAssignmentViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectAssignmentSerializer
    filterset_fields = ["faculty", "student", "project", "is_active"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.IsAuthenticated()]
        return [IsAdmin()]

    def get_queryset(self):
        user = self.request.user
        qs = ProjectAssignment.objects.select_related(
            "project", "faculty", "student", "assigned_by"
        )
        if user.role == User.Role.ADMIN or user.is_superuser:
            return qs
        if user.role == User.Role.FACULTY:
            return qs.filter(faculty=user)
        return qs.filter(student=user)

    def perform_create(self, serializer):
        assignment = serializer.save(assigned_by=self.request.user)
        create_notification(
            recipient=assignment.faculty,
            sender=self.request.user,
            title="Project Guide Assignment",
            message=f"You were assigned to guide '{assignment.project.title}'.",
            notification_type="assignment",
            link=f"/projects/{assignment.project_id}",
        )
        create_notification(
            recipient=assignment.student,
            sender=self.request.user,
            title="Faculty Guide Assigned",
            message=f"{assignment.faculty.full_name} is now your guide for '{assignment.project.title}'.",
            notification_type="assignment",
            link=f"/projects/{assignment.project_id}",
        )


# ---------------------------------------------------------------------------
# Milestones & Tasks
# ---------------------------------------------------------------------------

class MilestoneViewSet(viewsets.ModelViewSet):
    serializer_class = MilestoneSerializer
    filterset_fields = ["project", "status"]
    search_fields = ["title", "description"]

    def get_queryset(self):
        projects = get_accessible_projects(self.request.user)
        return Milestone.objects.select_related("project").filter(project__in=projects)

    def perform_create(self, serializer):
        project = serializer.validated_data["project"]
        milestone = serializer.save(created_by=self.request.user)
        project.recalculate_progress(save=True)
        create_notification(
            recipient=project.student,
            sender=self.request.user,
            title="New Milestone Added",
            message=f"Milestone '{milestone.title}' (due {milestone.due_date}) added to '{project.title}'.",
            notification_type="milestone",
            link=f"/projects/{project.id}",
        )

    def perform_update(self, serializer):
        milestone = serializer.save()
        milestone.project.recalculate_progress(save=True)
        if hasattr(milestone.project, "assignment") and self.request.user.role == User.Role.STUDENT:
            create_notification(
                recipient=milestone.project.assignment.faculty,
                sender=self.request.user,
                title="Milestone Updated",
                message=f"'{milestone.title}' in '{milestone.project.title}' is now {milestone.get_status_display()}.",
                notification_type="milestone",
                link=f"/projects/{milestone.project_id}",
            )

    def perform_destroy(self, instance):
        project = instance.project
        instance.delete()
        project.recalculate_progress(save=True)


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    filterset_fields = ["project", "milestone", "status", "priority", "assigned_to"]
    search_fields = ["title", "description"]

    def get_queryset(self):
        projects = get_accessible_projects(self.request.user)
        return Task.objects.select_related("project", "milestone", "assigned_to").filter(
            project__in=projects
        )

    def perform_create(self, serializer):
        project = serializer.validated_data["project"]
        assigned_to = serializer.validated_data.get("assigned_to") or project.student
        task = serializer.save(created_by=self.request.user, assigned_to=assigned_to)
        project.recalculate_progress(save=True)
        create_notification(
            recipient=assigned_to,
            sender=self.request.user,
            title="New Task Assigned",
            message=f"Task '{task.title}' (due {task.due_date}) was added to '{project.title}'.",
            notification_type="task",
            link=f"/projects/{project.id}",
        )

    def perform_update(self, serializer):
        task = serializer.save()
        task.project.recalculate_progress(save=True)

    def perform_destroy(self, instance):
        project = instance.project
        instance.delete()
        project.recalculate_progress(save=True)


# ---------------------------------------------------------------------------
# Progress Updates
# ---------------------------------------------------------------------------

class ProgressUpdateViewSet(viewsets.ModelViewSet):
    serializer_class = ProgressUpdateSerializer
    filterset_fields = ["project", "update_type", "week_number", "author"]
    search_fields = ["title", "work_completed", "challenges"]

    def get_queryset(self):
        projects = get_accessible_projects(self.request.user)
        return ProgressUpdate.objects.select_related("project", "author").filter(
            project__in=projects
        )

    def perform_create(self, serializer):
        project = serializer.validated_data["project"]
        update = serializer.save(author=self.request.user)

        # If no milestones/tasks exist, use reported_progress directly
        if not project.milestones.exists() and not project.tasks.exists():
            project.progress_percentage = update.reported_progress
        project.recalculate_progress(save=True)

        if hasattr(project, "assignment") and project.assignment.is_active:
            create_notification(
                recipient=project.assignment.faculty,
                sender=self.request.user,
                title="New Progress Update",
                message=f"{self.request.user.full_name} logged a {update.update_type} update for '{project.title}'.",
                notification_type="info",
                link=f"/projects/{project.id}",
            )


# ---------------------------------------------------------------------------
# Project Submissions & Faculty Review
# ---------------------------------------------------------------------------

class ProjectSubmissionViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSubmissionSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filterset_fields = ["project", "submission_type", "status"]
    search_fields = ["title", "description", "review_comment"]

    def get_queryset(self):
        projects = get_accessible_projects(self.request.user)
        return ProjectSubmission.objects.select_related(
            "project", "submitted_by", "reviewed_by"
        ).filter(project__in=projects)

    def perform_create(self, serializer):
        project = serializer.validated_data["project"]
        sub_type = serializer.validated_data.get("submission_type")
        existing_count = ProjectSubmission.objects.filter(
            project=project, submission_type=sub_type
        ).count()
        submission = serializer.save(
            submitted_by=self.request.user, version=existing_count + 1
        )
        if hasattr(project, "assignment") and project.assignment.is_active:
            create_notification(
                recipient=project.assignment.faculty,
                sender=self.request.user,
                title="New Report Submission",
                message=f"'{submission.title}' (v{submission.version}) submitted for '{project.title}'.",
                notification_type="submission",
                link="/submissions",
            )

    @action(detail=True, methods=["post"], permission_classes=[IsAdminOrFaculty])
    def review(self, request, pk=None):
        submission = self.get_object()
        new_status = request.data.get("status")
        comment = request.data.get("review_comment", "").strip()
        valid_statuses = {
            ProjectSubmission.Status.APPROVED,
            ProjectSubmission.Status.REJECTED,
            ProjectSubmission.Status.REVISION_REQUESTED,
            ProjectSubmission.Status.PENDING,
        }
        if new_status not in valid_statuses:
            return Response(
                {"status": "Invalid review status."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        submission.status = new_status
        submission.review_comment = comment
        submission.reviewed_by = request.user
        submission.reviewed_at = timezone.now()
        submission.save()

        # Also create a linked Feedback entry when a comment is provided
        if comment:
            Feedback.objects.create(
                project=submission.project,
                submission=submission,
                author=request.user,
                recipient=submission.submitted_by,
                category=Feedback.Category.DOCUMENTATION,
                comment=comment,
                suggestions=request.data.get("suggestions", ""),
            )

        create_notification(
            recipient=submission.submitted_by,
            sender=request.user,
            title=f"Submission {submission.get_status_display()}",
            message=(
                f"Your submission '{submission.title}' was marked as "
                f"{submission.get_status_display()} by {request.user.full_name}."
            ),
            notification_type="submission",
            link=f"/projects/{submission.project_id}",
        )
        return Response(ProjectSubmissionSerializer(submission, context={"request": request}).data)


# ---------------------------------------------------------------------------
# Feedback & Notifications
# ---------------------------------------------------------------------------

class FeedbackViewSet(viewsets.ModelViewSet):
    serializer_class = FeedbackSerializer
    filterset_fields = ["project", "submission", "category", "author"]
    search_fields = ["comment", "suggestions"]

    def get_queryset(self):
        projects = get_accessible_projects(self.request.user)
        return Feedback.objects.select_related(
            "project", "author", "recipient", "submission"
        ).filter(project__in=projects)

    def perform_create(self, serializer):
        project = serializer.validated_data["project"]
        recipient = serializer.validated_data.get("recipient") or project.student
        fb = serializer.save(author=self.request.user, recipient=recipient)
        create_notification(
            recipient=recipient,
            sender=self.request.user,
            title="New Feedback Received",
            message=f"{self.request.user.full_name} posted {fb.get_category_display()} feedback on '{project.title}'.",
            notification_type="feedback",
            link=f"/projects/{project.id}",
        )


class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    http_method_names = ["get", "patch", "post", "delete", "head", "options"]

    def get_queryset(self):
        return Notification.objects.filter(recipient=self.request.user)

    @action(detail=False, methods=["get"])
    def unread_count(self, request):
        count = self.get_queryset().filter(is_read=False).count()
        return Response({"unread_count": count})

    @action(detail=True, methods=["post"])
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.save(update_fields=["is_read", "updated_at"])
        return Response(NotificationSerializer(notif).data)

    @action(detail=False, methods=["post"])
    def mark_all_read(self, request):
        self.get_queryset().filter(is_read=False).update(is_read=True)
        return Response({"detail": "All notifications marked as read."})


# ---------------------------------------------------------------------------
# AI Guidance Endpoints
# ---------------------------------------------------------------------------

class AIGuidanceView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        """Return portfolio-level AI guidance across all accessible projects."""
        projects = list(get_accessible_projects(request.user))
        summaries = []
        on_track = at_risk = delayed = 0
        total_risk = 0
        all_delayed_milestones = []
        all_recommended_tasks = []

        for p in projects:
            analysis = analyze_project(p, persist=False)
            if analysis["health_status"] == Project.HealthStatus.ON_TRACK:
                on_track += 1
            elif analysis["health_status"] == Project.HealthStatus.AT_RISK:
                at_risk += 1
            else:
                delayed += 1
            total_risk += analysis["risk_score"]

            for dm in analysis["delayed_milestones"]:
                all_delayed_milestones.append({**dm, "project_id": p.id, "project_title": p.title})
            for rt in analysis["recommended_tasks"][:2]:
                all_recommended_tasks.append({**rt, "project_id": p.id, "project_title": p.title})

            summaries.append(
                {
                    "project_id": p.id,
                    "project_title": p.title,
                    "student_name": p.student.full_name,
                    "progress_percentage": p.progress_percentage,
                    "health_status": analysis["health_status"],
                    "risk_score": analysis["risk_score"],
                    "delay_probability": analysis["delay_probability"],
                    "expected_progress": analysis["expected_progress"],
                    "predicted_completion_date": analysis["predicted_completion_date"],
                    "summary": analysis["summary"],
                    "weekly_summary": analysis["weekly_summary"],
                    "suggestions": analysis["suggestions"],
                    "recommended_tasks": analysis["recommended_tasks"],
                    "delayed_milestones": analysis["delayed_milestones"],
                    "stats": analysis["stats"],
                }
            )

        avg_risk = round(total_risk / len(projects)) if projects else 0
        summaries.sort(key=lambda x: x["risk_score"], reverse=True)

        return Response(
            {
                "overview": {
                    "total_analyzed": len(projects),
                    "on_track": on_track,
                    "at_risk": at_risk,
                    "delayed": delayed,
                    "average_risk_score": avg_risk,
                    "total_delayed_milestones": len(all_delayed_milestones),
                },
                "projects": summaries,
                "delayed_milestones": all_delayed_milestones[:15],
                "recommended_tasks": all_recommended_tasks[:12],
                "provider": "rule_based",
            }
        )


class AIInsightHistoryView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, project_id):
        project = get_object_or_404(Project, id=project_id)
        if not user_can_access_project(request.user, project):
            return Response({"detail": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)
        logs = AIInsightLog.objects.filter(project=project)[:10]
        return Response(AIInsightLogSerializer(logs, many=True).data)


# ---------------------------------------------------------------------------
# Role-Aware Dashboard & Analytics API
# ---------------------------------------------------------------------------

class DashboardAnalyticsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        today = timezone.localdate()
        projects = get_accessible_projects(user)
        project_ids = list(projects.values_list("id", flat=True))

        # Core KPI metrics
        total_projects = len(project_ids)
        active_projects = projects.filter(status__in=["active", "review"]).count()
        completed_projects = projects.filter(status="completed").count()
        delayed_projects = projects.filter(health_status="delayed").exclude(status="completed").count()
        at_risk_projects = projects.filter(health_status="at_risk").exclude(status="completed").count()
        on_track_projects = projects.filter(health_status="on_track").count()

        avg_progress = projects.aggregate(avg=Avg("progress_percentage"))["avg"] or 0
        overall_completion = round(avg_progress)

        tasks_qs = Task.objects.filter(project_id__in=project_ids)
        pending_tasks = tasks_qs.exclude(status="completed").count()
        completed_tasks = tasks_qs.filter(status="completed").count()
        overdue_tasks = tasks_qs.exclude(status="completed").filter(due_date__lt=today).count()

        milestones_qs = Milestone.objects.filter(project_id__in=project_ids)
        submissions_qs = ProjectSubmission.objects.filter(project_id__in=project_ids)
        pending_submissions = submissions_qs.filter(status="pending").count()

        # Weekly progress trend (last 8 weeks from ProgressUpdate logs)
        weekly_data = []
        for week_offset in range(7, -1, -1):
            week_end = today - timedelta(days=week_offset * 7)
            week_start = week_end - timedelta(days=6)
            label = week_end.strftime("%b %d")
            updates_in_week = ProgressUpdate.objects.filter(
                project_id__in=project_ids,
                log_date__range=(week_start, week_end),
            )
            avg_rep = updates_in_week.aggregate(avg=Avg("reported_progress"))["avg"]
            hours = updates_in_week.aggregate(total=Sum("hours_spent"))["total"] or 0
            completed_in_week = tasks_qs.filter(
                status="completed",
                completed_at__date__range=(week_start, week_end),
            ).count()
            weekly_data.append(
                {
                    "week": label,
                    "progress": round(avg_rep) if avg_rep is not None else None,
                    "hours": round(float(hours), 1),
                    "tasks_completed": completed_in_week,
                    "updates_count": updates_in_week.count(),
                }
            )

        # Fill gaps forward so the progress curve renders cleanly from real DB values
        last_known = overall_completion if not any(w["progress"] is not None for w in weekly_data) else 0
        for w in weekly_data:
            if w["progress"] is None:
                w["progress"] = last_known
            else:
                last_known = w["progress"]

        # Project status distribution
        status_map = dict(Project.Status.choices)
        status_counts = (
            projects.values("status").annotate(count=Count("id")).order_by("status")
        )
        status_distribution = [
            {"name": status_map.get(item["status"], item["status"]), "value": item["count"], "key": item["status"]}
            for item in status_counts
        ]

        # Project health distribution
        health_distribution = [
            {"name": "On Track", "value": on_track_projects, "color": "#10B981"},
            {"name": "At Risk", "value": at_risk_projects, "color": "#F59E0B"},
            {"name": "Delayed", "value": delayed_projects, "color": "#EF4444"},
        ]

        # Upcoming deadlines (milestones + tasks due within next 30 days or overdue)
        upcoming_milestones = (
            milestones_qs.select_related("project")
            .exclude(status="completed")
            .order_by("due_date")[:8]
        )
        upcoming_deadlines = [
            {
                "id": m.id,
                "type": "milestone",
                "title": m.title,
                "project_id": m.project_id,
                "project_title": m.project.title,
                "due_date": str(m.due_date),
                "status": m.status,
                "is_overdue": m.is_overdue,
                "days_left": (m.due_date - today).days,
            }
            for m in upcoming_milestones
        ]

        # Student performance leaderboard (top/assigned students)
        student_performance = []
        for p in projects.select_related("student").order_by("-progress_percentage")[:10]:
            student_performance.append(
                {
                    "project_id": p.id,
                    "project_title": p.title,
                    "student_name": p.student.full_name,
                    "progress": p.progress_percentage,
                    "health_status": p.health_status,
                    "status": p.status,
                    "completed_tasks": p.tasks.filter(status="completed").count(),
                    "total_tasks": p.tasks.count(),
                }
            )

        # Department breakdown (Admin & Faculty analytics)
        department_stats = []
        if user.role in (User.Role.ADMIN, User.Role.FACULTY) or user.is_superuser:
            for d in Department.objects.all():
                dp = projects.filter(department=d)
                if dp.exists() or user.role == User.Role.ADMIN:
                    department_stats.append(
                        {
                            "department": d.code,
                            "name": d.name,
                            "projects": dp.count(),
                            "avg_progress": round(dp.aggregate(avg=Avg("progress_percentage"))["avg"] or 0),
                            "students": d.students.count(),
                            "faculty": d.faculty_members.count(),
                        }
                    )

        # Recent feedback & updates
        recent_feedback = Feedback.objects.filter(project_id__in=project_ids).select_related(
            "author", "project"
        )[:5]
        recent_activity = [
            {
                "id": f.id,
                "type": "feedback",
                "title": f"{f.author.full_name} reviewed {f.project.title}",
                "detail": f.comment[:110],
                "created_at": f.created_at.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "project_id": f.project_id,
            }
            for f in recent_feedback
        ]

        response_data = {
            "role": user.role,
            "kpis": {
                "total_projects": total_projects,
                "active_projects": active_projects,
                "completed_projects": completed_projects,
                "delayed_projects": delayed_projects,
                "at_risk_projects": at_risk_projects,
                "on_track_projects": on_track_projects,
                "pending_tasks": pending_tasks,
                "completed_tasks": completed_tasks,
                "overdue_tasks": overdue_tasks,
                "pending_submissions": pending_submissions,
                "overall_completion": overall_completion,
            },
            "charts": {
                "weekly_progress": weekly_data,
                "status_distribution": status_distribution,
                "health_distribution": health_distribution,
                "department_stats": department_stats,
            },
            "student_performance": student_performance,
            "upcoming_deadlines": upcoming_deadlines,
            "recent_activity": recent_activity,
        }

        if user.role == User.Role.ADMIN or user.is_superuser:
            response_data["system"] = {
                "total_users": User.objects.count(),
                "total_students": User.objects.filter(role=User.Role.STUDENT).count(),
                "total_faculty": User.objects.filter(role=User.Role.FACULTY).count(),
                "total_departments": Department.objects.count(),
                "total_batches": AcademicBatch.objects.count(),
                "unassigned_projects": Project.objects.filter(assignment__isnull=True).count(),
            }
        elif user.role == User.Role.FACULTY:
            response_data["faculty_summary"] = {
                "assigned_students": projects.values("student_id").distinct().count(),
                "pending_reviews": pending_submissions,
            }

        return Response(response_data)
