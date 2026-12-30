import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Flag,
  CheckSquare,
  TrendingUp,
  FileText,
  MessageSquare,
  Sparkles,
  Plus,
  Trash2,
  ExternalLink,
  RefreshCw,
  UserCheck,
  Calendar,
  AlertTriangle,
  Star,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  extractErrorMessage,
  feedbackAPI,
  milestonesAPI,
  progressAPI,
  projectsAPI,
  submissionsAPI,
  tasksAPI,
  usersAPI,
} from '../services/api';
import {
  Avatar,
  HealthBadge,
  LoadingState,
  Modal,
  ProgressBar,
  StatusBadge,
  formatDate,
  formatDateTime,
} from '../components/UI';

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState('overview');
  const [project, setProject] = useState(null);
  const [milestones, setMilestones] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [updates, setUpdates] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [ai, setAi] = useState(null);
  const [facultyList, setFacultyList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [msModal, setMsModal] = useState(false);
  const [taskModal, setTaskModal] = useState(false);
  const [progModal, setProgModal] = useState(false);
  const [subModal, setSubModal] = useState(false);
  const [fbModal, setFbModal] = useState(false);
  const [reviewSub, setReviewSub] = useState(null);
  const [guideModal, setGuideModal] = useState(false);

  const [msForm, setMsForm] = useState({ title: '', description: '', due_date: '', weightage: 20, status: 'pending', order: 1 });
  const [taskForm, setTaskForm] = useState({ title: '', description: '', milestone: '', priority: 'medium', status: 'todo', due_date: '' });
  const [progForm, setProgForm] = useState({ update_type: 'weekly', title: '', work_completed: '', challenges: '', next_plan: '', reported_progress: 0, hours_spent: 8, week_number: 1 });
  const [subForm, setSubForm] = useState({ submission_type: 'mid_report', title: '', description: '', external_link: '', file: null });
  const [fbForm, setFbForm] = useState({ category: 'technical', rating: 5, comment: '', suggestions: '' });
  const [reviewForm, setReviewForm] = useState({ status: 'approved', review_comment: '' });
  const [selectedFaculty, setSelectedFaculty] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [pRes, mRes, tRes, uRes, sRes, fRes, aiRes] = await Promise.all([
        projectsAPI.get(id),
        milestonesAPI.list({ project: id }),
        tasksAPI.list({ project: id }),
        progressAPI.list({ project: id }),
        submissionsAPI.list({ project: id }),
        feedbackAPI.list({ project: id }),
        projectsAPI.aiAnalysis(id, false),
      ]);
      setProject(pRes.data);
      setMilestones(mRes.data || []);
      setTasks(tRes.data || []);
      setUpdates(uRes.data || []);
      setSubmissions(sRes.data || []);
      setFeedbacks(fRes.data || []);
      setAi(aiRes.data);
      setProgForm((prev) => ({ ...prev, reported_progress: pRes.data.progress_percentage, week_number: (uRes.data?.length || 0) + 1 }));
      setSelectedFaculty(pRes.data.faculty_detail?.id || '');
      if (user?.role === 'admin') {
        const facRes = await usersAPI.faculty();
        setFacultyList(facRes.data || []);
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to load project workspace.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [id]);

  const runFreshAI = async () => {
    try {
      const res = await projectsAPI.aiAnalysis(id, true);
      setAi(res.data);
      const pRes = await projectsAPI.get(id);
      setProject(pRes.data);
      showToast('AI analysis refreshed and saved to MySQL!');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const addMilestone = async (e) => {
    e.preventDefault();
    try {
      await milestonesAPI.create({ ...msForm, project: Number(id), weightage: Number(msForm.weightage), order: Number(msForm.order) });
      setMsModal(false);
      setMsForm({ title: '', description: '', due_date: '', weightage: 20, status: 'pending', order: milestones.length + 2 });
      showToast('Milestone added!');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const updateMilestoneStatus = async (m, newStatus) => {
    try {
      await milestonesAPI.update(m.id, { status: newStatus });
      showToast(`Milestone marked as ${newStatus.replace('_', ' ')}.`);
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const addTask = async (e) => {
    e.preventDefault();
    try {
      await tasksAPI.create({
        ...taskForm,
        project: Number(id),
        milestone: taskForm.milestone ? Number(taskForm.milestone) : null,
      });
      setTaskModal(false);
      setTaskForm({ title: '', description: '', milestone: '', priority: 'medium', status: 'todo', due_date: '' });
      showToast('Task created!');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const updateTaskStatus = async (t, newStatus) => {
    try {
      await tasksAPI.update(t.id, { status: newStatus });
      showToast('Task status updated.');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const addProgress = async (e) => {
    e.preventDefault();
    try {
      await progressAPI.create({
        ...progForm,
        project: Number(id),
        reported_progress: Number(progForm.reported_progress),
        hours_spent: Number(progForm.hours_spent),
        week_number: Number(progForm.week_number),
      });
      setProgModal(false);
      showToast('Progress update logged!');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const addSubmission = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('project', id);
      fd.append('submission_type', subForm.submission_type);
      fd.append('title', subForm.title);
      fd.append('description', subForm.description);
      if (subForm.external_link) fd.append('external_link', subForm.external_link);
      if (subForm.file) fd.append('file', subForm.file);
      await submissionsAPI.create(fd);
      setSubModal(false);
      setSubForm({ submission_type: 'mid_report', title: '', description: '', external_link: '', file: null });
      showToast('Submission uploaded for guide review!');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      await submissionsAPI.review(reviewSub.id, reviewForm);
      setReviewSub(null);
      showToast('Submission review saved!');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const addFeedback = async (e) => {
    e.preventDefault();
    try {
      await feedbackAPI.create({ ...fbForm, project: Number(id), rating: Number(fbForm.rating) });
      setFbModal(false);
      setFbForm({ category: 'technical', rating: 5, comment: '', suggestions: '' });
      showToast('Feedback posted!');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const assignGuide = async (e) => {
    e.preventDefault();
    try {
      await projectsAPI.assignGuide(id, { faculty_id: Number(selectedFaculty) });
      setGuideModal(false);
      showToast('Faculty guide assigned!');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingState label="Loading project workspace..." />;
  if (!project) return <div className="alert alert-danger">Project not found or access denied.</div>;

  const techList = (project.tech_stack || '').split(',').map((s) => s.trim()).filter(Boolean);

  return (
    <div>
      <Link to="/projects" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 600, marginBottom: 14 }}>
        <ArrowLeft size={16} /> Back to Projects
      </Link>

      {/* Project Header Card */}
      <div className="card" style={{ marginBottom: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
              <StatusBadge status={project.status} />
              <HealthBadge status={project.health_status} />
              {project.department_code && <span className="badge badge-purple">{project.department_code}</span>}
              {project.batch_name && <span className="badge badge-neutral">Batch {project.batch_name}</span>}
            </div>
            <h1 style={{ marginBottom: 8 }}>{project.title}</h1>
            <p style={{ maxWidth: 760 }}>{project.description}</p>
          </div>
          <div className="page-actions">
            {user?.role === 'admin' && (
              <button className="btn btn-secondary btn-sm" onClick={() => setGuideModal(true)}>
                <UserCheck size={15} /> {project.faculty_detail ? 'Change Guide' : 'Assign Guide'}
              </button>
            )}
            <button className="btn btn-primary btn-sm" onClick={runFreshAI}>
              <Sparkles size={15} /> Analyze with AI
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 18, marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
          <div>
            <div style={{ fontSize: '0.73rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-light)', marginBottom: 6 }}>Student</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar name={project.student_detail?.full_name} color={project.student_detail?.avatar_color} size="sm" />
              <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{project.student_detail?.full_name}</span>
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.73rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-light)', marginBottom: 6 }}>Faculty Guide</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {project.faculty_detail ? (
                <>
                  <Avatar name={project.faculty_detail.full_name} color={project.faculty_detail.avatar_color} size="sm" />
                  <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{project.faculty_detail.full_name}</span>
                </>
              ) : (
                <span style={{ color: 'var(--warning)', fontWeight: 600, fontSize: '0.86rem' }}>Pending Assignment</span>
              )}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.73rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-light)', marginBottom: 6 }}>Timeline</div>
            <div style={{ fontSize: '0.84rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Calendar size={14} color="var(--primary-blue)" />
              {formatDate(project.start_date)} → {formatDate(project.target_end_date)}
            </div>
          </div>
          <div>
            <ProgressBar value={project.progress_percentage} health={project.health_status} label="Overall Completion" lg />
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="tabs">
        {[
          { key: 'overview', label: 'Overview', icon: FolderIcon },
          { key: 'milestones', label: `Milestones (${milestones.length})`, icon: Flag },
          { key: 'tasks', label: `Tasks (${tasks.length})`, icon: CheckSquare },
          { key: 'progress', label: `Progress Logs (${updates.length})`, icon: TrendingUp },
          { key: 'submissions', label: `Submissions (${submissions.length})`, icon: FileText },
          { key: 'feedback', label: `Feedback (${feedbacks.length})`, icon: MessageSquare },
          { key: 'ai', label: 'AI Insights', icon: Sparkles },
        ].map((t) => (
          <button key={t.key} className={`tab-btn ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>
            <t.icon size={15} /> {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="grid-2-1">
          <div className="card">
            <h3 style={{ marginBottom: 10 }}>Objectives</h3>
            <p style={{ whiteSpace: 'pre-line', marginBottom: 20 }}>
              {project.objectives || 'No specific objectives recorded yet.'}
            </p>
            <h3 style={{ marginBottom: 10 }}>Technology Stack</h3>
            <div className="tech-tags" style={{ marginBottom: 20 }}>
              {techList.length ? techList.map((t) => <span key={t} className="tech-tag">{t}</span>) : <span style={{ color: 'var(--text-muted)' }}>Not specified</span>}
            </div>
            {project.repository_url && (
              <div>
                <h3 style={{ marginBottom: 6 }}>Source Repository</h3>
                <a href={project.repository_url} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  {project.repository_url} <ExternalLink size={14} />
                </a>
              </div>
            )}
          </div>

          {ai && (
            <div className="ai-panel">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Sparkles size={18} color="var(--primary-purple)" />
                <h3>AI Health Snapshot</h3>
              </div>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-primary)', marginBottom: 14 }}>{ai.summary}</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                <div style={{ background: '#fff', borderRadius: 10, padding: 12, border: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Risk Score</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: ai.risk_score >= 55 ? 'var(--danger)' : ai.risk_score >= 28 ? 'var(--warning)' : 'var(--success)' }}>
                    {ai.risk_score}/100
                  </div>
                </div>
                <div style={{ background: '#fff', borderRadius: 10, padding: 12, border: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Delay Probability</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary-purple)' }}>
                    {ai.delay_probability}%
                  </div>
                </div>
              </div>
              <button className="btn btn-primary btn-sm btn-full" onClick={() => setTab('ai')}>
                View Full AI Recommendations
              </button>
            </div>
          )}
        </div>
      )}

      {/* MILESTONES */}
      {tab === 'milestones' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Project Milestones</h3>
              <p>Weighted milestones automatically compute overall completion percentage</p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => { setMsForm({ ...msForm, order: milestones.length + 1 }); setMsModal(true); }}>
              <Plus size={15} /> Add Milestone
            </button>
          </div>
          {milestones.length === 0 ? (
            <p style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>No milestones yet. Add weighted milestones to track progress accurately.</p>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Milestone</th>
                    <th>Due Date</th>
                    <th>Weight</th>
                    <th>Tasks</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {milestones.map((m) => (
                    <tr key={m.id}>
                      <td>{m.order}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{m.title}</div>
                        {m.description && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{m.description}</div>}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {formatDate(m.due_date)}
                        {m.is_overdue && <div style={{ fontSize: '0.72rem', color: 'var(--danger)', fontWeight: 600 }}>Overdue</div>}
                      </td>
                      <td>{m.weightage}%</td>
                      <td>{m.completed_task_count}/{m.task_count}</td>
                      <td>
                        <select
                          className="form-control"
                          style={{ padding: '4px 8px', width: 130, fontSize: '0.8rem' }}
                          value={m.status}
                          onChange={(e) => updateMilestoneStatus(m, e.target.value)}
                        >
                          <option value="pending">Pending</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="delayed">Delayed</option>
                        </select>
                      </td>
                      <td>
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={async () => {
                            await milestonesAPI.remove(m.id);
                            showToast('Milestone deleted.');
                            loadAll();
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TASKS */}
      {tab === 'tasks' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Project Tasks</h3>
              <p>Actionable checklist linked to milestones</p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => setTaskModal(true)}>
              <Plus size={15} /> Add Task
            </button>
          </div>
          {tasks.length === 0 ? (
            <p style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>No tasks yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Milestone</th>
                    <th>Priority</th>
                    <th>Due Date</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{t.title}</div>
                        {t.description && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t.description}</div>}
                      </td>
                      <td>{t.milestone_title || 'General'}</td>
                      <td><StatusBadge status={t.priority} /></td>
                      <td style={{ whiteSpace: 'nowrap', color: t.is_overdue ? 'var(--danger)' : undefined, fontWeight: t.is_overdue ? 600 : 400 }}>
                        {formatDate(t.due_date)}
                      </td>
                      <td>
                        <select
                          className="form-control"
                          style={{ padding: '4px 8px', width: 130, fontSize: '0.8rem' }}
                          value={t.status}
                          onChange={(e) => updateTaskStatus(t, e.target.value)}
                        >
                          <option value="todo">To Do</option>
                          <option value="in_progress">In Progress</option>
                          <option value="review">In Review</option>
                          <option value="completed">Completed</option>
                        </select>
                      </td>
                      <td>
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={async () => {
                            await tasksAPI.remove(t.id);
                            showToast('Task removed.');
                            loadAll();
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* PROGRESS UPDATES */}
      {tab === 'progress' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Daily &amp; Weekly Progress Logs</h3>
              <p>Keep guides informed and feed accurate velocity data into AI analysis</p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => setProgModal(true)}>
              <Plus size={15} /> Log Progress
            </button>
          </div>
          {updates.length === 0 ? (
            <p style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>No progress logs recorded yet.</p>
          ) : (
            updates.map((u) => (
              <div key={u.id} className="list-item" style={{ flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>{u.update_type}</span>
                    <strong>{u.title}</strong>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Week {u.week_number}</span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {formatDate(u.log_date)} &bull; <strong>{u.reported_progress}%</strong> &bull; {u.hours_spent} hrs
                  </div>
                </div>
                <p style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>{u.work_completed}</p>
                {u.challenges && <p style={{ fontSize: '0.8rem', color: 'var(--warning)' }}><strong>Challenges:</strong> {u.challenges}</p>}
                {u.next_plan && <p style={{ fontSize: '0.8rem', color: 'var(--success)' }}><strong>Next Plan:</strong> {u.next_plan}</p>}
              </div>
            ))
          )}
        </div>
      )}

      {/* SUBMISSIONS */}
      {tab === 'submissions' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Project Reports &amp; Submissions</h3>
              <p>Upload proposals, SRS, mid-term/final reports, or link cloud documents</p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => setSubModal(true)}>
              <Plus size={15} /> Submit Report
            </button>
          </div>
          {submissions.length === 0 ? (
            <p style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>No submissions uploaded yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Type</th>
                    <th>Version</th>
                    <th>Status</th>
                    <th>Document</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{s.title}</div>
                        {s.review_comment && <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)', marginTop: 2 }}>Review: {s.review_comment}</div>}
                      </td>
                      <td style={{ textTransform: 'capitalize' }}>{s.submission_type.replace('_', ' ')}</td>
                      <td>v{s.version}</td>
                      <td><StatusBadge status={s.status} /></td>
                      <td>
                        {s.file_url ? (
                          <a href={s.file_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Download</a>
                        ) : s.external_link ? (
                          <a href={s.external_link} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                            Open Link <ExternalLink size={12} />
                          </a>
                        ) : '—'}
                      </td>
                      <td>
                        {(user?.role === 'faculty' || user?.role === 'admin') && (
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              setReviewSub(s);
                              setReviewForm({ status: 'approved', review_comment: s.review_comment || '' });
                            }}
                          >
                            Review
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* FEEDBACK */}
      {tab === 'feedback' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Faculty Feedback &amp; Suggestions</h3>
              <p>Guidance history for technical, documentation, and presentation reviews</p>
            </div>
            {(user?.role === 'faculty' || user?.role === 'admin') && (
              <button className="btn btn-primary btn-sm" onClick={() => setFbModal(true)}>
                <Plus size={15} /> Post Feedback
              </button>
            )}
          </div>
          {feedbacks.length === 0 ? (
            <p style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>No feedback posted yet.</p>
          ) : (
            feedbacks.map((f) => (
              <div key={f.id} className="list-item" style={{ flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Avatar name={f.author_detail?.full_name} color={f.author_detail?.avatar_color} size="sm" />
                    <strong>{f.author_detail?.full_name}</strong>
                    <span className="badge badge-purple" style={{ textTransform: 'capitalize' }}>{f.category}</span>
                    {f.rating && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.8rem', color: '#D97706', fontWeight: 700 }}>
                        <Star size={13} fill="#F59E0B" /> {f.rating}/5
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-light)' }}>{formatDateTime(f.created_at)}</span>
                </div>
                <p style={{ color: 'var(--text-primary)', fontSize: '0.88rem' }}>{f.comment}</p>
                {f.suggestions && <p style={{ fontSize: '0.82rem', color: 'var(--primary-blue)' }}><strong>Suggestions:</strong> {f.suggestions}</p>}
              </div>
            ))
          )}
        </div>
      )}

      {/* AI INSIGHTS */}
      {tab === 'ai' && ai && (
        <div style={{ display: 'grid', gap: 20 }}>
          <div className="ai-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Sparkles size={20} color="var(--primary-purple)" />
                <h2>AI Project Intelligence Report</h2>
                <HealthBadge status={ai.health_status} />
              </div>
              <button className="btn btn-primary btn-sm" onClick={runFreshAI}>
                <RefreshCw size={14} /> Refresh &amp; Save Analysis
              </button>
            </div>
            <p style={{ fontSize: '0.92rem', color: 'var(--text-primary)', marginBottom: 14 }}>{ai.summary}</p>
            <div className="alert alert-info" style={{ marginBottom: 0 }}>
              <div><strong>Weekly AI Executive Summary:</strong> {ai.weekly_summary}</div>
            </div>
          </div>

          <div className="stats-grid" style={{ marginBottom: 0 }}>
            <div className="stat-card"><div><div className="stat-label">Actual Progress</div><div className="stat-value">{ai.actual_progress}%</div></div></div>
            <div className="stat-card"><div><div className="stat-label">Expected Progress</div><div className="stat-value">{ai.expected_progress}%</div></div></div>
            <div className="stat-card"><div><div className="stat-label">Risk Score</div><div className="stat-value">{ai.risk_score}/100</div></div></div>
            <div className="stat-card"><div><div className="stat-label">Delay Probability</div><div className="stat-value">{ai.delay_probability}%</div></div></div>
            <div className="stat-card"><div><div className="stat-label">Predicted Finish</div><div className="stat-value" style={{ fontSize: '1.25rem' }}>{formatDate(ai.predicted_completion_date)}</div></div></div>
          </div>

          <div className="grid-2">
            <div className="card">
              <h3 style={{ marginBottom: 14 }}>AI Improvement Suggestions</h3>
              {ai.suggestions.map((s, i) => (
                <div key={i} className="list-item" style={{ flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <StatusBadge status={s.priority} />
                    <strong>{s.title}</strong>
                  </div>
                  <p style={{ fontSize: '0.84rem' }}>{s.detail}</p>
                </div>
              ))}
            </div>
            <div className="card">
              <h3 style={{ marginBottom: 14 }}>Recommended Next Tasks</h3>
              {ai.recommended_tasks.map((rt, i) => (
                <div key={i} className="list-item">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{rt.title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {rt.milestone} &bull; {rt.reason}
                    </div>
                  </div>
                  <StatusBadge status={rt.priority} />
                </div>
              ))}
            </div>
          </div>

          {ai.delayed_milestones.length > 0 && (
            <div className="card" style={{ borderColor: 'var(--danger-border)' }}>
              <h3 style={{ color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <AlertTriangle size={18} /> Delayed Milestones Detected ({ai.delayed_milestones.length})
              </h3>
              {ai.delayed_milestones.map((dm) => (
                <div key={dm.id} className="list-item">
                  <div>
                    <strong>{dm.title}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Due {formatDate(dm.due_date)} &bull; Weight {dm.weightage}%</div>
                  </div>
                  <span className="badge badge-danger">{dm.days_overdue} days overdue</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODALS */}
      <Modal open={msModal} onClose={() => setMsModal(false)} title="Add Project Milestone" footer={<><button className="btn btn-secondary" onClick={() => setMsModal(false)}>Cancel</button><button type="submit" form="ms-form" className="btn btn-primary">Save Milestone</button></>}>
        <form id="ms-form" onSubmit={addMilestone}>
          <div className="form-group"><label className="form-label">Title *</label><input className="form-control" required value={msForm.title} onChange={(e) => setMsForm({ ...msForm, title: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Description</label><textarea className="form-control" value={msForm.description} onChange={(e) => setMsForm({ ...msForm, description: e.target.value })} /></div>
          <div className="form-grid">
            <div className="form-group"><label className="form-label">Due Date *</label><input type="date" className="form-control" required value={msForm.due_date} onChange={(e) => setMsForm({ ...msForm, due_date: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Weightage (%)</label><input type="number" min="1" max="100" className="form-control" value={msForm.weightage} onChange={(e) => setMsForm({ ...msForm, weightage: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Order</label><input type="number" min="1" className="form-control" value={msForm.order} onChange={(e) => setMsForm({ ...msForm, order: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Status</label><select className="form-control" value={msForm.status} onChange={(e) => setMsForm({ ...msForm, status: e.target.value })}><option value="pending">Pending</option><option value="in_progress">In Progress</option><option value="completed">Completed</option><option value="delayed">Delayed</option></select></div>
          </div>
        </form>
      </Modal>

      <Modal open={taskModal} onClose={() => setTaskModal(false)} title="Add Task" footer={<><button className="btn btn-secondary" onClick={() => setTaskModal(false)}>Cancel</button><button type="submit" form="task-form" className="btn btn-primary">Save Task</button></>}>
        <form id="task-form" onSubmit={addTask}>
          <div className="form-group"><label className="form-label">Task Title *</label><input className="form-control" required value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Description</label><textarea className="form-control" value={taskForm.description} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} /></div>
          <div className="form-grid">
            <div className="form-group"><label className="form-label">Milestone</label><select className="form-control" value={taskForm.milestone} onChange={(e) => setTaskForm({ ...taskForm, milestone: e.target.value })}><option value="">General</option>{milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Due Date *</label><input type="date" className="form-control" required value={taskForm.due_date} onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Priority</label><select className="form-control" value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></div>
            <div className="form-group"><label className="form-label">Status</label><select className="form-control" value={taskForm.status} onChange={(e) => setTaskForm({ ...taskForm, status: e.target.value })}><option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="review">In Review</option><option value="completed">Completed</option></select></div>
          </div>
        </form>
      </Modal>

      <Modal open={progModal} onClose={() => setProgModal(false)} title="Log Daily / Weekly Progress" footer={<><button className="btn btn-secondary" onClick={() => setProgModal(false)}>Cancel</button><button type="submit" form="prog-form" className="btn btn-primary">Submit Log</button></>}>
        <form id="prog-form" onSubmit={addProgress}>
          <div className="form-grid" style={{ marginBottom: 12 }}>
            <div className="form-group"><label className="form-label">Log Type</label><select className="form-control" value={progForm.update_type} onChange={(e) => setProgForm({ ...progForm, update_type: e.target.value })}><option value="daily">Daily</option><option value="weekly">Weekly</option></select></div>
            <div className="form-group"><label className="form-label">Week Number</label><input type="number" min="1" max="52" className="form-control" value={progForm.week_number} onChange={(e) => setProgForm({ ...progForm, week_number: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Reported Progress (%)</label><input type="number" min="0" max="100" className="form-control" value={progForm.reported_progress} onChange={(e) => setProgForm({ ...progForm, reported_progress: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Hours Spent</label><input type="number" step="0.5" min="0" className="form-control" value={progForm.hours_spent} onChange={(e) => setProgForm({ ...progForm, hours_spent: e.target.value })} /></div>
          </div>
          <div className="form-group"><label className="form-label">Summary Title *</label><input className="form-control" required value={progForm.title} onChange={(e) => setProgForm({ ...progForm, title: e.target.value })} placeholder="e.g. Completed JWT auth & dashboard charts" /></div>
          <div className="form-group"><label className="form-label">Work Completed *</label><textarea className="form-control" required value={progForm.work_completed} onChange={(e) => setProgForm({ ...progForm, work_completed: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Challenges / Blockers</label><textarea className="form-control" style={{ minHeight: 62 }} value={progForm.challenges} onChange={(e) => setProgForm({ ...progForm, challenges: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Next Plan</label><textarea className="form-control" style={{ minHeight: 62 }} value={progForm.next_plan} onChange={(e) => setProgForm({ ...progForm, next_plan: e.target.value })} /></div>
        </form>
      </Modal>

      <Modal open={subModal} onClose={() => setSubModal(false)} title="Submit Project Report / Document" footer={<><button className="btn btn-secondary" onClick={() => setSubModal(false)}>Cancel</button><button type="submit" form="sub-form" className="btn btn-primary">Upload Submission</button></>}>
        <form id="sub-form" onSubmit={addSubmission}>
          <div className="form-group"><label className="form-label">Submission Type</label><select className="form-control" value={subForm.submission_type} onChange={(e) => setSubForm({ ...subForm, submission_type: e.target.value })}><option value="proposal">Project Proposal</option><option value="srs">SRS Document</option><option value="mid_report">Mid-Term Report</option><option value="final_report">Final Report</option><option value="presentation">Presentation / PPT</option><option value="code">Source Code Archive</option><option value="other">Other</option></select></div>
          <div className="form-group"><label className="form-label">Title *</label><input className="form-control" required value={subForm.title} onChange={(e) => setSubForm({ ...subForm, title: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Description</label><textarea className="form-control" value={subForm.description} onChange={(e) => setSubForm({ ...subForm, description: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Upload File (PDF, DOCX, PPTX, ZIP)</label><input type="file" className="form-control" onChange={(e) => setSubForm({ ...subForm, file: e.target.files?.[0] || null })} /></div>
          <div className="form-group"><label className="form-label">Or External Link (Google Drive / GitHub)</label><input type="url" className="form-control" value={subForm.external_link} onChange={(e) => setSubForm({ ...subForm, external_link: e.target.value })} placeholder="https://..." /></div>
        </form>
      </Modal>

      <Modal open={!!reviewSub} onClose={() => setReviewSub(null)} title={`Review: ${reviewSub?.title}`} footer={<><button className="btn btn-secondary" onClick={() => setReviewSub(null)}>Cancel</button><button type="submit" form="rev-form" className="btn btn-primary">Submit Review</button></>}>
        <form id="rev-form" onSubmit={submitReview}>
          <div className="form-group"><label className="form-label">Decision</label><select className="form-control" value={reviewForm.status} onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}><option value="approved">Approve</option><option value="revision_requested">Request Revision</option><option value="rejected">Reject</option></select></div>
          <div className="form-group"><label className="form-label">Review Comments</label><textarea className="form-control" required value={reviewForm.review_comment} onChange={(e) => setReviewForm({ ...reviewForm, review_comment: e.target.value })} /></div>
        </form>
      </Modal>

      <Modal open={fbModal} onClose={() => setFbModal(false)} title="Post Faculty Feedback" footer={<><button className="btn btn-secondary" onClick={() => setFbModal(false)}>Cancel</button><button type="submit" form="fb-form" className="btn btn-primary">Post Feedback</button></>}>
        <form id="fb-form" onSubmit={addFeedback}>
          <div className="form-grid" style={{ marginBottom: 12 }}>
            <div className="form-group"><label className="form-label">Category</label><select className="form-control" value={fbForm.category} onChange={(e) => setFbForm({ ...fbForm, category: e.target.value })}><option value="general">General</option><option value="technical">Technical</option><option value="documentation">Documentation</option><option value="presentation">Presentation</option><option value="milestone">Milestone Review</option></select></div>
            <div className="form-group"><label className="form-label">Rating (1-5)</label><input type="number" min="1" max="5" className="form-control" value={fbForm.rating} onChange={(e) => setFbForm({ ...fbForm, rating: e.target.value })} /></div>
          </div>
          <div className="form-group"><label className="form-label">Comment *</label><textarea className="form-control" required value={fbForm.comment} onChange={(e) => setFbForm({ ...fbForm, comment: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Improvement Suggestions</label><textarea className="form-control" value={fbForm.suggestions} onChange={(e) => setFbForm({ ...fbForm, suggestions: e.target.value })} /></div>
        </form>
      </Modal>

      <Modal open={guideModal} onClose={() => setGuideModal(false)} title="Assign Faculty Guide" footer={<><button className="btn btn-secondary" onClick={() => setGuideModal(false)}>Cancel</button><button type="submit" form="guide-form" className="btn btn-primary">Assign Guide</button></>}>
        <form id="guide-form" onSubmit={assignGuide}>
          <div className="form-group">
            <label className="form-label">Select Faculty Member</label>
            <select className="form-control" required value={selectedFaculty} onChange={(e) => setSelectedFaculty(e.target.value)}>
              <option value="">Choose faculty guide...</option>
              {facultyList.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.email})</option>)}
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function FolderIcon(props) {
  return <Flag {...props} style={{ opacity: 0.9 }} />;
}
