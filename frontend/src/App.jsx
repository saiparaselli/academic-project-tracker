import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ProjectsPage from './pages/ProjectsPage';
import ProjectDetailPage from './pages/ProjectDetailPage';
import MilestonesPage from './pages/MilestonesPage';
import TasksPage from './pages/TasksPage';
import SubmissionsPage from './pages/SubmissionsPage';
import AIGuidancePage from './pages/AIGuidancePage';
import AnalyticsPage from './pages/AnalyticsPage';
import UsersPage from './pages/UsersPage';
import DepartmentsPage from './pages/DepartmentsPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';

function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

function AppRoutes() {
  const wrap = (page, roles) => (
    <ProtectedRoute allowedRoles={roles}>
      <Layout>{page}</Layout>
    </ProtectedRoute>
  );

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />

      <Route path="/dashboard" element={wrap(<DashboardPage />)} />
      <Route path="/projects" element={wrap(<ProjectsPage />)} />
      <Route path="/projects/:id" element={wrap(<ProjectDetailPage />)} />
      <Route path="/milestones" element={wrap(<MilestonesPage />)} />
      <Route path="/tasks" element={wrap(<TasksPage />)} />
      <Route path="/submissions" element={wrap(<SubmissionsPage />)} />
      <Route path="/ai-guidance" element={wrap(<AIGuidancePage />)} />
      <Route path="/analytics" element={wrap(<AnalyticsPage />)} />
      <Route path="/users" element={wrap(<UsersPage />, ['admin'])} />
      <Route path="/departments" element={wrap(<DepartmentsPage />, ['admin'])} />
      <Route path="/notifications" element={wrap(<NotificationsPage />)} />
      <Route path="/profile" element={wrap(<ProfilePage />)} />

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
