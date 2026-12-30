import React from 'react';
import { X, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';

export function getInitials(name = 'User') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('') || 'U';
}

export function Avatar({ name, color = '#4F46E5', size = 'md' }) {
  const cls = size === 'sm' ? 'avatar avatar-sm' : size === 'lg' ? 'avatar avatar-lg' : 'avatar';
  return (
    <span className={cls} style={{ background: color }} title={name}>
      {getInitials(name)}
    </span>
  );
}

export function StatCard({ label, value, sub, icon: Icon, tone = 'blue' }) {
  return (
    <div className="stat-card">
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
      {Icon && (
        <div className={`stat-icon ${tone}`}>
          <Icon size={21} />
        </div>
      )}
    </div>
  );
}

export function HealthBadge({ status }) {
  const map = {
    on_track: { label: 'On Track', cls: 'badge-success', Icon: CheckCircle2 },
    at_risk: { label: 'At Risk', cls: 'badge-warning', Icon: AlertTriangle },
    delayed: { label: 'Delayed', cls: 'badge-danger', Icon: Clock },
  };
  const cfg = map[status] || map.on_track;
  const Icon = cfg.Icon;
  return (
    <span className={`badge ${cfg.cls}`}>
      <Icon size={12} />
      {cfg.label}
    </span>
  );
}

export function StatusBadge({ status }) {
  const map = {
    proposed: { label: 'Proposed', cls: 'badge-neutral' },
    active: { label: 'Active', cls: 'badge-info' },
    review: { label: 'In Review', cls: 'badge-purple' },
    completed: { label: 'Completed', cls: 'badge-success' },
    on_hold: { label: 'On Hold', cls: 'badge-warning' },
    pending: { label: 'Pending', cls: 'badge-warning' },
    in_progress: { label: 'In Progress', cls: 'badge-info' },
    delayed: { label: 'Delayed', cls: 'badge-danger' },
    todo: { label: 'To Do', cls: 'badge-neutral' },
    approved: { label: 'Approved', cls: 'badge-success' },
    rejected: { label: 'Rejected', cls: 'badge-danger' },
    revision_requested: { label: 'Revision Requested', cls: 'badge-warning' },
    low: { label: 'Low', cls: 'badge-neutral' },
    medium: { label: 'Medium', cls: 'badge-info' },
    high: { label: 'High', cls: 'badge-warning' },
    critical: { label: 'Critical', cls: 'badge-danger' },
  };
  const cfg = map[status] || { label: status || 'Unknown', cls: 'badge-neutral' };
  return <span className={`badge ${cfg.cls}`}>{cfg.label}</span>;
}

export function ProgressBar({ value = 0, label, health, lg = false }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="progress-wrap">
      {label !== false && (
        <div className="progress-meta">
          <span>{label || 'Progress'}</span>
          <span>{pct}%</span>
        </div>
      )}
      <div className={`progress-track ${lg ? 'lg' : ''}`}>
        <div
          className={`progress-fill ${health || ''}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, large = false }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className={`modal-panel ${large ? 'modal-lg' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>{title}</h3>
          <button
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close modal"
            style={{ padding: 6 }}
          >
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && (
        <div className="empty-state-icon">
          <Icon size={26} />
        </div>
      )}
      <h3 style={{ marginBottom: 6 }}>{title}</h3>
      {description && (
        <p style={{ maxWidth: 420, margin: '0 auto 18px', fontSize: '0.88rem' }}>
          {description}
        </p>
      )}
      {action}
    </div>
  );
}

export function LoadingState({ label = 'Loading data...' }) {
  return (
    <div className="loading-center">
      <div className="spinner" />
      <span style={{ fontSize: '0.86rem' }}>{label}</span>
    </div>
  );
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
