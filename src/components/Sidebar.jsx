import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Ticket,
  ClipboardCheck,
  MessageSquareText,
  BookOpen,
  Users,
  Clock,
  BarChart3,
  Settings,
  LogOut,
  UserCog,
  FileSearch,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { ResolveLogo } from './ResolveLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_LABELS } from '../constants/helpdesk.js';

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { user, logout, isDemoMode, switchDemoRole } = useAuth();
  const navigate = useNavigate();
  const role = user?.role || 'employee';

  const workspaceNav = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, roles: ['employee', 'engineer', 'admin'] },
    { to: '/tickets', label: role === 'employee' ? 'My tickets' : 'All tickets', icon: Ticket, roles: ['employee', 'engineer', 'admin'] },
    { to: '/assignments', label: 'My assignments', icon: ClipboardCheck, roles: ['engineer', 'admin'] },
    { to: '/assistant', label: 'Resolve Assistant', icon: MessageSquareText, roles: ['employee', 'engineer', 'admin'] },
    { to: '/knowledge-base', label: 'Knowledge base', icon: BookOpen, roles: ['employee', 'engineer', 'admin'] },
  ].filter((item) => item.roles.includes(role));

  const managementNav = [
    { to: '/teams', label: 'Support teams', icon: Users, roles: ['admin'] },
    { to: '/users', label: 'User management', icon: UserCog, roles: ['admin'] },
    { to: '/sla', label: 'SLA monitoring', icon: Clock, roles: ['engineer', 'admin'] },
    { to: '/analytics', label: 'Analytics', icon: BarChart3, roles: ['engineer', 'admin'] },
    { to: '/audit-logs', label: 'Audit logs', icon: FileSearch, roles: ['admin'] },
    { to: '/settings', label: 'Settings', icon: Settings, roles: ['employee', 'engineer', 'admin'] },
  ].filter((item) => item.roles.includes(role));

  const initials = (user?.displayName || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderLinks = (items) => (
    <div className="space-y-1">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onCloseMobile}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5'
              } ${
                isActive
                  ? 'bg-[#293953] text-white'
                  : 'text-[#AAB7CE] hover:bg-[#1E2C47] hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-[#818CF8]' : 'text-[#AAB7CE]'}`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </>
            )}
          </NavLink>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#131E36] text-white select-none">
      {/* Brand Header */}
      <div className={`h-[70px] flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-4'} border-b border-white/10 shrink-0`}>
        <button
          type="button"
          onClick={() => {
            navigate('/dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left min-w-0"
        >
          <ResolveLogo size={32} />
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-[15px] font-bold leading-tight text-white truncate">
                ResolveIQ
              </div>
              <div className="text-[10px] font-medium tracking-[0.06em] text-[#AAB7CE] mt-0.5 truncate">
                Intelligent IT Service Management
              </div>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation drawer"
          className="lg:hidden p-1.5 rounded-lg text-[#AAB7CE] hover:text-white hover:bg-[#293953]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Sections */}
      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <div>
          {!collapsed && (
            <div className="px-3 mb-2 text-[10.5px] font-semibold tracking-[0.08em] text-[#AAB7CE]/70 uppercase">
              Workspace
            </div>
          )}
          {renderLinks(workspaceNav)}
        </div>

        <div>
          {!collapsed && (
            <div className="px-3 mb-2 text-[10.5px] font-semibold tracking-[0.08em] text-[#AAB7CE]/70 uppercase">
              Management
            </div>
          )}
          {renderLinks(managementNav)}
        </div>
      </nav>

      {/* Role Switcher (strictly inside Demo Preview mode only) */}
      {isDemoMode && !collapsed && (
        <div className="px-3 pb-3">
          <div className="rounded-lg bg-[#1D2B49] border border-white/10 p-2.5">
            <label htmlFor="demo-role-select" className="block text-[10.5px] font-medium text-[#AAB7CE] mb-1.5">
              Demo preview role
            </label>
            <select
              id="demo-role-select"
              value={role}
              onChange={(e) => switchDemoRole(e.target.value)}
              className="w-full rounded-md bg-[#131E36] border border-white/15 text-white text-xs px-2 py-1.5"
            >
              <option value="admin">Administrator</option>
              <option value="engineer">IT Support Engineer</option>
              <option value="employee">Employee</option>
            </select>
          </div>
        </div>
      )}

      {/* Collapse Toggle (Desktop) */}
      <div className="hidden lg:flex justify-end px-3 pb-2">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs text-[#AAB7CE] hover:text-white hover:bg-[#1E2C47] transition-colors"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <><ChevronLeft className="w-4 h-4" /><span>Collapse</span></>}
        </button>
      </div>

      {/* Bottom User Card */}
      <div className="border-t border-white/10 p-3 shrink-0">
        <div className={`flex items-center ${collapsed ? 'justify-center flex-col gap-2' : 'gap-2.5'}`}>
          <button
            type="button"
            onClick={() => {
              navigate('/profile');
              onCloseMobile();
            }}
            className={`flex items-center gap-2.5 min-w-0 text-left hover:bg-[#1E2C47] rounded-lg p-1 transition-colors ${collapsed ? '' : 'flex-1'}`}
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/15"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#4D54D6] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-medium text-white truncate">
                  {user?.displayName || 'User'}
                </div>
                <div className="text-[11px] text-[#AAB7CE] truncate">
                  {ROLE_LABELS[role] || 'Employee'}
                </div>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
            aria-label="Sign out"
            title="Sign out"
            className="p-2 rounded-lg text-[#AAB7CE] hover:text-white hover:bg-[#293953] transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden lg:block sticky top-0 h-screen shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[232px]'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[252px] max-w-[85vw] h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
