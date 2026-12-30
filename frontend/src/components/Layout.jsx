import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Flag,
  FileText,
  Sparkles,
  BarChart3,
  Users,
  Building2,
  Bell,
  UserCircle,
  LogOut,
  Menu,
  X,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { notificationsAPI } from '../services/api';
import { Avatar, formatDateTime } from './UI';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifs, setRecentNotifs] = useState([]);
  const dropdownRef = useRef(null);

  const loadNotifications = async () => {
    try {
      const [countRes, listRes] = await Promise.all([
        notificationsAPI.unreadCount(),
        notificationsAPI.list(),
      ]);
      setUnreadCount(countRes.data.unread_count || 0);
      setRecentNotifs((listRes.data || []).slice(0, 6));
    } catch {
      // Ignore transient poll errors
    }
  };

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 45000);
    return () => clearInterval(timer);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    await notificationsAPI.markAllRead();
    loadNotifications();
  };

  const handleNotifClick = async (notif) => {
    if (!notif.is_read) {
      await notificationsAPI.markRead(notif.id);
      loadNotifications();
    }
    setNotifOpen(false);
    if (notif.link) navigate(notif.link);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { section: 'Workspace' },
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/projects', label: 'Projects', icon: FolderKanban },
    { to: '/milestones', label: 'Milestones', icon: Flag },
    { to: '/tasks', label: 'Tasks', icon: CheckSquare },
    { to: '/submissions', label: 'Submissions', icon: FileText },
    { section: 'Intelligence' },
    { to: '/ai-guidance', label: 'AI Guidance', icon: Sparkles },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  ];

  if (user?.role === 'admin') {
    navItems.push(
      { section: 'Administration' },
      { to: '/users', label: 'Users & Guides', icon: Users },
      { to: '/departments', label: 'Departments & Batches', icon: Building2 }
    );
  }

  navItems.push(
    { section: 'Account' },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { to: '/profile', label: 'Profile Settings', icon: UserCircle }
  );

  const roleLabels = {
    admin: 'Administrator',
    faculty: 'Faculty Guide',
    student: 'Student',
  };

  const pageTitleMap = {
    '/dashboard': 'Dashboard Overview',
    '/projects': 'Academic Projects',
    '/milestones': 'Project Milestones',
    '/tasks': 'Tasks Board',
    '/submissions': 'Report Submissions',
    '/ai-guidance': 'AI Progress Guidance',
    '/analytics': 'Analytics & Insights',
    '/users': 'User & Guide Management',
    '/departments': 'Departments & Batches',
    '/notifications': 'Notifications Center',
    '/profile': 'Profile & Security',
  };

  const topTitle = location.pathname.startsWith('/projects/')
    ? 'Project Workspace'
    : pageTitleMap[location.pathname] || 'TrackAI Platform';

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-logo">
            <GraduationCap size={22} />
          </div>
          <div className="brand-text">
            <span className="brand-name">TrackAI</span>
            <span className="brand-sub">Academic Tracker</span>
          </div>
          <button
            className="mobile-menu-btn"
            style={{ marginLeft: 'auto' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item, idx) =>
            item.section ? (
              <div key={`sec-${idx}`} className="nav-section-label">
                {item.section}
              </div>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <item.icon size={18} />
                <span>{item.label}</span>
                {item.badge > 0 && <span className="nav-badge">{item.badge}</span>}
              </NavLink>
            )
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-card">
            <Avatar name={user?.full_name} color={user?.avatar_color} />
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{user?.full_name}</div>
              <div className="sidebar-user-role">{roleLabels[user?.role] || user?.role}</div>
            </div>
          </div>
          <button className="btn btn-secondary btn-full btn-sm" onClick={handleLogout}>
            <LogOut size={15} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <span className="topbar-title">{topTitle}</span>
          </div>

          <div className="topbar-right">
            <div className="role-chip">
              <ShieldCheck size={14} />
              <span className="hide-sm">{roleLabels[user?.role] || user?.role}</span>
            </div>

            <div style={{ position: 'relative' }} ref={dropdownRef}>
              <button
                className="icon-btn"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  if (!notifOpen) loadNotifications();
                }}
                aria-label="Notifications"
              >
                <Bell size={18} />
                {unreadCount > 0 && <span className="notif-dot">{unreadCount > 9 ? '9+' : unreadCount}</span>}
              </button>

              {notifOpen && (
                <div className="dropdown-menu">
                  <div className="dropdown-header">
                    <strong style={{ fontSize: '0.86rem' }}>Notifications</strong>
                    {unreadCount > 0 && (
                      <button
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '2px 8px', fontSize: '0.74rem' }}
                        onClick={handleMarkAllRead}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                    {recentNotifs.length === 0 ? (
                      <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                        You're all caught up!
                      </div>
                    ) : (
                      recentNotifs.map((n) => (
                        <div
                          key={n.id}
                          className={`dropdown-item ${!n.is_read ? 'unread' : ''}`}
                          onClick={() => handleNotifClick(n)}
                        >
                          <div style={{ fontWeight: 600, fontSize: '0.82rem', marginBottom: 2 }}>{n.title}</div>
                          <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)' }}>{n.message}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-light)', marginTop: 4 }}>
                            {formatDateTime(n.created_at)}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <div style={{ padding: 10, borderTop: '1px solid var(--border)', textAlign: 'center' }}>
                    <button
                      className="btn btn-ghost btn-sm btn-full"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/notifications');
                      }}
                    >
                      View all notifications
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
