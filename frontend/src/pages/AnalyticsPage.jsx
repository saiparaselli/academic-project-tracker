import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { BarChart3, TrendingUp } from 'lucide-react';
import { analyticsAPI, extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LoadingState, StatCard } from '../components/UI';

const COLORS = ['#2563EB', '#7C3AED', '#10B981', '#F59E0B', '#EF4444'];

export default function AnalyticsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsAPI
      .dashboard()
      .then((res) => setData(res.data))
      .catch((err) => showToast(extractErrorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Generating interactive charts..." />;
  if (!data) return null;

  const { kpis, charts, student_performance } = data;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Analytics &amp; Performance Reports</h1>
          <p>Visual breakdown of progress velocity, weekly effort hours, and department benchmarks.</p>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard label="Overall Completion" value={`${kpis.overall_completion}%`} icon={TrendingUp} tone="blue" />
        <StatCard label="Active Projects" value={kpis.active_projects} icon={BarChart3} tone="purple" />
        <StatCard label="Completed Tasks" value={kpis.completed_tasks} sub={`${kpis.pending_tasks} pending`} tone="green" />
        <StatCard label="On Track Rate" value={`${kpis.total_projects ? Math.round((kpis.on_track_projects / kpis.total_projects) * 100) : 0}%`} tone="amber" />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Weekly Hours Logged vs Tasks Completed</h3>
              <p>Effort and output trend over the last 8 weeks</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer>
              <LineChart data={charts.weekly_progress}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="week" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="hours" name="Hours Logged" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="tasks_completed" name="Tasks Completed" stroke="#7C3AED" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Student Completion Ranking</h3>
              <p>Percentage completion per project</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer>
              <BarChart data={student_performance.slice(0, 8)} layout="vertical" margin={{ left: 24, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis type="category" dataKey="student_name" width={105} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip />
                <Bar dataKey="progress" name="Progress %" fill="#4F46E5" radius={[0, 6, 6, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Department Benchmarks</h3>
              <p>Average completion % and project volume by department</p>
            </div>
          </div>
          {charts.department_stats?.length ? (
            <div style={{ width: '100%', height: 270 }}>
              <ResponsiveContainer>
                <BarChart data={charts.department_stats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="department" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="avg_progress" name="Avg Progress %" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="projects" name="Projects" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Department comparisons are visible to faculty and administrators.</p>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Project Status Breakdown</h3>
              <p>Live distribution across all project stages</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={charts.status_distribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={92} innerRadius={52} paddingAngle={3}>
                  {charts.status_distribution.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
