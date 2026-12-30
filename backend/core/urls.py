from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    AcademicBatchViewSet,
    AIGuidanceView,
    AIInsightHistoryView,
    ChangePasswordView,
    DashboardAnalyticsView,
    DepartmentViewSet,
    FeedbackViewSet,
    LoginView,
    LogoutView,
    MilestoneViewSet,
    NotificationViewSet,
    ProfileView,
    ProgressUpdateViewSet,
    ProjectAssignmentViewSet,
    ProjectSubmissionViewSet,
    ProjectViewSet,
    RegisterView,
    TaskViewSet,
    UserViewSet,
    public_meta_view,
)

router = DefaultRouter()
router.register(r"departments", DepartmentViewSet, basename="department")
router.register(r"batches", AcademicBatchViewSet, basename="batch")
router.register(r"users", UserViewSet, basename="user")
router.register(r"projects", ProjectViewSet, basename="project")
router.register(r"assignments", ProjectAssignmentViewSet, basename="assignment")
router.register(r"milestones", MilestoneViewSet, basename="milestone")
router.register(r"tasks", TaskViewSet, basename="task")
router.register(r"progress-updates", ProgressUpdateViewSet, basename="progress-update")
router.register(r"submissions", ProjectSubmissionViewSet, basename="submission")
router.register(r"feedback", FeedbackViewSet, basename="feedback")
router.register(r"notifications", NotificationViewSet, basename="notification")

urlpatterns = [
    # Authentication
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", ProfileView.as_view(), name="auth-me"),
    path("auth/change-password/", ChangePasswordView.as_view(), name="auth-change-password"),
    path("auth/meta/", public_meta_view, name="auth-meta"),
    # Analytics & Dashboards
    path("analytics/dashboard/", DashboardAnalyticsView.as_view(), name="analytics-dashboard"),
    # AI Guidance
    path("ai/guidance/", AIGuidanceView.as_view(), name="ai-guidance"),
    path("ai/projects/<int:project_id>/history/", AIInsightHistoryView.as_view(), name="ai-project-history"),
    # Router endpoints
    path("", include(router.urls)),
]
