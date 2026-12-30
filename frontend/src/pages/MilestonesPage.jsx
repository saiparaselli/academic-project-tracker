import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, Plus, Trash2, Calendar } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage, milestonesAPI, projectsAPI } from '../services/api';
import { EmptyState, LoadingState, Modal, StatusBadge, formatDate } from '../components/UI';

export default function MilestonesPage() {
  const { showToast } = useToast();
  const [milestones, setMilestones] = useState([]);
  const [projects, setProjects] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ project: '', title: '', description: '', due_date: '', weightage: 20, status: 'pending', order: 1 });

  const loadData = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (projectFilter) params.project = projectFilter;
      const [mRes, pRes] = await Promise.all([milestonesAPI.list(params), projectsAPI.list()]);
      setMilestones(mRes.data || []);
      setProjects(pRes.data || []);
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
  }, [statusFilter, projectFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await milestonesAPI.create({
        ...form,
        project: Number(form.project),
        weightage: Number(form.weightage),
        order: Number(form.order),
      });
      setOpen(false);
      setForm({ project: projects[0]?.id || '', title: '', description: '', due_date: '', weightage: 20, status: 'pending', order: 1 });
      showToast('Milestone created!');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await milestonesAPI.update(id, { status });
      showToast('Milestone status updated!');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Project Milestones</h1>
          <p>Track weighted deliverable phases and upcoming academic deadlines.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setOpen(true)} disabled={!projects.length}>
          <Plus size={16} /> Add Milestone
        </button>
      </div>

      <div className="filter-bar">
        <select className="form-control" style={{ maxWidth: 260 }} value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)}>
          <option value="">All Projects</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
        <select className="form-control" style={{ maxWidth: 180 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="delayed">Delayed</option>
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : milestones.length === 0 ? (
        <div className="card"><EmptyState icon={Flag} title="No milestones found" description="Add milestones to structure your project timeline and enable AI delay alerts." /></div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Milestone</th>
                  <th>Project</th>
                  <th>Weight</th>
                  <th>Tasks</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Update</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {milestones.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.title}</strong>
                      {m.description && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{m.description}</div>}
                    </td>
                    <td><Link to={`/projects/${m.project}`} style={{ fontWeight: 600 }}>{m.project_title}</Link></td>
                    <td>{m.weightage}%</td>
                    <td>{m.completed_task_count}/{m.task_count}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: m.is_overdue ? 'var(--danger)' : undefined, fontWeight: m.is_overdue ? 600 : 400 }}>
                        <Calendar size={13} /> {formatDate(m.due_date)}
                      </span>
                    </td>
                    <td><StatusBadge status={m.is_overdue && m.status !== 'completed' ? 'delayed' : m.status} /></td>
                    <td>
                      <select className="form-control" style={{ width: 130, padding: '4px 8px', fontSize: '0.8rem' }} value={m.status} onChange={(e) => handleStatusChange(m.id, e.target.value)}>
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="delayed">Delayed</option>
                      </select>
                    </td>
                    <td>
                      <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={async () => { await milestonesAPI.remove(m.id); showToast('Milestone deleted.'); loadData(); }}>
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

      <Modal open={open} onClose={() => setOpen(false)} title="Create Milestone" footer={<><button className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button><button type="submit" form="m-form" className="btn btn-primary">Save</button></>}>
        <form id="m-form" onSubmit={handleCreate}>
          <div className="form-group"><label className="form-label">Project *</label><select className="form-control" required value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })}>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
          <div className="form-group"><label className="form-label">Milestone Title *</label><input className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Description</label><textarea className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="form-grid">
            <div className="form-group"><label className="form-label">Due Date *</label><input type="date" className="form-control" required value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Weightage (%)</label><input type="number" min="1" max="100" className="form-control" value={form.weightage} onChange={(e) => setForm({ ...form, weightage: e.target.value })} /></div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
