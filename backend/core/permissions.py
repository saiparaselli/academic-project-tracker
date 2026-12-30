from rest_framework.permissions import BasePermission


class IsAdmin(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == "admin" or request.user.is_superuser)
        )


class IsFaculty(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "faculty"
        )


class IsStudent(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "student"
        )


class IsAdminOrFaculty(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (
                request.user.role in ("admin", "faculty")
                or request.user.is_superuser
            )
        )


def user_can_access_project(user, project):
    """Return True if user is admin, assigned faculty guide, or owning student."""
    if not user or not user.is_authenticated:
        return False
    if user.role == "admin" or user.is_superuser:
        return True
    if user.role == "student":
        return project.student_id == user.id
    if user.role == "faculty":
        return hasattr(project, "assignment") and project.assignment.faculty_id == user.id
    return False
