import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Sparkles, FileText, Flag, MessageSquare, AlertTriangle } from 'lucide-react';
import { notificationsAPI, extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, formatDateTime } from '../components/UI';

const ICON_MAP = {
  ai: Sparkles,
  submission: FileText,
  milestone: Flag,
  feedback: MessageSquare,
  alert: AlertTriangle,
};

export default function NotificationsPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadItems = async () => {
    setLoading(true);
    try {
      const res = await notificationsAPI.list();
      setItems(res.data || []);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const markAll = async () => {
    await notificationsAPI.markAllRead();
    showToast('All notifications marked as read.');
    loadItems();
  };

  const openNotif = async (n) => {
    if (!n.is_read) {
      await notificationsAPI.markRead(n.id);
    }
    if (n.link) navigate(n.link);
    else loadItems();
  };

  if (loading) return <LoadingState />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Notifications Center</h1>
          <p>Deadline alerts, guide reviews, feedback messages, and AI health updates.</p>
        </div>
        {items.some((i) => !i.is_read) && (
          <button className="btn btn-secondary" onClick={markAll}>
            <CheckCheck size={16} /> Mark All as Read
          </button>
        )}
      </div>

      <div className="card">
        {items.length === 0 ? (
          <EmptyState icon={Bell} title="All caught up!" description="You have no notifications right now." />
        ) : (
          items.map((n) => {
            const Icon = ICON_MAP[n.notification_type] || Bell;
            return (
              <div
                key={n.id}
                className="list-item"
                style={{
                  cursor: 'pointer',
                  background: !n.is_read ? '#f0f7ff' : 'transparent',
                  padding: '14px 16px',
                  borderRadius: 10,
                  marginBottom: 6,
                }}
                onClick={() => openNotif(n)}
              >
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <div className={`stat-icon ${n.notification_type === 'alert' ? 'red' : n.notification_type === 'ai' ? 'purple' : 'blue'}`} style={{ width: 38, height: 38 }}>
                    <Icon size={17} />
                  </div>
                  <div>
                    <div style={{ fontWeight: !n.is_read ? 700 : 600, fontSize: '0.9rem' }}>
                      {n.title} {!n.is_read && <span className="badge badge-info" style={{ marginLeft: 6 }}>New</span>}
                    </div>
                    <p style={{ fontSize: '0.84rem', marginTop: 2 }}>{n.message}</p>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-light)', marginTop: 4 }}>{formatDateTime(n.created_at)}</div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
