import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, Plus, Trash2, Search } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage, milestonesAPI, projectsAPI, tasksAPI } from '../services/api';
import { EmptyState, LoadingState, Modal, StatusBadge, formatDate } from '../components/UI';

export default function TasksPage() {
  const { showToast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ project: '', milestone: '', title: '', description: '', priority: 'medium', status: 'todo', due_date: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (search.trim()) params.search = search.trim();
      const [tRes, pRes, mRes] = await Promise.all([
        tasksAPI.list(params),
        projectsAPI.list(),
        milestonesAPI.list(),
      ]);
      setTasks(tRes.data || []);
      setProjects(pRes.data || []);
      setMilestones(mRes.data || []);
      if (!form.project && pRes.data?.length) {
        setForm((prev) => ({ ...prev, project: pRes.data[0].id }));
      }
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, priorityFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await tasksAPI.create({
        ...form,
        project: Number(form.project),
        milestone: form.milestone ? Number(form.milestone) : null,
      });
      setOpen(false);
      setForm({ project: projects[0]?.id || '', milestone: '', title: '', description: '', priority: 'medium', status: 'todo', due_date: '' });
      showToast('Task created!');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const projectMilestones = milestones.filter((m) => String(m.project) === String(form.project));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Tasks Tracker</h1>
          <p>Manage pending and completed implementation tasks across all projects.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setOpen(true)} disabled={!projects.length}>
          <Plus size={16} /> New Task
        </button>
      </div>

      <form className="filter-bar" onSubmit={(e) => { e.preventDefault(); loadData(); }}>
        <div className="search-input-wrap">
          <Search size={16} />
          <input className="form-control" placeholder="Search tasks..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="form-control" style={{ width: 155 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="review">In Review</option>
          <option value="completed">Completed</option>
        </select>
        <select className="form-control" style={{ width: 155 }} value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
          <option value="">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <button type="submit" className="btn btn-secondary">Filter</button>
      </form>

      {loading ? (
        <LoadingState />
      ) : tasks.length === 0 ? (
        <div className="card"><EmptyState icon={CheckSquare} title="No tasks found" description="Create a task to track daily work toward your milestones." /></div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Project / Milestone</th>
                  <th>Priority</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong style={{ textDecoration: t.status === 'completed' ? 'line-through' : 'none', color: t.status === 'completed' ? 'var(--text-muted)' : undefined }}>
                        {t.title}
                      </strong>
                      {t.assigned_to_detail && <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Assigned: {t.assigned_to_detail.full_name}</div>}
                    </td>
                    <td>
                      <Link to={`/projects/${t.project}`} style={{ fontWeight: 600 }}>{t.project_title}</Link>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t.milestone_title || 'General'}</div>
                    </td>
                    <td><StatusBadge status={t.priority} /></td>
                    <td style={{ whiteSpace: 'nowrap', color: t.is_overdue ? 'var(--danger)' : undefined, fontWeight: t.is_overdue ? 600 : 400 }}>
                      {formatDate(t.due_date)}
                    </td>
                    <td>
                      <select
                        className="form-control"
                        style={{ width: 132, padding: '4px 8px', fontSize: '0.8rem' }}
                        value={t.status}
                        onChange={async (e) => {
                          await tasksAPI.update(t.id, { status: e.target.value });
                          showToast('Task updated!');
                          loadData();
                        }}
                      >
                        <option value="todo">To Do</option>
                        <option value="in_progress">In Progress</option>
                        <option value="review">In Review</option>
                        <option value="completed">Completed</option>
                      </select>
                    </td>
                    <td>
                      <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={async () => { await tasksAPI.remove(t.id); showToast('Task deleted.'); loadData(); }}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Create New Task" footer={<><button className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button><button type="submit" form="t-form" className="btn btn-primary">Create Task</button></>}>
        <form id="t-form" onSubmit={handleCreate}>
          <div className="form-grid" style={{ marginBottom: 12 }}>
            <div className="form-group"><label className="form-label">Project *</label><select className="form-control" required value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value, milestone: '' })}>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Milestone</label><select className="form-control" value={form.milestone} onChange={(e) => setForm({ ...form, milestone: e.target.value })}><option value="">General</option>{projectMilestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></div>
          </div>
          <div className="form-group"><label className="form-label">Title *</label><input className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Description</label><textarea className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="form-grid">
            <div className="form-group"><label className="form-label">Priority</label><select className="form-control" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></div>
            <div className="form-group"><label className="form-label">Due Date *</label><input type="date" className="form-control" required value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
