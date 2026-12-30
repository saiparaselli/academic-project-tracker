from django.contrib.auth import authenticate
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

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


class DepartmentSerializer(serializers.ModelSerializer):
    student_count = serializers.IntegerField(source="students.count", read_only=True)
    faculty_count = serializers.IntegerField(source="faculty_members.count", read_only=True)
    project_count = serializers.IntegerField(source="projects.count", read_only=True)

    class Meta:
        model = Department
        fields = [
            "id",
            "name",
            "code",
            "description",
            "head_name",
            "is_active",
            "student_count",
            "faculty_count",
            "project_count",
            "created_at",
            "updated_at",
        ]


class AcademicBatchSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", read_only=True)
    department_code = serializers.CharField(source="department.code", read_only=True)
    student_count = serializers.IntegerField(source="students.count", read_only=True)
    project_count = serializers.IntegerField(source="projects.count", read_only=True)

    class Meta:
        model = AcademicBatch
        fields = [
            "id",
            "name",
            "department",
            "department_name",
            "department_code",
            "academic_year",
            "semester",
            "is_active",
            "student_count",
            "project_count",
            "created_at",
            "updated_at",
        ]


class StudentProfileSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", read_only=True)
    batch_name = serializers.CharField(source="batch.name", read_only=True)

    class Meta:
        model = StudentProfile
        fields = [
            "id",
            "roll_number",
            "department",
            "department_name",
            "batch",
            "batch_name",
            "semester",
            "cgpa",
            "skills",
            "bio",
        ]


class FacultyProfileSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", read_only=True)
    assigned_projects_count = serializers.SerializerMethodField()

    class Meta:
        model = FacultyProfile
        fields = [
            "id",
            "employee_id",
            "department",
            "department_name",
            "designation",
            "specialization",
            "max_projects",
            "bio",
            "assigned_projects_count",
        ]

    def get_assigned_projects_count(self, obj):
        return obj.user.guided_assignments.filter(is_active=True).count()


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    student_profile = StudentProfileSerializer(read_only=True)
    faculty_profile = FacultyProfileSerializer(read_only=True)
    project_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "username",
            "first_name",
            "last_name",
            "full_name",
            "role",
            "phone",
            "avatar_color",
            "is_active",
            "student_profile",
            "faculty_profile",
            "project_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "username", "created_at", "updated_at"]

    def get_project_count(self, obj):
        if obj.role == User.Role.STUDENT:
            return obj.student_projects.count()
        if obj.role == User.Role.FACULTY:
            return obj.guided_assignments.filter(is_active=True).count()
        return Project.objects.count()


class UserCreateUpdateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, min_length=6)
    roll_number = serializers.CharField(write_only=True, required=False, allow_blank=True)
    employee_id = serializers.CharField(write_only=True, required=False, allow_blank=True)
    department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(), write_only=True, required=False, allow_null=True
    )
    batch = serializers.PrimaryKeyRelatedField(
        queryset=AcademicBatch.objects.all(), write_only=True, required=False, allow_null=True
    )
    semester = serializers.IntegerField(write_only=True, required=False, min_value=1, max_value=10)
    cgpa = serializers.DecimalField(
        max_digits=4, decimal_places=2, write_only=True, required=False, allow_null=True
    )
    skills = serializers.CharField(write_only=True, required=False, allow_blank=True)
    designation = serializers.CharField(write_only=True, required=False, allow_blank=True)
    specialization = serializers.CharField(write_only=True, required=False, allow_blank=True)
    max_projects = serializers.IntegerField(write_only=True, required=False, min_value=1, max_value=50)
    bio = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "password",
            "first_name",
            "last_name",
            "role",
            "phone",
            "avatar_color",
            "is_active",
            "roll_number",
            "employee_id",
            "department",
            "batch",
            "semester",
            "cgpa",
            "skills",
            "designation",
            "specialization",
            "max_projects",
            "bio",
        ]

    @transaction.atomic
    def create(self, validated_data):
        password = validated_data.pop("password", "Academic@123")
        roll_number = validated_data.pop("roll_number", "")
        employee_id = validated_data.pop("employee_id", "")
        department = validated_data.pop("department", None)
        batch = validated_data.pop("batch", None)
        semester = validated_data.pop("semester", 8)
        cgpa = validated_data.pop("cgpa", None)
        skills = validated_data.pop("skills", "")
        designation = validated_data.pop("designation", "Assistant Professor")
        specialization = validated_data.pop("specialization", "")
        max_projects = validated_data.pop("max_projects", 8)
        bio = validated_data.pop("bio", "")

        user = User.objects.create_user(password=password, **validated_data)

        if user.role == User.Role.STUDENT:
            roll = roll_number or f"STU{user.id:04d}"
            StudentProfile.objects.create(
                user=user,
                roll_number=roll,
                department=department,
                batch=batch,
                semester=semester,
                cgpa=cgpa,
                skills=skills,
                bio=bio,
            )
        elif user.role == User.Role.FACULTY:
            emp = employee_id or f"FAC{user.id:04d}"
            FacultyProfile.objects.create(
                user=user,
                employee_id=emp,
                department=department,
                designation=designation,
                specialization=specialization,
                max_projects=max_projects,
                bio=bio,
            )
        return user

    @transaction.atomic
    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        profile_keys = [
            "roll_number",
            "employee_id",
            "department",
            "batch",
            "semester",
            "cgpa",
            "skills",
            "designation",
            "specialization",
            "max_projects",
            "bio",
        ]
        profile_data = {k: validated_data.pop(k) for k in profile_keys if k in validated_data}

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()

        if instance.role == User.Role.STUDENT and profile_data:
            profile, _ = StudentProfile.objects.get_or_create(
                user=instance,
                defaults={"roll_number": profile_data.get("roll_number") or f"STU{instance.id:04d}"},
            )
            for k in ("roll_number", "department", "batch", "semester", "cgpa", "skills", "bio"):
                if k in profile_data and (k != "roll_number" or profile_data[k]):
                    setattr(profile, k, profile_data[k])
            profile.save()
        elif instance.role == User.Role.FACULTY and profile_data:
            profile, _ = FacultyProfile.objects.get_or_create(
                user=instance,
                defaults={"employee_id": profile_data.get("employee_id") or f"FAC{instance.id:04d}"},
            )
            for k in (
                "employee_id",
                "department",
                "designation",
                "specialization",
                "max_projects",
                "bio",
            ):
                if k in profile_data and (k != "employee_id" or profile_data[k]):
                    setattr(profile, k, profile_data[k])
            profile.save()
        return instance


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    confirm_password = serializers.CharField(write_only=True, min_length=6)
    roll_number = serializers.CharField(required=False, allow_blank=True)
    employee_id = serializers.CharField(required=False, allow_blank=True)
    department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(), required=False, allow_null=True
    )
    batch = serializers.PrimaryKeyRelatedField(
        queryset=AcademicBatch.objects.all(), required=False, allow_null=True
    )
    semester = serializers.IntegerField(required=False, default=8, min_value=1, max_value=10)
    designation = serializers.CharField(required=False, allow_blank=True)
    specialization = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = [
            "email",
            "password",
            "confirm_password",
            "first_name",
            "last_name",
            "role",
            "phone",
            "roll_number",
            "employee_id",
            "department",
            "batch",
            "semester",
            "designation",
            "specialization",
        ]

    def validate_email(self, value):
        value = value.lower().strip()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_role(self, value):
        if value == User.Role.ADMIN:
            raise serializers.ValidationError("Admin accounts cannot be self-registered.")
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        validated_data.pop("confirm_password")
        password = validated_data.pop("password")
        roll_number = validated_data.pop("roll_number", "").strip()
        employee_id = validated_data.pop("employee_id", "").strip()
        department = validated_data.pop("department", None)
        batch = validated_data.pop("batch", None)
        semester = validated_data.pop("semester", 8)
        designation = validated_data.pop("designation", "").strip() or "Assistant Professor"
        specialization = validated_data.pop("specialization", "").strip()

        role = validated_data.get("role", User.Role.STUDENT)
        avatar_colors = {
            User.Role.STUDENT: "#4F46E5",
            User.Role.FACULTY: "#7C3AED",
            User.Role.ADMIN: "#2563EB",
        }
        validated_data["avatar_color"] = avatar_colors.get(role, "#4F46E5")

        user = User.objects.create_user(password=password, **validated_data)

        if role == User.Role.STUDENT:
            roll = roll_number or f"STU{user.id:04d}"
            if StudentProfile.objects.filter(roll_number=roll).exists():
                roll = f"{roll}-{user.id}"
            StudentProfile.objects.create(
                user=user,
                roll_number=roll,
                department=department,
                batch=batch,
                semester=semester,
            )
        elif role == User.Role.FACULTY:
            emp = employee_id or f"FAC{user.id:04d}"
            if FacultyProfile.objects.filter(employee_id=emp).exists():
                emp = f"{emp}-{user.id}"
            FacultyProfile.objects.create(
                user=user,
                employee_id=emp,
                department=department,
                designation=designation,
                specialization=specialization,
            )
        return user


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    username_field = "email"

    def validate(self, attrs):
        email = attrs.get("email", "").lower().strip()
        password = attrs.get("password", "")
        user = authenticate(request=self.context.get("request"), email=email, password=password)
        if not user:
            raise serializers.ValidationError("Invalid email or password.")
        if not user.is_active:
            raise serializers.ValidationError("This account has been deactivated.")
        data = super().validate({"email": email, "password": password})
        data["user"] = UserSerializer(user).data
        return data


class CompactUserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "full_name", "role", "avatar_color"]


class ProjectAssignmentSerializer(serializers.ModelSerializer):
    faculty_detail = CompactUserSerializer(source="faculty", read_only=True)
    student_detail = CompactUserSerializer(source="student", read_only=True)
    project_title = serializers.CharField(source="project.title", read_only=True)
    assigned_by_name = serializers.CharField(source="assigned_by.full_name", read_only=True)

    class Meta:
        model = ProjectAssignment
        fields = [
            "id",
            "project",
            "project_title",
            "faculty",
            "faculty_detail",
            "student",
            "student_detail",
            "assigned_by",
            "assigned_by_name",
            "notes",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["assigned_by", "created_at", "updated_at"]


class MilestoneSerializer(serializers.ModelSerializer):
    project_title = serializers.CharField(source="project.title", read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)
    task_count = serializers.IntegerField(source="tasks.count", read_only=True)
    completed_task_count = serializers.SerializerMethodField()

    class Meta:
        model = Milestone
        fields = [
            "id",
            "project",
            "project_title",
            "title",
            "description",
            "due_date",
            "weightage",
            "status",
            "order",
            "is_overdue",
            "task_count",
            "completed_task_count",
            "completed_at",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_by", "completed_at", "created_at", "updated_at"]

    def get_completed_task_count(self, obj):
        return obj.tasks.filter(status=Task.Status.COMPLETED).count()


class TaskSerializer(serializers.ModelSerializer):
    project_title = serializers.CharField(source="project.title", read_only=True)
    milestone_title = serializers.CharField(source="milestone.title", read_only=True)
    assigned_to_detail = CompactUserSerializer(source="assigned_to", read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)

    class Meta:
        model = Task
        fields = [
            "id",
            "project",
            "project_title",
            "milestone",
            "milestone_title",
            "title",
            "description",
            "priority",
            "status",
            "due_date",
            "assigned_to",
            "assigned_to_detail",
            "created_by",
            "is_overdue",
            "completed_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_by", "completed_at", "created_at", "updated_at"]


class ProgressUpdateSerializer(serializers.ModelSerializer):
    project_title = serializers.CharField(source="project.title", read_only=True)
    author_detail = CompactUserSerializer(source="author", read_only=True)

    class Meta:
        model = ProgressUpdate
        fields = [
            "id",
            "project",
            "project_title",
            "author",
            "author_detail",
            "update_type",
            "title",
            "work_completed",
            "challenges",
            "next_plan",
            "reported_progress",
            "hours_spent",
            "week_number",
            "log_date",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["author", "created_at", "updated_at"]


class ProjectSubmissionSerializer(serializers.ModelSerializer):
    project_title = serializers.CharField(source="project.title", read_only=True)
    submitted_by_detail = CompactUserSerializer(source="submitted_by", read_only=True)
    reviewed_by_detail = CompactUserSerializer(source="reviewed_by", read_only=True)
    file_url = serializers.SerializerMethodField()
    file_name = serializers.SerializerMethodField()

    class Meta:
        model = ProjectSubmission
        fields = [
            "id",
            "project",
            "project_title",
            "submitted_by",
            "submitted_by_detail",
            "submission_type",
            "title",
            "description",
            "file",
            "file_url",
            "file_name",
            "external_link",
            "version",
            "status",
            "reviewed_by",
            "reviewed_by_detail",
            "review_comment",
            "reviewed_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "submitted_by",
            "version",
            "reviewed_by",
            "reviewed_at",
            "created_at",
            "updated_at",
        ]

    def get_file_url(self, obj):
        if not obj.file:
            return None
        request = self.context.get("request")
        if request:
            return request.build_absolute_uri(obj.file.url)
        return obj.file.url

    def get_file_name(self, obj):
        if not obj.file:
            return None
        return obj.file.name.split("/")[-1]


class FeedbackSerializer(serializers.ModelSerializer):
    project_title = serializers.CharField(source="project.title", read_only=True)
    author_detail = CompactUserSerializer(source="author", read_only=True)
    recipient_detail = CompactUserSerializer(source="recipient", read_only=True)
    submission_title = serializers.CharField(source="submission.title", read_only=True)

    class Meta:
        model = Feedback
        fields = [
            "id",
            "project",
            "project_title",
            "submission",
            "submission_title",
            "author",
            "author_detail",
            "recipient",
            "recipient_detail",
            "category",
            "rating",
            "comment",
            "suggestions",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["author", "created_at", "updated_at"]


class NotificationSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source="sender.full_name", read_only=True)

    class Meta:
        model = Notification
        fields = [
            "id",
            "recipient",
            "sender",
            "sender_name",
            "notification_type",
            "title",
            "message",
            "link",
            "is_read",
            "created_at",
        ]
        read_only_fields = ["recipient", "sender", "created_at"]


class AIInsightLogSerializer(serializers.ModelSerializer):
    project_title = serializers.CharField(source="project.title", read_only=True)

    class Meta:
        model = AIInsightLog
        fields = [
            "id",
            "project",
            "project_title",
            "health_status",
            "risk_score",
            "delay_probability",
            "expected_progress",
            "actual_progress",
            "predicted_completion_date",
            "summary",
            "weekly_summary",
            "suggestions",
            "recommended_tasks",
            "delayed_milestones",
            "provider",
            "created_at",
        ]


class ProjectSerializer(serializers.ModelSerializer):
    student_detail = CompactUserSerializer(source="student", read_only=True)
    faculty_detail = serializers.SerializerMethodField()
    department_name = serializers.CharField(source="department.name", read_only=True)
    department_code = serializers.CharField(source="department.code", read_only=True)
    batch_name = serializers.CharField(source="batch.name", read_only=True)
    milestones_count = serializers.IntegerField(source="milestones.count", read_only=True)
    completed_milestones_count = serializers.SerializerMethodField()
    tasks_count = serializers.IntegerField(source="tasks.count", read_only=True)
    completed_tasks_count = serializers.SerializerMethodField()
    submissions_count = serializers.IntegerField(source="submissions.count", read_only=True)
    latest_ai_risk = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = [
            "id",
            "title",
            "description",
            "objectives",
            "tech_stack",
            "domain",
            "student",
            "student_detail",
            "faculty_detail",
            "department",
            "department_name",
            "department_code",
            "batch",
            "batch_name",
            "status",
            "health_status",
            "progress_percentage",
            "start_date",
            "target_end_date",
            "completed_at",
            "repository_url",
            "milestones_count",
            "completed_milestones_count",
            "tasks_count",
            "completed_tasks_count",
            "submissions_count",
            "latest_ai_risk",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["completed_at", "created_at", "updated_at"]
        extra_kwargs = {
            "student": {"required": False},
        }

    def validate(self, attrs):
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        target_end_date = attrs.get(
            "target_end_date", getattr(self.instance, "target_end_date", None)
        )
        if start_date and target_end_date and target_end_date < start_date:
            raise serializers.ValidationError(
                {"target_end_date": "Target end date cannot be earlier than start date."}
            )
        return attrs

    def get_faculty_detail(self, obj):
        if hasattr(obj, "assignment") and obj.assignment.is_active:
            return CompactUserSerializer(obj.assignment.faculty).data
        return None

    def get_completed_milestones_count(self, obj):
        return obj.milestones.filter(status=Milestone.Status.COMPLETED).count()

    def get_completed_tasks_count(self, obj):
        return obj.tasks.filter(status=Task.Status.COMPLETED).count()

    def get_latest_ai_risk(self, obj):
        latest = obj.ai_insights.order_by("-created_at").first()
        if latest:
            return {
                "risk_score": latest.risk_score,
                "delay_probability": latest.delay_probability,
                "health_status": latest.health_status,
            }
        return None
