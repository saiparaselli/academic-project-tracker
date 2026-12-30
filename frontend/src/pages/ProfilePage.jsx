import React, { useEffect, useState } from 'react';
import { Save, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authAPI, batchesAPI, departmentsAPI, extractErrorMessage } from '../services/api';
import { Avatar } from '../components/UI';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [departments, setDepartments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    department: '',
    batch: '',
    roll_number: '',
    semester: 8,
    cgpa: '',
    skills: '',
    designation: '',
    specialization: '',
    bio: '',
  });
  const [pwd, setPwd] = useState({ old_password: '', new_password: '', confirm: '' });

  useEffect(() => {
    departmentsAPI.list().then((r) => setDepartments(r.data || [])).catch(() => {});
    batchesAPI.list().then((r) => setBatches(r.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    setForm({
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      phone: user.phone || '',
      department: user.student_profile?.department || user.faculty_profile?.department || '',
      batch: user.student_profile?.batch || '',
      roll_number: user.student_profile?.roll_number || '',
      semester: user.student_profile?.semester || 8,
      cgpa: user.student_profile?.cgpa || '',
      skills: user.student_profile?.skills || '',
      designation: user.faculty_profile?.designation || '',
      specialization: user.faculty_profile?.specialization || '',
      bio: user.student_profile?.bio || user.faculty_profile?.bio || '',
    });
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        department: form.department ? Number(form.department) : null,
        batch: form.batch ? Number(form.batch) : null,
        cgpa: form.cgpa ? Number(form.cgpa) : null,
        semester: Number(form.semester) || 8,
      };
      await authAPI.updateProfile(payload);
      await refreshUser();
      showToast('Profile updated successfully!');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePwd = async (e) => {
    e.preventDefault();
    if (pwd.new_password !== pwd.confirm) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    try {
      await authAPI.changePassword({ old_password: pwd.old_password, new_password: pwd.new_password });
      setPwd({ old_password: '', new_password: '', confirm: '' });
      showToast('Password updated successfully!');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Profile Settings</h1>
          <p>Update your personal information, academic details, and account security.</p>
        </div>
      </div>

      <div className="grid-2-1">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24, paddingBottom: 18, borderBottom: '1px solid var(--border)' }}>
            <Avatar name={user?.full_name} color={user?.avatar_color} size="lg" />
            <div>
              <h2>{user?.full_name}</h2>
              <p>{user?.email}</p>
              <span className="badge badge-purple" style={{ marginTop: 6, textTransform: 'capitalize' }}>{user?.role}</span>
            </div>
          </div>

          <form onSubmit={handleSave}>
            <div className="form-grid" style={{ marginBottom: 14 }}>
              <div className="form-group"><label className="form-label">First Name</label><input className="form-control" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Last Name</label><input className="form-control" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Phone</label><input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              {user?.role !== 'admin' && (
                <div className="form-group"><label className="form-label">Department</label><select className="form-control" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}><option value="">Select</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
              )}

              {user?.role === 'student' && (
                <>
                  <div className="form-group"><label className="form-label">Roll Number</label><input className="form-control" value={form.roll_number} onChange={(e) => setForm({ ...form, roll_number: e.target.value })} /></div>
                  <div className="form-group"><label className="form-label">Batch</label><select className="form-control" value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })}><option value="">Select</option>{batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
                  <div className="form-group"><label className="form-label">CGPA</label><input type="number" step="0.01" min="0" max="10" className="form-control" value={form.cgpa} onChange={(e) => setForm({ ...form, cgpa: e.target.value })} /></div>
                  <div className="form-group"><label className="form-label">Semester</label><input type="number" min="1" max="10" className="form-control" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} /></div>
                  <div className="form-group form-span-2"><label className="form-label">Skills</label><input className="form-control" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} placeholder="React, Python, Django, MySQL..." /></div>
                </>
              )}

              {user?.role === 'faculty' && (
                <>
                  <div className="form-group"><label className="form-label">Designation</label><input className="form-control" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></div>
                  <div className="form-group"><label className="form-label">Specialization</label><input className="form-control" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} /></div>
                </>
              )}

              {user?.role !== 'admin' && (
                <div className="form-group form-span-2"><label className="form-label">Bio</label><textarea className="form-control" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></div>
              )}
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} /> {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </form>
        </div>

        <div className="card" style={{ height: 'fit-content' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <Lock size={18} color="var(--primary-purple)" /> Change Password
          </h3>
          <form onSubmit={handleChangePwd}>
            <div className="form-group"><label className="form-label">Current Password</label><input type="password" required className="form-control" value={pwd.old_password} onChange={(e) => setPwd({ ...pwd, old_password: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">New Password</label><input type="password" required minLength={6} className="form-control" value={pwd.new_password} onChange={(e) => setPwd({ ...pwd, new_password: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Confirm New Password</label><input type="password" required minLength={6} className="form-control" value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} /></div>
            <button type="submit" className="btn btn-secondary btn-full">Update Password</button>
          </form>
        </div>
      </div>
    </div>
  );
}
