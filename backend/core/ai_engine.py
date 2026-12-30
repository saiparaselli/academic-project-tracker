"""
AI-Guided Academic Project Progress Intelligence Engine.

Uses transparent, deterministic Python rule-driven heuristics so the platform
works completely offline without paid external AI API keys.

Architecture is designed with a clean provider interface (`analyze_project`)
so an external LLM (OpenAI / Gemini / Anthropic) can be plugged in later via
`AI_PROVIDER` and `EXTERNAL_AI_API_KEY` environment variables.
"""
from datetime import timedelta
from django.conf import settings
from django.utils import timezone

from .models import AIInsightLog, Milestone, Project, ProjectSubmission, Task


def _predict_completion_date(project, today, actual_progress, expected_progress):
    """Estimate completion date using current velocity."""
    elapsed_days = max((today - project.start_date).days, 1)
    if project.status == Project.Status.COMPLETED or actual_progress >= 100:
        return today
    if actual_progress <= 0:
        return project.target_end_date + timedelta(days=21)
    velocity_per_day = actual_progress / elapsed_days
    if velocity_per_day <= 0.05:
        return project.target_end_date + timedelta(days=30)
    remaining_progress = 100 - actual_progress
    estimated_remaining_days = round(remaining_progress / velocity_per_day)
    return today + timedelta(days=min(estimated_remaining_days, 365))


def _build_weekly_summary(project, updates, completed_tasks_week, overdue_milestones, health):
    """Generate a readable weekly executive progress summary."""
    recent_updates = updates[:5]
    total_hours = sum(float(u.hours_spent or 0) for u in recent_updates)
    update_count = len(recent_updates)
    health_label = dict(Project.HealthStatus.choices).get(health, "On Track")

    if update_count == 0:
        update_sentence = (
            "No recent progress logs were submitted in the past week. "
            "Logging regular daily or weekly updates helps maintain visibility."
        )
    else:
        latest = recent_updates[0]
        update_sentence = (
            f"Student logged {update_count} update(s) totaling {total_hours:.1f} hour(s). "
            f"Latest highlight: {latest.work_completed[:140]}"
            f"{'...' if len(latest.work_completed) > 140 else ''}"
        )

    risk_sentence = (
        f"There are {len(overdue_milestones)} delayed milestone(s) requiring immediate attention."
        if overdue_milestones
        else "All scheduled milestones are currently within acceptable deadline windows."
    )

    return (
        f"Weekly Summary for '{project.title}': Overall progress stands at "
        f"{project.progress_percentage}% with health status '{health_label}'. "
        f"{completed_tasks_week} task(s) were completed recently. {update_sentence} {risk_sentence}"
    )


def _rule_based_analyze(project):
    """Run deterministic rule-based progress, risk, and recommendation analysis."""
    today = timezone.localdate()
    milestones = list(project.milestones.order_by("order", "due_date"))
    tasks = list(project.tasks.order_by("due_date", "-priority"))
    updates = list(project.progress_updates.order_by("-log_date", "-created_at"))
    submissions = list(project.submissions.order_by("-created_at"))

    # Recalculate base progress first
    actual_progress, _ = project.recalculate_progress(save=False)

    total_days = max((project.target_end_date - project.start_date).days, 1)
    elapsed_days = max((today - project.start_date).days, 0)
    days_remaining = (project.target_end_date - today).days
    expected_progress = round(min(100.0, (elapsed_days / total_days) * 100.0))
    progress_gap = expected_progress - actual_progress

    # Delayed milestones & overdue tasks
    delayed_milestones = []
    upcoming_milestones = []
    for m in milestones:
        days_diff = (m.due_date - today).days
        if m.status != Milestone.Status.COMPLETED and days_diff < 0:
            delayed_milestones.append(
                {
                    "id": m.id,
                    "title": m.title,
                    "due_date": str(m.due_date),
                    "days_overdue": abs(days_diff),
                    "status": m.status,
                    "weightage": m.weightage,
                }
            )
        elif m.status != Milestone.Status.COMPLETED and 0 <= days_diff <= 14:
            upcoming_milestones.append((m, days_diff))

    overdue_tasks = [
        t for t in tasks if t.status != Task.Status.COMPLETED and t.due_date < today
    ]
    incomplete_tasks = [t for t in tasks if t.status != Task.Status.COMPLETED]
    completed_tasks = [t for t in tasks if t.status == Task.Status.COMPLETED]

    seven_days_ago = timezone.now() - timedelta(days=7)
    completed_tasks_week = sum(
        1 for t in completed_tasks if t.completed_at and t.completed_at >= seven_days_ago
    )

    last_update_days = (
        (today - updates[0].log_date).days if updates else max(elapsed_days, 7)
    )
    pending_revisions = [
        s
        for s in submissions
        if s.status
        in (
            ProjectSubmission.Status.REJECTED,
            ProjectSubmission.Status.REVISION_REQUESTED,
        )
    ]

    # Compute Risk Score (0-100)
    risk_score = 0
    if project.status != Project.Status.COMPLETED:
        if progress_gap > 0:
            risk_score += min(35, int(progress_gap * 1.1))
        risk_score += min(30, len(delayed_milestones) * 15)
        risk_score += min(18, len(overdue_tasks) * 6)
        if last_update_days >= 14:
            risk_score += 15
        elif last_update_days >= 7:
            risk_score += 8
        if pending_revisions:
            risk_score += min(12, len(pending_revisions) * 6)
        if days_remaining <= 10 and actual_progress < 80:
            risk_score += 15
        if days_remaining < 0 and actual_progress < 100:
            risk_score += 20
        risk_score = max(0, min(100, risk_score))

    # Delay probability
    if project.status == Project.Status.COMPLETED:
        delay_probability = 0
        health_status = Project.HealthStatus.ON_TRACK
    else:
        delay_probability = min(98, round(risk_score * 0.92 + (10 if days_remaining < 0 else 0)))
        if risk_score >= 55 or len(delayed_milestones) >= 2 or (days_remaining < 0 and actual_progress < 100):
            health_status = Project.HealthStatus.DELAYED
        elif risk_score >= 28 or len(delayed_milestones) == 1 or len(overdue_tasks) >= 2 or progress_gap >= 12:
            health_status = Project.HealthStatus.AT_RISK
        else:
            health_status = Project.HealthStatus.ON_TRACK

    predicted_completion = _predict_completion_date(
        project, today, actual_progress, expected_progress
    )

    # Sync calculated health back to Project
    project.health_status = health_status
    project.progress_percentage = actual_progress
    project.save(update_fields=["health_status", "progress_percentage", "updated_at"])

    # Build actionable suggestions
    suggestions = []
    if delayed_milestones:
        titles = ", ".join(m["title"] for m in delayed_milestones[:2])
        suggestions.append(
            {
                "priority": "high",
                "category": "Schedule Recovery",
                "title": f"Recover {len(delayed_milestones)} delayed milestone(s)",
                "detail": (
                    f"Prioritize completing '{titles}' immediately. Break remaining deliverables "
                    "into daily subtasks and schedule a quick sync with your faculty guide."
                ),
            }
        )

    if progress_gap >= 15:
        suggestions.append(
            {
                "priority": "high",
                "category": "Velocity Gap",
                "title": f"Behind planned pace by {progress_gap}%",
                "detail": (
                    f"Expected progress is {expected_progress}%, while actual progress is "
                    f"{actual_progress}%. Increase weekly focus hours by 25-35% for the next two weeks "
                    "to return to the target trajectory."
                ),
            }
        )

    if overdue_tasks:
        suggestions.append(
            {
                "priority": "medium",
                "category": "Task Management",
                "title": f"Clear {len(overdue_tasks)} overdue task(s)",
                "detail": (
                    "Review blocked or overdue tasks, update realistic deadlines, or move "
                    "completed work to review so progress metrics stay accurate."
                ),
            }
        )

    if last_update_days >= 7 and project.status != Project.Status.COMPLETED:
        suggestions.append(
            {
                "priority": "medium",
                "category": "Communication",
                "title": "Submit a fresh progress log",
                "detail": (
                    f"No progress update recorded in the last {last_update_days} day(s). "
                    "Consistent weekly logs help faculty give timely technical feedback."
                ),
            }
        )

    if pending_revisions:
        suggestions.append(
            {
                "priority": "high",
                "category": "Documentation",
                "title": "Address report revision requests",
                "detail": (
                    f"You have {len(pending_revisions)} submission(s) requiring revision or resubmission. "
                    "Review faculty comments carefully and upload an updated version."
                ),
            }
        )

    if not milestones:
        suggestions.append(
            {
                "priority": "medium",
                "category": "Planning",
                "title": "Define structured project milestones",
                "detail": (
                    "Break the project into 4-6 weighted milestones (Proposal, Design, "
                    "Core Development, Testing, Documentation) for accurate AI health tracking."
                ),
            }
        )

    if not submissions and actual_progress >= 35:
        suggestions.append(
            {
                "priority": "low",
                "category": "Documentation",
                "title": "Upload a mid-term report or SRS",
                "detail": (
                    "Your project is past 35% completion with no formal report submitted yet. "
                    "Uploading documentation early reduces end-of-semester bottlenecks."
                ),
            }
        )

    if not suggestions:
        suggestions.append(
            {
                "priority": "low",
                "category": "Momentum",
                "title": "Maintain steady execution",
                "detail": (
                    "Your project is progressing smoothly against its schedule. Continue logging "
                    "weekly updates and keep code tests and documentation aligned with milestones."
                ),
            }
        )

    # Recommend next tasks based on incomplete milestones & priority
    recommended_tasks = []
    priority_rank = {"critical": 0, "high": 1, "medium": 2, "low": 3}

    for task in sorted(
        incomplete_tasks,
        key=lambda t: (0 if t.due_date < today else 1, priority_rank.get(t.priority, 4), t.due_date),
    )[:4]:
        reason = (
            f"Overdue since {task.due_date}"
            if task.due_date < today
            else f"Due {task.due_date} ({task.get_priority_display()} priority)"
        )
        recommended_tasks.append(
            {
                "task_id": task.id,
                "title": task.title,
                "milestone": task.milestone.title if task.milestone else "General",
                "priority": task.priority,
                "due_date": str(task.due_date),
                "reason": reason,
                "source": "existing_task",
            }
        )

    # If fewer than 4 incomplete tasks, synthesize smart task suggestions from incomplete milestones
    if len(recommended_tasks) < 4:
        for m in milestones:
            if m.status != Milestone.Status.COMPLETED and len(recommended_tasks) < 5:
                recommended_tasks.append(
                    {
                        "task_id": None,
                        "title": f"Finalize deliverables & verify tests for '{m.title}'",
                        "milestone": m.title,
                        "priority": "high" if m.due_date <= today + timedelta(days=7) else "medium",
                        "due_date": str(m.due_date),
                        "reason": (
                            f"Milestone due {m.due_date} ({m.weightage}% project weight)"
                        ),
                        "source": "ai_suggested",
                    }
                )

    # If still empty and active
    if not recommended_tasks and project.status != Project.Status.COMPLETED:
        recommended_tasks.append(
            {
                "task_id": None,
                "title": "Prepare final architecture diagram & demo checklist",
                "milestone": "Final Review",
                "priority": "medium",
                "due_date": str(project.target_end_date),
                "reason": "Recommended next step before project evaluation",
                "source": "ai_suggested",
            }
        )

    # Executive summary
    if health_status == Project.HealthStatus.ON_TRACK:
        summary = (
            f"'{project.title}' is On Track at {actual_progress}% completion "
            f"(expected {expected_progress}%). Predicted completion is {predicted_completion}, "
            f"with a low delay probability of {delay_probability}%."
        )
    elif health_status == Project.HealthStatus.AT_RISK:
        summary = (
            f"'{project.title}' is At Risk at {actual_progress}% vs {expected_progress}% planned. "
            f"There is a {delay_probability}% chance of missing the {project.target_end_date} target "
            "unless pending items are accelerated this week."
        )
    else:
        summary = (
            f"'{project.title}' is currently Delayed ({actual_progress}% actual vs "
            f"{expected_progress}% expected) with {len(delayed_milestones)} overdue milestone(s). "
            f"Delay probability is {delay_probability}%; immediate guide intervention is recommended."
        )

    weekly_summary = _build_weekly_summary(
        project, updates, completed_tasks_week, delayed_milestones, health_status
    )

    return {
        "health_status": health_status,
        "risk_score": risk_score,
        "delay_probability": delay_probability,
        "expected_progress": expected_progress,
        "actual_progress": actual_progress,
        "days_remaining": days_remaining,
        "predicted_completion_date": predicted_completion,
        "summary": summary,
        "weekly_summary": weekly_summary,
        "suggestions": suggestions,
        "recommended_tasks": recommended_tasks,
        "delayed_milestones": delayed_milestones,
        "stats": {
            "total_milestones": len(milestones),
            "completed_milestones": sum(
                1 for m in milestones if m.status == Milestone.Status.COMPLETED
            ),
            "delayed_milestones_count": len(delayed_milestones),
            "total_tasks": len(tasks),
            "completed_tasks": len(completed_tasks),
            "overdue_tasks": len(overdue_tasks),
            "completed_tasks_last_7_days": completed_tasks_week,
            "days_since_last_update": last_update_days,
            "pending_revisions": len(pending_revisions),
            "upcoming_milestones_14d": len(upcoming_milestones),
        },
        "provider": "rule_based",
    }


def analyze_project(project, persist=True):
    """
    Analyze a project using the configured AI provider and optionally persist
    the result into `AIInsightLog` in MySQL.
    """
    provider = getattr(settings, "AI_PROVIDER", "rule_based")

    # Hook for future external LLM provider integration
    if provider != "rule_based" and getattr(settings, "EXTERNAL_AI_API_KEY", ""):
        # Fallback cleanly to rule-based engine until an external adapter is wired
        result = _rule_based_analyze(project)
        result["provider"] = f"{provider}_fallback"
    else:
        result = _rule_based_analyze(project)

    if persist:
        log = AIInsightLog.objects.create(
            project=project,
            health_status=result["health_status"],
            risk_score=result["risk_score"],
            delay_probability=result["delay_probability"],
            expected_progress=result["expected_progress"],
            actual_progress=result["actual_progress"],
            predicted_completion_date=result["predicted_completion_date"],
            summary=result["summary"],
            weekly_summary=result["weekly_summary"],
            suggestions=result["suggestions"],
            recommended_tasks=result["recommended_tasks"],
            delayed_milestones=result["delayed_milestones"],
            provider=result["provider"],
        )
        result["insight_id"] = log.id
        result["analyzed_at"] = log.created_at.strftime("%Y-%m-%dT%H:%M:%SZ")

    result["predicted_completion_date"] = str(result["predicted_completion_date"])
    return result
