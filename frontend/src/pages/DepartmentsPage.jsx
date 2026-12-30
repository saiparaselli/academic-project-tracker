import React, { useEffect, useState } from 'react';
import { Building2, Plus, Trash2, GraduationCap } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { batchesAPI, departmentsAPI, extractErrorMessage } from '../services/api';
import { LoadingState, Modal } from '../components/UI';

export default function DepartmentsPage() {
  const { showToast } = useToast();
  const [departments, setDepartments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deptModal, setDeptModal] = useState(false);
  const [batchModal, setBatchModal] = useState(false);
  const [deptForm, setDeptForm] = useState({ name: '', code: '', head_name: '', description: '' });
  const [batchForm, setBatchForm] = useState({ name: '2024-2028', department: '', academic_year: '2026-2027', semester: 6 });

  const loadData = async () => {
    setLoading(true);
    try {
      const [dRes, bRes] = await Promise.all([departmentsAPI.list(), batchesAPI.list()]);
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
  }, []);

  const addDepartment = async (e) => {
    e.preventDefault();
    try {
      await departmentsAPI.create(deptForm);
      setDeptModal(false);
      setDeptForm({ name: '', code: '', head_name: '', description: '' });
      showToast('Department added!');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const addBatch = async (e) => {
    e.preventDefault();
    try {
      await batchesAPI.create({
        ...batchForm,
        department: batchForm.department ? Number(batchForm.department) : null,
        semester: Number(batchForm.semester),
      });
      setBatchModal(false);
      showToast('Academic batch created!');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Departments &amp; Academic Batches</h1>
          <p>Organize academic units, HODs, and graduating cohorts across the platform.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={() => setBatchModal(true)}>
            <Plus size={15} /> Add Batch
          </button>
          <button className="btn btn-primary" onClick={() => setDeptModal(true)}>
            <Plus size={15} /> Add Department
          </button>
        </div>
      </div>

      <div className="grid-3" style={{ marginBottom: 24 }}>
        {departments.map((d) => (
          <div key={d.id} className="card card-hover">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
              <div className="stat-icon blue"><Building2 size={20} /></div>
              <button
                className="btn btn-ghost btn-sm"
                style={{ color: 'var(--danger)' }}
                onClick={async () => {
                  if (!window.confirm(`Delete department ${d.name}?`)) return;
                  await departmentsAPI.remove(d.id);
                  showToast('Department deleted.');
                  loadData();
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
            <h3>{d.name}</h3>
            <span className="badge badge-purple" style={{ marginTop: 6, marginBottom: 10 }}>{d.code}</span>
            <p style={{ fontSize: '0.82rem', marginBottom: 12 }}>{d.description || 'No description provided.'}</p>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', borderTop: '1px solid var(--border)', paddingTop: 10 }}>
              <strong>HOD:</strong> {d.head_name || '—'}
              <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
                <span><strong>{d.student_count}</strong> Students</span>
                <span><strong>{d.faculty_count}</strong> Faculty</span>
                <span><strong>{d.project_count}</strong> Projects</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <GraduationCap size={19} color="var(--primary-purple)" /> Academic Batches
          </h3>
        </div>
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Batch</th>
                <th>Department</th>
                <th>Academic Year</th>
                <th>Semester</th>
                <th>Students</th>
                <th>Projects</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id}>
                  <td><strong>{b.name}</strong></td>
                  <td>{b.department_name || 'All'}</td>
                  <td>{b.academic_year}</td>
                  <td>Semester {b.semester}</td>
                  <td>{b.student_count}</td>
                  <td>{b.project_count}</td>
                  <td>
                    <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={async () => { await batchesAPI.remove(b.id); showToast('Batch removed.'); loadData(); }}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={deptModal} onClose={() => setDeptModal(false)} title="Add Department" footer={<><button className="btn btn-secondary" onClick={() => setDeptModal(false)}>Cancel</button><button type="submit" form="d-form" className="btn btn-primary">Save</button></>}>
        <form id="d-form" onSubmit={addDepartment}>
          <div className="form-group"><label className="form-label">Department Name *</label><input className="form-control" required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} /></div>
          <div className="form-grid">
            <div className="form-group"><label className="form-label">Code *</label><input className="form-control" required value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value.toUpperCase() })} placeholder="CSE" /></div>
            <div className="form-group"><label className="form-label">Head of Department</label><input className="form-control" value={deptForm.head_name} onChange={(e) => setDeptForm({ ...deptForm, head_name: e.target.value })} /></div>
          </div>
          <div className="form-group" style={{ marginTop: 12 }}><label className="form-label">Description</label><textarea className="form-control" value={deptForm.description} onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })} /></div>
        </form>
      </Modal>

      <Modal open={batchModal} onClose={() => setBatchModal(false)} title="Add Academic Batch" footer={<><button className="btn btn-secondary" onClick={() => setBatchModal(false)}>Cancel</button><button type="submit" form="b-form" className="btn btn-primary">Save</button></>}>
        <form id="b-form" onSubmit={addBatch}>
          <div className="form-grid">
            <div className="form-group"><label className="form-label">Batch Name *</label><input className="form-control" required value={batchForm.name} onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })} placeholder="2024-2028" /></div>
            <div className="form-group"><label className="form-label">Department</label><select className="form-control" value={batchForm.department} onChange={(e) => setBatchForm({ ...batchForm, department: e.target.value })}><option value="">Select</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Academic Year</label><input className="form-control" value={batchForm.academic_year} onChange={(e) => setBatchForm({ ...batchForm, academic_year: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Semester</label><input type="number" min="1" max="10" className="form-control" value={batchForm.semester} onChange={(e) => setBatchForm({ ...batchForm, semester: e.target.value })} /></div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
