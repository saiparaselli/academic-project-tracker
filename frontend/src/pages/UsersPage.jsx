import React, { useEffect, useState } from 'react';
import { Users, Plus, Search, Trash2, UserCheck } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { batchesAPI, departmentsAPI, extractErrorMessage, usersAPI } from '../services/api';
import { Avatar, EmptyState, LoadingState, Modal } from '../components/UI';

const EMPTY = {
  first_name: '',
  last_name: '',
  email: '',
  password: '',
  role: 'student',
  phone: '',
  department: '',
  batch: '',
  roll_number: '',
  employee_id: '',
  designation: 'Assistant Professor',
  specialization: '',
};

export default function UsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);

  const loadData = async () => {
    setLoading(true);
    try {
      const params = {};
      if (roleFilter) params.role = roleFilter;
      if (search.trim()) params.search = search.trim();
      const [uRes, dRes, bRes] = await Promise.all([
        usersAPI.list(params),
        departmentsAPI.list(),
        batchesAPI.list(),
      ]);
      setUsers(uRes.data || []);
      setDepartments(dRes.data || []);
      setBatches(bRes.data || []);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [roleFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await usersAPI.create({
        ...form,
        department: form.department ? Number(form.department) : null,
        batch: form.batch ? Number(form.batch) : null,
      });
      setOpen(false);
      setForm(EMPTY);
      showToast('User account created!');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const toggleActive = async (u) => {
    try {
      await usersAPI.update(u.id, { is_active: !u.is_active });
      showToast(`Account ${u.is_active ? 'deactivated' : 'activated'}.`);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Users &amp; Guide Management</h1>
          <p>Manage student accounts, faculty project guides, and access permissions.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setOpen(true)}>
          <Plus size={16} /> Add User
        </button>
      </div>

      <form className="filter-bar" onSubmit={(e) => { e.preventDefault(); loadData(); }}>
        <div className="search-input-wrap">
          <Search size={16} />
          <input className="form-control" placeholder="Search by name or email..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="form-control" style={{ width: 170 }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="">All Roles</option>
          <option value="student">Students</option>
          <option value="faculty">Faculty Guides</option>
          <option value="admin">Admins</option>
        </select>
        <button type="submit" className="btn btn-secondary">Search</button>
      </form>

      {loading ? (
        <LoadingState />
      ) : users.length === 0 ? (
        <div className="card"><EmptyState icon={Users} title="No users found" /></div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>ID / Profile</th>
                  <th>Department</th>
                  <th>Projects</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Avatar name={u.full_name} color={u.avatar_color} size="sm" />
                        <div>
                          <div style={{ fontWeight: 600 }}>{u.full_name}</div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${u.role === 'admin' ? 'badge-purple' : u.role === 'faculty' ? 'badge-info' : 'badge-neutral'}`} style={{ textTransform: 'capitalize' }}>
                        {u.role}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.82rem' }}>
                      {u.student_profile?.roll_number || u.faculty_profile?.employee_id || '—'}
                    </td>
                    <td style={{ fontSize: '0.82rem' }}>
                      {u.student_profile?.department_name || u.faculty_profile?.department_name || '—'}
                    </td>
                    <td>{u.project_count}</td>
                    <td>
                      <span className={`badge ${u.is_active ? 'badge-success' : 'badge-danger'}`}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => toggleActive(u)} title="Toggle Active">
                          <UserCheck size={13} />
                        </button>
                        {u.role !== 'admin' && (
                          <button
                            className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--danger)' }}
                            onClick={async () => {
                              if (!window.confirm(`Delete user ${u.email}?`)) return;
                              await usersAPI.remove(u.id);
                              showToast('User deleted.');
                              loadData();
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Create User Account" large footer={<><button className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button><button type="submit" form="u-form" className="btn btn-primary">Create Account</button></>}>
        <form id="u-form" onSubmit={handleCreate}>
          <div className="form-grid">
            <div className="form-group"><label className="form-label">First Name *</label><input className="form-control" required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Last Name *</label><input className="form-control" required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Email *</label><input type="email" className="form-control" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Password *</label><input type="password" minLength={6} className="form-control" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Role</label><select className="form-control" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="student">Student</option><option value="faculty">Faculty Guide</option><option value="admin">Admin</option></select></div>
            <div className="form-group"><label className="form-label">Department</label><select className="form-control" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}><option value="">Select</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
            {form.role === 'student' && (
              <>
                <div className="form-group"><label className="form-label">Roll Number</label><input className="form-control" value={form.roll_number} onChange={(e) => setForm({ ...form, roll_number: e.target.value })} /></div>
                <div className="form-group"><label className="form-label">Batch</label><select className="form-control" value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })}><option value="">Select</option>{batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
              </>
            )}
            {form.role === 'faculty' && (
              <>
                <div className="form-group"><label className="form-label">Employee ID</label><input className="form-control" value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} /></div>
                <div className="form-group"><label className="form-label">Specialization</label><input className="form-control" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} /></div>
              </>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
