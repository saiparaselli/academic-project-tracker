import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  FolderKanban,
  Calendar,
  ArrowRight,
  UserCheck,
  Trash2,
  Edit3,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  batchesAPI,
  departmentsAPI,
  extractErrorMessage,
  projectsAPI,
  usersAPI,
} from '../services/api';
import {
  EmptyState,
  HealthBadge,
  LoadingState,
  Modal,
  ProgressBar,
  StatusBadge,
  formatDate,
} from '../components/UI';

const EMPTY_FORM = {
  title: '',
  description: '',
  objectives: '',
  tech_stack: '',
  domain: 'Software Engineering',
  status: 'active',
  start_date: new Date().toISOString().split('T')[0],
  target_end_date: new Date(Date.now() + 60 * 86400000).toISOString().split('T')[0],
  department: '',
  batch: '',
  student: '',
  faculty_id: '',
  repository_url: '',
};

export default function ProjectsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [projects, setProjects] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [students, setStudents] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [healthFilter, setHealthFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (healthFilter) params.health_status = healthFilter;
      if (search.trim()) params.search = search.trim();
      const [projRes, deptRes, batchRes] = await Promise.all([
        projectsAPI.list(params),
        departmentsAPI.list(),
        batchesAPI.list(),
      ]);
      setProjects(projRes.data || []);
      setDepartments(deptRes.data || []);
      setBatches(batchRes.data || []);

      if (user?.role === 'admin' || user?.role === 'faculty') {
        const [stuRes, facRes] = await Promise.all([
          usersAPI.students(),
          usersAPI.faculty(),
        ]);
        setStudents(stuRes.data || []);
        setFaculty(facRes.data || []);
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load projects.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [statusFilter, healthFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadAll();
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      student: user?.role === 'student' ? user.id : students[0]?.id || '',
      department: user?.student_profile?.department || departments[0]?.id || '',
      batch: user?.student_profile?.batch || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      title: p.title || '',
      description: p.description || '',
      objectives: p.objectives || '',
      tech_stack: p.tech_stack || '',
      domain: p.domain || '',
      status: p.status || 'active',
      start_date: p.start_date || '',
      target_end_date: p.target_end_date || '',
      department: p.department || '',
      batch: p.batch || '',
      student: p.student || '',
      faculty_id: p.faculty_detail?.id || '',
      repository_url: p.repository_url || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim() || !form.description.trim()) {
      setFormError('Project title and description are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        department: form.department ? Number(form.department) : null,
        batch: form.batch ? Number(form.batch) : null,
        student: form.student ? Number(form.student) : undefined,
        faculty_id: form.faculty_id ? Number(form.faculty_id) : undefined,
      };
      if (editing) {
        await projectsAPI.update(editing.id, payload);
        if (user?.role === 'admin' && payload.faculty_id && payload.faculty_id !== editing.faculty_detail?.id) {
          await projectsAPI.assignGuide(editing.id, { faculty_id: payload.faculty_id });
        }
        showToast('Project updated successfully!');
      } else {
        await projectsAPI.create(payload);
        showToast('Project created successfully!');
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Unable to save project.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (project) => {
    if (!window.confirm(`Delete project "${project.title}"? This removes all milestones and tasks.`)) return;
    try {
      await projectsAPI.remove(project.id);
      showToast('Project deleted.');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete project.'), 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Academic Projects</h1>
          <p>
            {user?.role === 'student'
              ? 'Manage your final-year project details, milestones, and deliverables.'
              : user?.role === 'faculty'
              ? 'Monitor progress and health across all projects assigned to you.'
              : 'Oversee every student project, assign faculty guides, and track completion.'}
          </p>
        </div>
        {(user?.role === 'student' || user?.role === 'admin') && (
          <button className="btn btn-primary" onClick={openCreate}>
            <Plus size={17} />
            New Project
          </button>
        )}
      </div>

      {/* Filters */}
      <form className="filter-bar" onSubmit={handleSearch}>
        <div className="search-input-wrap">
          <Search size={16} />
          <input
            className="form-control"
            placeholder="Search by title, tech stack, domain, or student..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="form-control"
          style={{ width: 165 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="proposed">Proposed</option>
          <option value="active">Active</option>
          <option value="review">In Review</option>
          <option value="completed">Completed</option>
          <option value="on_hold">On Hold</option>
        </select>
        <select
          className="form-control"
          style={{ width: 165 }}
          value={healthFilter}
          onChange={(e) => setHealthFilter(e.target.value)}
        >
          <option value="">All Health States</option>
          <option value="on_track">On Track</option>
          <option value="at_risk">At Risk</option>
          <option value="delayed">Delayed</option>
        </select>
        <button type="submit" className="btn btn-secondary">Apply</button>
      </form>

      {loading ? (
        <LoadingState label="Loading academic projects..." />
      ) : projects.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={FolderKanban}
            title="No projects found"
            description="Create a new academic project or adjust your filters to see results."
            action={
              (user?.role === 'student' || user?.role === 'admin') && (
                <button className="btn btn-primary" onClick={openCreate}>
                  <Plus size={16} />
                  Create Project
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((p) => {
            const tags = (p.tech_stack || '')
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean)
              .slice(0, 4);
            return (
              <div key={p.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <StatusBadge status={p.status} />
                    <HealthBadge status={p.health_status} />
                  </div>
                  {(user?.role === 'admin' || p.student === user?.id) && (
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn btn-ghost btn-sm" style={{ padding: 5 }} onClick={() => openEdit(p)} title="Edit">
                        <Edit3 size={15} />
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        style={{ padding: 5, color: 'var(--danger)' }}
                        onClick={() => handleDelete(p)}
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <Link
                    to={`/projects/${p.id}`}
                    style={{ fontFamily: 'var(--font-display)', fontSize: '1.08rem', fontWeight: 700, color: 'var(--text-primary)' }}
                  >
                    {p.title}
                  </Link>
                  <p style={{ fontSize: '0.84rem', marginTop: 6, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {p.description}
                  </p>
                </div>

                {tags.length > 0 && (
                  <div className="tech-tags">
                    {tags.map((tag) => (
                      <span key={tag} className="tech-tag">{tag}</span>
                    ))}
                  </div>
                )}

                <ProgressBar value={p.progress_percentage} health={p.health_status} label="Completion" />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: '0.78rem', color: 'var(--text-secondary)', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <UserCheck size={14} color="var(--primary-purple)" />
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {p.faculty_detail ? p.faculty_detail.full_name : 'No guide assigned'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                    <Calendar size={14} color="var(--primary-blue)" />
                    <span>{formatDate(p.target_end_date)}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {p.completed_milestones_count}/{p.milestones_count} milestones &bull; {p.completed_tasks_count}/{p.tasks_count} tasks
                  </span>
                  <Link to={`/projects/${p.id}`} className="btn btn-primary btn-sm">
                    Open <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Project Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Academic Project' : 'Create New Academic Project'}
        large
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="project-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Project'}
            </button>
          </>
        }
      >
        {formError && <div className="alert alert-danger">{formError}</div>}
        <form id="project-form" onSubmit={handleSave}>
          <div className="form-grid">
            <div className="form-group form-span-2">
              <label className="form-label">Project Title *</label>
              <input
                className="form-control"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
                placeholder="e.g. AI-Guided Smart Traffic Optimization"
              />
            </div>
            <div className="form-group form-span-2">
              <label className="form-label">Description *</label>
              <textarea
                className="form-control"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
                placeholder="Summarize the problem statement, proposed solution, and scope..."
              />
            </div>
            <div className="form-group form-span-2">
              <label className="form-label">Project Objectives</label>
              <textarea
                className="form-control"
                style={{ minHeight: 72 }}
                value={form.objectives}
                onChange={(e) => setForm({ ...form, objectives: e.target.value })}
                placeholder="1. Design modular backend...&#10;2. Build interactive UI..."
              />
            </div>
            <div className="form-group">
              <label className="form-label">Technology Stack (comma-separated)</label>
              <input
                className="form-control"
                value={form.tech_stack}
                onChange={(e) => setForm({ ...form, tech_stack: e.target.value })}
                placeholder="React, Django, MySQL, Python"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Domain</label>
              <input
                className="form-control"
                value={form.domain}
                onChange={(e) => setForm({ ...form, domain: e.target.value })}
                placeholder="AI / Web / IoT / Cloud"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Start Date *</label>
              <input
                type="date"
                className="form-control"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Target End Date *</label>
              <input
                type="date"
                className="form-control"
                value={form.target_end_date}
                onChange={(e) => setForm({ ...form, target_end_date: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select
                className="form-control"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="proposed">Proposed</option>
                <option value="active">Active</option>
                <option value="review">In Review</option>
                <option value="completed">Completed</option>
                <option value="on_hold">On Hold</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Department</label>
              <select
                className="form-control"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Academic Batch</label>
              <select
                className="form-control"
                value={form.batch}
                onChange={(e) => setForm({ ...form, batch: e.target.value })}
              >
                <option value="">Select Batch</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} - Sem {b.semester}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Repository / GitHub URL</label>
              <input
                type="url"
                className="form-control"
                value={form.repository_url}
                onChange={(e) => setForm({ ...form, repository_url: e.target.value })}
                placeholder="https://github.com/username/project"
              />
            </div>

            {user?.role === 'admin' && (
              <>
                <div className="form-group">
                  <label className="form-label">Student Owner *</label>
                  <select
                    className="form-control"
                    value={form.student}
                    onChange={(e) => setForm({ ...form, student: e.target.value })}
                    required
                  >
                    <option value="">Select Student</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>{s.full_name} ({s.email})</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Assign Faculty Guide</label>
                  <select
                    className="form-control"
                    value={form.faculty_id}
                    onChange={(e) => setForm({ ...form, faculty_id: e.target.value })}
                  >
                    <option value="">Unassigned</option>
                    {faculty.map((f) => (
                      <option key={f.id} value={f.id}>{f.full_name}</option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
