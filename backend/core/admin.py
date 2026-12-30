from django.contrib import admin
from .models import (
    AcademicBatch,
    AIInsightLog,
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


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("email", "first_name", "last_name", "role", "is_active", "created_at")
    list_filter = ("role", "is_active")
    search_fields = ("email", "first_name", "last_name")


admin.site.register(Department)
admin.site.register(AcademicBatch)
admin.site.register(StudentProfile)
admin.site.register(FacultyProfile)
admin.site.register(Project)
admin.site.register(ProjectAssignment)
admin.site.register(Milestone)
admin.site.register(Task)
admin.site.register(ProgressUpdate)
admin.site.register(ProjectSubmission)
admin.site.register(Feedback)
admin.site.register(Notification)
admin.site.register(AIInsightLog)
