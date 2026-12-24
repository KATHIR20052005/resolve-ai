import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, AlertCircle } from 'lucide-react';
import { Sidebar } from './Sidebar.jsx';
import { Topbar } from './Topbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function AppLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isDemoMode, user, logout, authError, retryWorkspaceInit } = useAuth();

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] dark:bg-[#0B1220] text-[#17233D] dark:text-[#E2E8F0]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onOpenMobile={() => setMobileOpen(true)} />

        {isDemoMode && (
          <div className="bg-[#EEEDFF] dark:bg-[#1E224F] border-b border-[#D7D5FF] dark:border-[#373B7D] px-4 lg:px-7 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#312E81] dark:text-[#E0E7FF]">
            <div className="flex items-center gap-2">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>
                Interactive demo preview ({user?.displayName}). Changes stay in memory until you sign in with Firebase.
              </span>
            </div>
            <Link
              to="/login"
              onClick={() => logout()}
              className="font-semibold underline underline-offset-2 whitespace-nowrap shrink-0"
            >
              Sign in for live Firebase
            </Link>
          </div>
        )}

        {!isDemoMode && authError && (
          <div className="bg-[#FEE9E7] dark:bg-[#3D1816] border-b border-[#F8C8C4] dark:border-[#7F1D1D] px-4 lg:px-7 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#B42318] dark:text-[#FCA5A5]">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
            <button
              type="button"
              onClick={retryWorkspaceInit}
              className="px-2.5 py-1 rounded border border-[#F8C8C4] dark:border-[#7F1D1D] font-semibold hover:bg-white/60 dark:hover:bg-black/20 shrink-0"
            >
              Retry setup
            </button>
          </div>
        )}

        <main className="flex-1 p-5 lg:p-7 max-w-[1440px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
