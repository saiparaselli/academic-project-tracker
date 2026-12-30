import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lightbulb,
  ListChecks,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import { aiAPI, extractErrorMessage, projectsAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import { HealthBadge, LoadingState, ProgressBar, StatCard, StatusBadge, formatDate } from '../components/UI';

export default function AIGuidancePage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshingId, setRefreshingId] = useState(null);

  const loadGuidance = async () => {
    setLoading(true);
    try {
      const res = await aiAPI.guidance();
      setData(res.data);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to run AI guidance engine.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGuidance();
  }, []);

  const persistAnalysis = async (projectId) => {
    setRefreshingId(projectId);
    try {
      await projectsAPI.aiAnalysis(projectId, true);
      showToast('AI insight snapshot saved to MySQL!');
      loadGuidance();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setRefreshingId(null);
    }
  };

  if (loading) return <LoadingState label="Running Python AI Progress Intelligence Engine..." />;

  const { overview, projects, delayed_milestones, recommended_tasks } = data || {};

  return (
    <div>
      <div className="hero-banner">
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <Sparkles size={22} />
            <h1>AI Progress Guidance Center</h1>
          </div>
          <p>
            Rule-driven Python intelligence analyzes milestone deadlines, completion velocity,
            overdue tasks, and weekly log cadence to predict project delays without requiring paid AI API keys.
          </p>
        </div>
        <button className="btn btn-white" style={{ position: 'relative', zIndex: 1 }} onClick={loadGuidance}>
          <RefreshCw size={15} /> Re-Analyze Portfolio
        </button>
      </div>

      {/* Overview KPIs */}
      <div className="stats-grid">
        <StatCard label="Projects Analyzed" value={overview.total_analyzed} icon={Sparkles} tone="purple" />
        <StatCard label="On Track" value={overview.on_track} icon={CheckCircle2} tone="green" />
        <StatCard label="At Risk" value={overview.at_risk} icon={AlertTriangle} tone="amber" />
        <StatCard label="Delayed" value={overview.delayed} icon={Clock} tone="red" />
        <StatCard label="Avg Risk Score" value={`${overview.average_risk_score}/100`} sub={`${overview.total_delayed_milestones} delayed milestone(s)`} icon={Lightbulb} tone="blue" />
      </div>

      {/* Project-by-Project Health Assessments */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <div>
            <h3>Project Health &amp; Delay Predictions</h3>
            <p>Sorted by highest risk score so urgent interventions appear first</p>
          </div>
          <span className="badge badge-purple">Engine: {data.provider}</span>
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          {projects.map((p) => (
            <div key={p.project_id} className="ai-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Link to={`/projects/${p.project_id}`} style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.04rem', color: 'var(--text-primary)' }}>
                      {p.project_title}
                    </Link>
                    <HealthBadge status={p.health_status} />
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    Student: {p.student_name} &bull; Predicted Finish: <strong>{formatDate(p.predicted_completion_date)}</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => persistAnalysis(p.project_id)}
                    disabled={refreshingId === p.project_id}
                  >
                    <RefreshCw size={13} /> Save Log
                  </button>
                  <Link to={`/projects/${p.project_id}`} className="btn btn-primary btn-sm">
                    Open <ArrowRight size={13} />
                  </Link>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 12 }}>
                <div style={{ background: '#fff', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)' }}>
                  <ProgressBar value={p.progress_percentage} health={p.health_status} label={`Actual vs ${p.expected_progress}% Plan`} />
                </div>
                <div style={{ background: '#fff', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Risk Score</div>
                  <div style={{ fontWeight: 800, fontSize: '1.15rem', color: p.risk_score >= 55 ? 'var(--danger)' : p.risk_score >= 28 ? 'var(--warning)' : 'var(--success)' }}>
                    {p.risk_score} / 100
                  </div>
                </div>
                <div style={{ background: '#fff', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Delay Probability</div>
                  <div style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--primary-purple)' }}>
                    {p.delay_probability}%
                  </div>
                </div>
              </div>

              <p style={{ fontSize: '0.86rem', color: 'var(--text-primary)', marginBottom: 8 }}>{p.weekly_summary}</p>
              {p.suggestions?.slice(0, 2).map((s, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', marginTop: 6, background: '#fff', padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <StatusBadge status={s.priority} />
                  <strong>{s.title}:</strong>
                  <span style={{ color: 'var(--text-secondary)' }}>{s.detail}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Delayed Milestones & Next Task Recommendations */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--danger)' }}>
              <AlertTriangle size={18} /> Delayed Milestones
            </h3>
          </div>
          {delayed_milestones.length === 0 ? (
            <p style={{ textAlign: 'center', padding: 24, color: 'var(--success)' }}>No delayed milestones detected!</p>
          ) : (
            delayed_milestones.map((m) => (
              <div key={`${m.project_id}-${m.id}`} className="list-item">
                <div>
                  <Link to={`/projects/${m.project_id}`} style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{m.title}</Link>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{m.project_title} &bull; Due {formatDate(m.due_date)}</div>
                </div>
                <span className="badge badge-danger">{m.days_overdue}d overdue</span>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ListChecks size={18} color="var(--primary-purple)" /> Recommended Next Tasks
            </h3>
          </div>
          {recommended_tasks.length === 0 ? (
            <p style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>No pending task recommendations.</p>
          ) : (
            recommended_tasks.map((rt, i) => (
              <div key={i} className="list-item">
                <div>
                  <Link to={`/projects/${rt.project_id}`} style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.88rem' }}>{rt.title}</Link>
                  <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)' }}>{rt.project_title} &bull; {rt.reason}</div>
                </div>
                <StatusBadge status={rt.priority} />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
