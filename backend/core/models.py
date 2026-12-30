from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Users must have an email address.")
        email = self.normalize_email(email).lower()
        username = extra_fields.pop("username", None) or email.split("@")[0]
        base_username = username
        counter = 1
        while self.model.objects.filter(username=username).exists():
            username = f"{base_username}{counter}"
            counter += 1
        user = self.model(email=email, username=username, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("role", User.Role.ADMIN)
        return self.create_user(email, password, **extra_fields)


class User(AbstractUser, TimeStampedModel):
    class Role(models.TextChoices):
        ADMIN = "admin", "Admin"
        FACULTY = "faculty", "Faculty / Project Guide"
        STUDENT = "student", "Student"

    email = models.EmailField(unique=True, db_index=True)
    role = models.CharField(
        max_length=20, choices=Role.choices, default=Role.STUDENT, db_index=True
    )
    phone = models.CharField(max_length=20, blank=True, default="")
    avatar_color = models.CharField(max_length=20, default="#4F46E5")

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]

    objects = UserManager()

    class Meta:
        db_table = "users"
        ordering = ["-created_at"]

    @property
    def full_name(self):
        name = f"{self.first_name} {self.last_name}".strip()
        return name or self.email.split("@")[0]

    def save(self, *args, **kwargs):
        if self.email:
            self.email = self.email.lower().strip()
        if not self.username and self.email:
            base = self.email.split("@")[0]
            candidate = base
            counter = 1
            while User.objects.filter(username=candidate).exclude(pk=self.pk).exists():
                candidate = f"{base}{counter}"
                counter += 1
            self.username = candidate
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.full_name} ({self.get_role_display()})"


class Department(TimeStampedModel):
    name = models.CharField(max_length=120, unique=True)
    code = models.CharField(max_length=20, unique=True)
    description = models.TextField(blank=True, default="")
    head_name = models.CharField(max_length=120, blank=True, default="")
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "departments"
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.code})"


class AcademicBatch(TimeStampedModel):
    name = models.CharField(max_length=60)  # e.g., "2023-2027"
    department = models.ForeignKey(
        Department,
        on_delete=models.CASCADE,
        related_name="batches",
        null=True,
        blank=True,
    )
    academic_year = models.CharField(max_length=20, default="2026-2027")
    semester = models.PositiveSmallIntegerField(
        default=8, validators=[MinValueValidator(1), MaxValueValidator(10)]
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "academic_batches"
        ordering = ["-academic_year", "name"]
        unique_together = ("name", "department")

    def __str__(self):
        dept = self.department.code if self.department else "All"
        return f"{self.name} - Sem {self.semester} ({dept})"


class StudentProfile(TimeStampedModel):
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name="student_profile"
    )
    roll_number = models.CharField(max_length=40, unique=True)
    department = models.ForeignKey(
        Department,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="students",
    )
    batch = models.ForeignKey(
        AcademicBatch,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="students",
    )
    semester = models.PositiveSmallIntegerField(
        default=8, validators=[MinValueValidator(1), MaxValueValidator(10)]
    )
    cgpa = models.DecimalField(
        max_digits=4,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(10)],
    )
    skills = models.CharField(max_length=300, blank=True, default="")
    bio = models.TextField(blank=True, default="")

    class Meta:
        db_table = "student_profiles"
        ordering = ["roll_number"]

    def __str__(self):
        return f"{self.roll_number} - {self.user.full_name}"


class FacultyProfile(TimeStampedModel):
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name="faculty_profile"
    )
    employee_id = models.CharField(max_length=40, unique=True)
    department = models.ForeignKey(
        Department,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="faculty_members",
    )
    designation = models.CharField(max_length=100, default="Assistant Professor")
    specialization = models.CharField(max_length=250, blank=True, default="")
    max_projects = models.PositiveSmallIntegerField(default=8)
    bio = models.TextField(blank=True, default="")

    class Meta:
        db_table = "faculty_profiles"
        ordering = ["employee_id"]

    def __str__(self):
        return f"{self.employee_id} - {self.user.full_name}"


class Project(TimeStampedModel):
    class Status(models.TextChoices):
        PROPOSED = "proposed", "Proposed"
        ACTIVE = "active", "Active"
        REVIEW = "review", "Under Review"
        COMPLETED = "completed", "Completed"
        ON_HOLD = "on_hold", "On Hold"

    class HealthStatus(models.TextChoices):
        ON_TRACK = "on_track", "On Track"
        AT_RISK = "at_risk", "At Risk"
        DELAYED = "delayed", "Delayed"

    title = models.CharField(max_length=200)
    description = models.TextField()
    objectives = models.TextField(blank=True, default="")
    tech_stack = models.CharField(max_length=300, default="")
    domain = models.CharField(max_length=120, blank=True, default="Software Engineering")
    student = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="student_projects",
        limit_choices_to={"role": User.Role.STUDENT},
    )
    department = models.ForeignKey(
        Department,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="projects",
    )
    batch = models.ForeignKey(
        AcademicBatch,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="projects",
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.ACTIVE, db_index=True
    )
    health_status = models.CharField(
        max_length=20,
        choices=HealthStatus.choices,
        default=HealthStatus.ON_TRACK,
        db_index=True,
    )
    progress_percentage = models.PositiveSmallIntegerField(
        default=0, validators=[MinValueValidator(0), MaxValueValidator(100)]
    )
    start_date = models.DateField(default=timezone.localdate)
    target_end_date = models.DateField()
    completed_at = models.DateTimeField(null=True, blank=True)
    repository_url = models.URLField(blank=True, default="")

    class Meta:
        db_table = "projects"
        ordering = ["-updated_at"]

    def recalculate_progress(self, save=True):
        """Recalculate progress percentage and health status from milestones and tasks."""
        today = timezone.localdate()
        milestones = list(self.milestones.all())
        tasks = list(self.tasks.all())

        # Compute progress percentage
        if self.status == self.Status.COMPLETED:
            new_progress = 100
        elif milestones:
            total_weight = sum(m.weightage or 1 for m in milestones)
            earned = 0.0
            for m in milestones:
                w = m.weightage or 1
                if m.status == Milestone.Status.COMPLETED:
                    earned += w
                elif m.status == Milestone.Status.IN_PROGRESS:
                    m_tasks = [t for t in tasks if t.milestone_id == m.id]
                    if m_tasks:
                        done = sum(1 for t in m_tasks if t.status == Task.Status.COMPLETED)
                        earned += w * (done / len(m_tasks))
                    else:
                        earned += w * 0.4
            new_progress = round((earned / total_weight) * 100) if total_weight > 0 else 0
        elif tasks:
            done = sum(1 for t in tasks if t.status == Task.Status.COMPLETED)
            new_progress = round((done / len(tasks)) * 100)
        else:
            new_progress = self.progress_percentage

        self.progress_percentage = max(0, min(100, new_progress))

        # Keep milestone delayed flags up to date
        overdue_milestones = 0
        for m in milestones:
            if m.status != Milestone.Status.COMPLETED and m.due_date < today:
                overdue_milestones += 1

        overdue_tasks = sum(
            1 for t in tasks if t.status != Task.Status.COMPLETED and t.due_date < today
        )

        # Compute expected progress linearly
        total_days = max((self.target_end_date - self.start_date).days, 1)
        elapsed_days = max((today - self.start_date).days, 0)
        expected_progress = min(100.0, (elapsed_days / total_days) * 100.0)
        gap = expected_progress - self.progress_percentage

        if self.status == self.Status.COMPLETED:
            self.health_status = self.HealthStatus.ON_TRACK
            if not self.completed_at:
                self.completed_at = timezone.now()
        elif today > self.target_end_date and self.progress_percentage < 100:
            self.health_status = self.HealthStatus.DELAYED
        elif overdue_milestones >= 2 or gap >= 25:
            self.health_status = self.HealthStatus.DELAYED
        elif overdue_milestones >= 1 or overdue_tasks >= 2 or gap >= 12:
            self.health_status = self.HealthStatus.AT_RISK
        else:
            self.health_status = self.HealthStatus.ON_TRACK

        if save:
            self.save(
                update_fields=[
                    "progress_percentage",
                    "health_status",
                    "completed_at",
                    "updated_at",
                ]
            )
        return self.progress_percentage, self.health_status

    def __str__(self):
        return f"{self.title} ({self.student.full_name})"


class ProjectAssignment(TimeStampedModel):
    project = models.OneToOneField(
        Project, on_delete=models.CASCADE, related_name="assignment"
    )
    faculty = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="guided_assignments",
        limit_choices_to={"role": User.Role.FACULTY},
    )
    student = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="student_assignments",
        limit_choices_to={"role": User.Role.STUDENT},
    )
    assigned_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assignments_made",
    )
    notes = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "project_assignments"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.project.title} -> {self.faculty.full_name}"


class Milestone(TimeStampedModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        IN_PROGRESS = "in_progress", "In Progress"
        COMPLETED = "completed", "Completed"
        DELAYED = "delayed", "Delayed"

    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="milestones"
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    due_date = models.DateField()
    weightage = models.PositiveSmallIntegerField(
        default=20, validators=[MinValueValidator(1), MaxValueValidator(100)]
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    order = models.PositiveSmallIntegerField(default=1)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_milestones",
    )

    class Meta:
        db_table = "milestones"
        ordering = ["order", "due_date"]

    def save(self, *args, **kwargs):
        if self.status == self.Status.COMPLETED and not self.completed_at:
            self.completed_at = timezone.now()
        elif self.status != self.Status.COMPLETED:
            self.completed_at = None
        super().save(*args, **kwargs)

    @property
    def is_overdue(self):
        return self.status != self.Status.COMPLETED and self.due_date < timezone.localdate()

    def __str__(self):
        return f"{self.project.title} - {self.title}"


class Task(TimeStampedModel):
    class Priority(models.TextChoices):
        LOW = "low", "Low"
        MEDIUM = "medium", "Medium"
        HIGH = "high", "High"
        CRITICAL = "critical", "Critical"

    class Status(models.TextChoices):
        TODO = "todo", "To Do"
        IN_PROGRESS = "in_progress", "In Progress"
        REVIEW = "review", "In Review"
        COMPLETED = "completed", "Completed"

    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="tasks"
    )
    milestone = models.ForeignKey(
        Milestone,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tasks",
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    priority = models.CharField(
        max_length=20, choices=Priority.choices, default=Priority.MEDIUM
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.TODO, db_index=True
    )
    due_date = models.DateField()
    assigned_to = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_tasks",
    )
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_tasks",
    )
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "tasks"
        ordering = ["due_date", "-priority"]

    def save(self, *args, **kwargs):
        if self.status == self.Status.COMPLETED and not self.completed_at:
            self.completed_at = timezone.now()
        elif self.status != self.Status.COMPLETED:
            self.completed_at = None
        super().save(*args, **kwargs)

    @property
    def is_overdue(self):
        return self.status != self.Status.COMPLETED and self.due_date < timezone.localdate()

    def __str__(self):
        return f"{self.title} ({self.get_status_display()})"


class ProgressUpdate(TimeStampedModel):
    class UpdateType(models.TextChoices):
        DAILY = "daily", "Daily"
        WEEKLY = "weekly", "Weekly"

    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="progress_updates"
    )
    author = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="progress_updates"
    )
    update_type = models.CharField(
        max_length=15, choices=UpdateType.choices, default=UpdateType.WEEKLY
    )
    title = models.CharField(max_length=200)
    work_completed = models.TextField()
    challenges = models.TextField(blank=True, default="")
    next_plan = models.TextField(blank=True, default="")
    reported_progress = models.PositiveSmallIntegerField(
        default=0, validators=[MinValueValidator(0), MaxValueValidator(100)]
    )
    hours_spent = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        default=0,
        validators=[MinValueValidator(0), MaxValueValidator(168)],
    )
    week_number = models.PositiveSmallIntegerField(
        default=1, validators=[MinValueValidator(1), MaxValueValidator(52)]
    )
    log_date = models.DateField(default=timezone.localdate)

    class Meta:
        db_table = "progress_updates"
        ordering = ["-log_date", "-created_at"]

    def __str__(self):
        return f"{self.project.title} - W{self.week_number} ({self.update_type})"


class ProjectSubmission(TimeStampedModel):
    class SubmissionType(models.TextChoices):
        PROPOSAL = "proposal", "Project Proposal"
        SRS = "srs", "SRS Document"
        MID_REPORT = "mid_report", "Mid-Term Report"
        FINAL_REPORT = "final_report", "Final Report"
        PRESENTATION = "presentation", "Presentation / PPT"
        SOURCE_CODE = "code", "Source Code Archive"
        OTHER = "other", "Other Document"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending Review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        REVISION_REQUESTED = "revision_requested", "Revision Requested"

    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="submissions"
    )
    submitted_by = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="submissions"
    )
    submission_type = models.CharField(
        max_length=30, choices=SubmissionType.choices, default=SubmissionType.MID_REPORT
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    file = models.FileField(upload_to="submissions/%Y/%m/", null=True, blank=True)
    external_link = models.URLField(blank=True, default="")
    version = models.PositiveSmallIntegerField(default=1)
    status = models.CharField(
        max_length=25, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    reviewed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_submissions",
    )
    review_comment = models.TextField(blank=True, default="")
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "project_submissions"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.title} v{self.version} ({self.get_status_display()})"


class Feedback(TimeStampedModel):
    class Category(models.TextChoices):
        GENERAL = "general", "General Guidance"
        TECHNICAL = "technical", "Technical"
        DOCUMENTATION = "documentation", "Documentation"
        PRESENTATION = "presentation", "Presentation"
        MILESTONE = "milestone", "Milestone Review"

    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="feedbacks"
    )
    submission = models.ForeignKey(
        ProjectSubmission,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="feedbacks",
    )
    author = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="given_feedbacks"
    )
    recipient = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="received_feedbacks",
        null=True,
        blank=True,
    )
    category = models.CharField(
        max_length=25, choices=Category.choices, default=Category.GENERAL
    )
    rating = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
    )
    comment = models.TextField()
    suggestions = models.TextField(blank=True, default="")

    class Meta:
        db_table = "feedbacks"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Feedback by {self.author.full_name} on {self.project.title}"


class Notification(TimeStampedModel):
    class NotificationType(models.TextChoices):
        INFO = "info", "Information"
        MILESTONE = "milestone", "Milestone"
        TASK = "task", "Task"
        SUBMISSION = "submission", "Submission"
        FEEDBACK = "feedback", "Feedback"
        ALERT = "alert", "Deadline Alert"
        ASSIGNMENT = "assignment", "Guide Assignment"
        AI = "ai", "AI Guidance"

    recipient = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="notifications"
    )
    sender = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sent_notifications",
    )
    notification_type = models.CharField(
        max_length=20,
        choices=NotificationType.choices,
        default=NotificationType.INFO,
    )
    title = models.CharField(max_length=180)
    message = models.TextField()
    link = models.CharField(max_length=255, blank=True, default="")
    is_read = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = "notifications"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.title} -> {self.recipient.email}"


class AIInsightLog(TimeStampedModel):
    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="ai_insights"
    )
    health_status = models.CharField(
        max_length=20, choices=Project.HealthStatus.choices
    )
    risk_score = models.PositiveSmallIntegerField(
        default=0, validators=[MinValueValidator(0), MaxValueValidator(100)]
    )
    delay_probability = models.PositiveSmallIntegerField(
        default=0, validators=[MinValueValidator(0), MaxValueValidator(100)]
    )
    expected_progress = models.PositiveSmallIntegerField(default=0)
    actual_progress = models.PositiveSmallIntegerField(default=0)
    predicted_completion_date = models.DateField(null=True, blank=True)
    summary = models.TextField()
    weekly_summary = models.TextField(blank=True, default="")
    suggestions = models.JSONField(default=list)
    recommended_tasks = models.JSONField(default=list)
    delayed_milestones = models.JSONField(default=list)
    provider = models.CharField(max_length=40, default="rule_based")

    class Meta:
        db_table = "ai_insight_logs"
        ordering = ["-created_at"]

    def __str__(self):
        return f"AI Insight: {self.project.title} ({self.health_status}, risk {self.risk_score})"
