import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Sparkles,
  BarChart3,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../services/api';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail, demoPwd) => {
    setEmail(demoEmail);
    setPassword(demoPwd);
    setError('');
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
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.3rem', letterSpacing: '-0.02em' }}>
              TrackAI
            </div>
            <div style={{ fontSize: '0.78rem', opacity: 0.85 }}>Academic Project Platform</div>
          </div>
        </div>

        <div>
          <h1>Intelligent Tracking for Final-Year Academic Excellence.</h1>
          <p>
            A unified workspace empowering students, faculty guides, and department
            administrators with milestone tracking, report reviews, and AI-guided delay
            prediction powered by Django &amp; MySQL.
          </p>

          <div className="auth-features">
            <div className="auth-feature-item">
              <Sparkles size={20} />
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>AI Progress &amp; Delay Intelligence</div>
                <div style={{ fontSize: '0.8rem', opacity: 0.84 }}>
                  Automatically classifies projects as On Track, At Risk, or Delayed.
                </div>
              </div>
            </div>
            <div className="auth-feature-item">
              <BarChart3 size={20} />
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Real-Time Role Analytics</div>
                <div style={{ fontSize: '0.8rem', opacity: 0.84 }}>
                  Interactive weekly progress, milestone velocity, and submission tracking.
                </div>
              </div>
            </div>
            <div className="auth-feature-item">
              <ShieldCheck size={20} />
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Role-Based Access &amp; JWT Security</div>
                <div style={{ fontSize: '0.8rem', opacity: 0.84 }}>
                  Dedicated dashboards for Admin, Faculty Guides, and Students.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ fontSize: '0.8rem', opacity: 0.78, position: 'relative', zIndex: 1 }}>
          TrackAI Final-Year Major Project &bull; React &bull; Django REST &bull; MySQL
        </div>
      </div>

      <div className="auth-form-side">
        <div className="auth-card">
          <div style={{ marginBottom: 26 }}>
            <h2 style={{ fontSize: '1.5rem', marginBottom: 6 }}>Welcome back</h2>
            <p style={{ fontSize: '0.88rem' }}>Sign in to continue to your academic dashboard.</p>
          </div>

          {error && (
            <div className="alert alert-danger">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                type="email"
                className="form-control"
                placeholder="you@trackai.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-password"
                  type={showPwd ? 'text' : 'password'}
                  className="form-control"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{ paddingRight: 40 }}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-light)',
                    cursor: 'pointer',
                    display: 'flex',
                  }}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                >
                  {showPwd ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full btn-lg"
              disabled={submitting}
              style={{ marginTop: 8 }}
            >
              {submitting ? 'Signing in...' : 'Sign In'}
              {!submitting && <ArrowRight size={17} />}
            </button>
          </form>

          <div className="demo-creds">
            <div className="demo-creds-title">Quick Demo Login</div>
            <div className="demo-btn-row">
              <button
                type="button"
                className="demo-btn"
                onClick={() => fillDemo('student@trackai.edu', 'Student@123')}
              >
                Student
              </button>
              <button
                type="button"
                className="demo-btn"
                onClick={() => fillDemo('faculty@trackai.edu', 'Faculty@123')}
              >
                Faculty
              </button>
              <button
                type="button"
                className="demo-btn"
                onClick={() => fillDemo('admin@trackai.edu', 'Admin@123')}
              >
                Admin
              </button>
            </div>
          </div>

          <p style={{ textAlign: 'center', marginTop: 22, fontSize: '0.86rem' }}>
            New to TrackAI?{' '}
            <Link to="/register" style={{ fontWeight: 600 }}>
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
