import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GraduationCap, AlertCircle, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authAPI, extractErrorMessage } from '../services/api';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [departments, setDepartments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    role: 'student',
    department: '',
    batch: '',
    roll_number: '',
    semester: 8,
    employee_id: '',
    designation: 'Assistant Professor',
    specialization: '',
    password: '',
    confirm_password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    authAPI
      .publicMeta()
      .then((res) => {
        setDepartments(res.data.departments || []);
        setBatches(res.data.batches || []);
      })
      .catch(() => {});
  }, []);

  const update = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const filteredBatches = form.department
    ? batches.filter((b) => String(b.department_id) === String(form.department))
    : batches;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        department: form.department ? Number(form.department) : null,
        batch: form.batch ? Number(form.batch) : null,
        semester: Number(form.semester) || 8,
      };
      await register(payload);
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Registration failed. Please check your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative', zIndex: 1 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'rgba(255,255,255,0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid rgba(255,255,255,0.3)',
            }}
          >
            <GraduationCap size={26} />
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.3rem' }}>
            TrackAI
          </div>
        </div>

        <div>
          <h1>Launch your academic project journey with AI clarity.</h1>
          <p>
            Register as a Student to propose and track milestones, or as a Faculty Guide
            to review reports, mentor students, and spot risks early.
          </p>
        </div>

        <div style={{ fontSize: '0.8rem', opacity: 0.78, position: 'relative', zIndex: 1 }}>
          Secure JWT Authentication &bull; Normalized MySQL Database
        </div>
      </div>

      <div className="auth-form-side">
        <div className="auth-card wide">
          <div style={{ marginBottom: 22 }}>
            <h2 style={{ fontSize: '1.45rem', marginBottom: 6 }}>Create your account</h2>
            <p style={{ fontSize: '0.86rem' }}>Fill in your academic details to get started.</p>
          </div>

          {error && (
            <div className="alert alert-danger">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-grid" style={{ marginBottom: 14 }}>
              <div className="form-group">
                <label className="form-label">First Name</label>
                <input
                  className="form-control"
                  value={form.first_name}
                  onChange={(e) => update('first_name', e.target.value)}
                  required
                  placeholder="e.g. Sai"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Last Name</label>
                <input
                  className="form-control"
                  value={form.last_name}
                  onChange={(e) => update('last_name', e.target.value)}
                  required
                  placeholder="e.g. Kiran"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  className="form-control"
                  value={form.email}
                  onChange={(e) => update('email', e.target.value)}
                  required
                  placeholder="student@college.edu"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input
                  className="form-control"
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Account Role</label>
                <select
                  className="form-control"
                  value={form.role}
                  onChange={(e) => update('role', e.target.value)}
                >
                  <option value="student">Student</option>
                  <option value="faculty">Faculty / Project Guide</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Department</label>
                <select
                  className="form-control"
                  value={form.department}
                  onChange={(e) => update('department', e.target.value)}
                >
                  <option value="">Select department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>

              {form.role === 'student' ? (
                <>
                  <div className="form-group">
                    <label className="form-label">Roll Number</label>
                    <input
                      className="form-control"
                      value={form.roll_number}
                      onChange={(e) => update('roll_number', e.target.value)}
                      placeholder="e.g. 23CS105"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Academic Batch</label>
                    <select
                      className="form-control"
                      value={form.batch}
                      onChange={(e) => update('batch', e.target.value)}
                    >
                      <option value="">Select batch</option>
                      {filteredBatches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} (Sem {b.semester})
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div className="form-group">
                    <label className="form-label">Employee ID</label>
                    <input
                      className="form-control"
                      value={form.employee_id}
                      onChange={(e) => update('employee_id', e.target.value)}
                      placeholder="e.g. FAC-205"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Specialization</label>
                    <input
                      className="form-control"
                      value={form.specialization}
                      onChange={(e) => update('specialization', e.target.value)}
                      placeholder="e.g. AI / Cloud Systems"
                    />
                  </div>
                </>
              )}

              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={form.password}
                  onChange={(e) => update('password', e.target.value)}
                  required
                  minLength={6}
                  placeholder="Min. 6 characters"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Confirm Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={form.confirm_password}
                  onChange={(e) => update('confirm_password', e.target.value)}
                  required
                  minLength={6}
                  placeholder="Repeat password"
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full btn-lg"
              disabled={submitting}
              style={{ marginTop: 8 }}
            >
              <UserPlus size={17} />
              {submitting ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 20, fontSize: '0.86rem' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ fontWeight: 600 }}>
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
