import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Clock,
  TrendingUp,
  Users,
  FileText,
  Sparkles,
  ArrowRight,
  Calendar,
  Building2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { analyticsAPI, extractErrorMessage } from '../services/api';
import { StatCard, HealthBadge, ProgressBar, LoadingState, formatDate } from '../components/UI';

const STATUS_COLORS = ['#2563EB', '#6D28D9', '#10B981', '#F59E0B', '#64748B'];

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsAPI.dashboard();
      setData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load dashboard analytics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <LoadingState label="Aggregating real-time analytics from MySQL..." />;

  if (error) {
    return (
      <div className="alert alert-danger">
        <AlertTriangle size={18} />
        <div style={{ flex: 1 }}>{error}</div>
        <button className="btn btn-secondary btn-sm" onClick={loadDashboard}>Retry</button>
      </div>
    );
  }

  const { kpis, charts, student_performance, upcoming_deadlines, recent_activity, system, faculty_summary } = data;
  const roleSubtitle = {
    admin: 'Monitor all departments, faculty guides, project health, and system-wide analytics.',
    faculty: 'Track assigned students, review pending submissions, and address delayed milestones early.',
    student: 'Track your academic project milestones, log weekly progress, and follow AI recommendations.',
  };

  return (
    <div>
      {/* Welcome Banner */}
      <div className="hero-banner">
        <div style={{ position: 'relative', zIndex: 1 }}>
          <h1>Welcome back, {user?.first_name || user?.full_name}!</h1>
          <p>{roleSubtitle[user?.role] || roleSubtitle.student}</p>
        </div>
        <div className="page-actions" style={{ position: 'relative', zIndex: 1 }}>
          <Link to="/ai-guidance" className="btn btn-white">
            <Sparkles size={16} />
            AI Health Center
          </Link>
          <Link
            to="/projects"
            className="btn"
            style={{
              background: 'rgba(255,255,255,0.18)',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.32)',
            }}
          >
            {user?.role === 'student' ? 'Manage My Project' : 'View Projects'}
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      {/* Primary KPI Row */}
      <div className="stats-grid">
        <StatCard
          label="Total Projects"
          value={kpis.total_projects}
          sub={`${kpis.active_projects} active`}
          icon={FolderKanban}
          tone="blue"
        />
        <StatCard
          label="Overall Completion"
          value={`${kpis.overall_completion}%`}
          sub={`${kpis.completed_projects} completed`}
          icon={TrendingUp}
          tone="purple"
        />
        <StatCard
          label="Pending Tasks"
          value={kpis.pending_tasks}
          sub={`${kpis.overdue_tasks} overdue`}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Delayed Projects"
          value={kpis.delayed_projects}
          sub={`${kpis.at_risk_projects} at risk`}
          icon={AlertTriangle}
          tone="red"
        />
        {user?.role === 'admin' && system ? (
          <StatCard
            label="Students & Faculty"
            value={system.total_students + system.total_faculty}
            sub={`${system.total_students} students · ${system.total_faculty} faculty`}
            icon={Users}
            tone="green"
          />
        ) : user?.role === 'faculty' && faculty_summary ? (
          <StatCard
            label="Pending Reviews"
            value={faculty_summary.pending_reviews}
            sub={`${faculty_summary.assigned_students} assigned student(s)`}
            icon={FileText}
            tone="green"
          />
        ) : (
          <StatCard
            label="Completed Tasks"
            value={kpis.completed_tasks}
            sub={`${kpis.pending_submissions} pending report(s)`}
            icon={CheckCircle2}
            tone="green"
          />
        )}
      </div>

      {/* Admin quick system strip */}
      {user?.role === 'admin' && system && (
        <div className="card" style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, padding: '16px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Building2 size={19} color="var(--primary-purple)" />
            <span style={{ fontWeight: 600 }}>System Pulse:</span>
            <span style={{ color: 'var(--text-secondary)' }}>
              {system.total_departments} Departments &bull; {system.total_batches} Batches &bull; {system.unassigned_projects} Unassigned Project(s)
            </span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/users" className="btn btn-secondary btn-sm">Manage Users</Link>
            <Link to="/departments" className="btn btn-primary btn-sm">Departments</Link>
          </div>
        </div>
      )}

      {/* Charts Row 1 */}
      <div className="grid-2-1">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Weekly Progress Trend</h3>
              <p>Average reported completion % logged over the last 8 weeks</p>
            </div>
            <span className="badge badge-purple">Live MySQL Data</span>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <AreaChart data={charts.weekly_progress} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="progressGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="week" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} unit="%" />
                <Tooltip
                  contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0', boxShadow: '0 8px 20px rgba(15,23,42,0.08)' }}
                />
                <Area
                  type="monotone"
                  dataKey="progress"
                  name="Completion %"
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#progressGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Project Status Distribution</h3>
              <p>Breakdown across workflow stages</p>
            </div>
          </div>
          {charts.status_distribution.length === 0 ? (
            <div className="empty-state" style={{ padding: '40px 16px' }}>
              <p>No projects available yet.</p>
            </div>
          ) : (
            <div style={{ width: '100%', height: 230 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={charts.status_distribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={4}
                  >
                    {charts.status_distribution.map((_, idx) => (
                      <Cell key={idx} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 6 }}>
            {charts.status_distribution.map((item, idx) => (
              <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem' }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: STATUS_COLORS[idx % STATUS_COLORS.length] }} />
                <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                  {item.name}: <strong>{item.value}</strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row 2: Health & Upcoming Deadlines */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>AI Project Health Distribution</h3>
              <p>On Track vs At Risk vs Delayed</p>
            </div>
            <Link to="/ai-guidance" style={{ fontSize: '0.82rem', fontWeight: 600 }}>Open AI Center →</Link>
          </div>
          <div style={{ width: '100%', height: 230 }}>
            <ResponsiveContainer>
              <BarChart data={charts.health_distribution} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="value" name="Projects" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {charts.health_distribution.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Upcoming Deadlines</h3>
              <p>Nearest pending milestones across your projects</p>
            </div>
            <Link to="/milestones" style={{ fontSize: '0.82rem', fontWeight: 600 }}>View all →</Link>
          </div>
          {upcoming_deadlines.length === 0 ? (
            <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
              All milestones completed! Great work.
            </div>
          ) : (
            <div>
              {upcoming_deadlines.slice(0, 5).map((item) => (
                <div key={item.id} className="list-item">
                  <div style={{ minWidth: 0 }}>
                    <Link
                      to={`/projects/${item.project_id}`}
                      style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}
                    >
                      {item.title}
                    </Link>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      {item.project_title}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <span className={`badge ${item.is_overdue ? 'badge-danger' : item.days_left <= 7 ? 'badge-warning' : 'badge-info'}`}>
                      <Calendar size={11} />
                      {item.is_overdue ? `${Math.abs(item.days_left)}d overdue` : `${item.days_left}d left`}
                    </span>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-light)', marginTop: 3 }}>
                      {formatDate(item.due_date)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Student Performance Table + Recent Feedback */}
      <div className="grid-2-1">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>{user?.role === 'student' ? 'My Project Performance' : 'Student Performance Overview'}</h3>
              <p>Completion progress, task execution, and AI health status</p>
            </div>
          </div>
          {student_performance.length === 0 ? (
            <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
              No project records yet. Create your first project from the Projects page.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Project / Student</th>
                    <th>Progress</th>
                    <th>Tasks</th>
                    <th>Health</th>
                  </tr>
                </thead>
                <tbody>
                  {student_performance.slice(0, 6).map((row) => (
                    <tr key={row.project_id}>
                      <td>
                        <Link
                          to={`/projects/${row.project_id}`}
                          style={{ fontWeight: 600, color: 'var(--text-primary)' }}
                        >
                          {row.project_title}
                        </Link>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{row.student_name}</div>
                      </td>
                      <td style={{ minWidth: 130 }}>
                        <ProgressBar value={row.progress} health={row.health_status} label={false} />
                        <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                          {row.progress}%
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>
                        {row.completed_tasks}/{row.total_tasks}
                      </td>
                      <td>
                        <HealthBadge status={row.health_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Recent Feedback Activity</h3>
              <p>Latest guide suggestions &amp; reviews</p>
            </div>
            <Activity size={18} color="var(--primary-purple)" />
          </div>
          {recent_activity.length === 0 ? (
            <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
              No recent review feedback yet.
            </div>
          ) : (
            <div>
              {recent_activity.map((act) => (
                <div key={act.id} className="list-item">
                  <div style={{ minWidth: 0 }}>
                    <Link
                      to={`/projects/${act.project_id}`}
                      style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text-primary)' }}
                    >
                      {act.title}
                    </Link>
                    <p style={{ fontSize: '0.79rem', color: 'var(--text-secondary)', marginTop: 3 }}>
                      {act.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
