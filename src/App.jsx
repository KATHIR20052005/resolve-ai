import { useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, Link } from 'react-router-dom';
import { ShieldAlert, Compass } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { AppDataProvider } from './context/AppDataContext.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { AppLayout } from './components/AppLayout.jsx';
import { getHomeRouteForRole } from './utils/authErrors.js';
import { LoginPage } from './pages/LoginPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { TicketsPage } from './pages/TicketsPage.jsx';
import { CreateTicketPage } from './pages/CreateTicketPage.jsx';
import { TicketWorkspacePage } from './pages/TicketWorkspacePage.jsx';
import { AssistantPage } from './pages/AssistantPage.jsx';
import { KnowledgeBasePage } from './pages/KnowledgeBasePage.jsx';
import { TeamsPage } from './pages/TeamsPage.jsx';
import { UsersPage } from './pages/UsersPage.jsx';
import { SlaMonitoringPage } from './pages/SlaMonitoringPage.jsx';
import { AnalyticsPage } from './pages/AnalyticsPage.jsx';
import { AuditLogsPage } from './pages/AuditLogsPage.jsx';
import { NotificationsPage } from './pages/NotificationsPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';

function AccessDeniedPage() {
  return (
    <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-10 text-center max-w-md mx-auto mt-10">
      <div className="w-12 h-12 rounded-xl bg-[#FEE9E7] text-[#B42318] flex items-center justify-center mx-auto mb-4">
        <ShieldAlert className="w-6 h-6" />
      </div>
      <h1 className="text-lg font-bold text-[#17233D] dark:text-white">Access denied</h1>
      <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1.5 mb-5">
        Your current role does not have permission to view this page.
      </p>
      <Link to="/dashboard" className="inline-flex px-4 py-2 rounded-lg bg-[#4D54D6] text-white text-sm font-medium">
        Return to overview
      </Link>
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-10 text-center max-w-md mx-auto mt-10">
      <div className="w-12 h-12 rounded-xl bg-[#EEEDFF] text-[#4D54D6] flex items-center justify-center mx-auto mb-4">
        <Compass className="w-6 h-6" />
      </div>
      <h1 className="text-lg font-bold text-[#17233D] dark:text-white">Page not found</h1>
      <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1.5 mb-5">
        The page you requested does not exist in Resolve AI.
      </p>
      <Link to="/dashboard" className="inline-flex px-4 py-2 rounded-lg bg-[#4D54D6] text-white text-sm font-medium">
        Back to dashboard
      </Link>
    </div>
  );
}

function ProtectedRoute({ children, allowedRoles = ['employee', 'engineer', 'admin'] }) {
  const { authReady, workspaceLoading, user } = useAuth();
  if (!authReady || workspaceLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#64748B]">
        Loading Resolve AI workspace...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) {
    return (
      <AppLayout>
        <AccessDeniedPage />
      </AppLayout>
    );
  }
  return <AppLayout>{children}</AppLayout>;
}

function AppRoutes() {
  const { user, enterDemoMode } = useAuth();
  const initialSearch = useRef(typeof window !== 'undefined' ? window.location.search : '');
  const autostartDone = useRef(false);

  useEffect(() => {
    if (autostartDone.current || user) return;
    const params = new URLSearchParams(initialSearch.current);
    if (params.get('autostart') === '1') {
      autostartDone.current = true;
      enterDemoMode(params.get('role') || 'admin');
    }
  }, [user, enterDemoMode]);

  const homeRoute = getHomeRouteForRole(user?.role);

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={homeRoute} replace /> : <LoginPage />} />
      <Route path="/" element={<Navigate to={user ? homeRoute : '/login'} replace />} />

      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/tickets" element={<ProtectedRoute><TicketsPage mode="all" /></ProtectedRoute>} />
      <Route path="/tickets/new" element={<ProtectedRoute><CreateTicketPage /></ProtectedRoute>} />
      <Route path="/tickets/:ticketId" element={<ProtectedRoute><TicketWorkspacePage /></ProtectedRoute>} />
      <Route path="/assignments" element={<ProtectedRoute allowedRoles={['engineer', 'admin']}><TicketsPage mode="assignments" /></ProtectedRoute>} />
      <Route path="/assistant" element={<ProtectedRoute><AssistantPage /></ProtectedRoute>} />
      <Route path="/knowledge-base" element={<ProtectedRoute><KnowledgeBasePage /></ProtectedRoute>} />
      <Route path="/teams" element={<ProtectedRoute allowedRoles={['admin']}><TeamsPage /></ProtectedRoute>} />
      <Route path="/users" element={<ProtectedRoute allowedRoles={['admin']}><UsersPage /></ProtectedRoute>} />
      <Route path="/sla" element={<ProtectedRoute allowedRoles={['engineer', 'admin']}><SlaMonitoringPage /></ProtectedRoute>} />
      <Route path="/analytics" element={<ProtectedRoute allowedRoles={['engineer', 'admin']}><AnalyticsPage /></ProtectedRoute>} />
      <Route path="/audit-logs" element={<ProtectedRoute allowedRoles={['admin']}><AuditLogsPage /></ProtectedRoute>} />
      <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

      <Route path="*" element={<ProtectedRoute><NotFoundPage /></ProtectedRoute>} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <AppDataProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </AppDataProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
