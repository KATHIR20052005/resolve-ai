import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, Sun, Moon, LogOut, User, Settings, ChevronRight, X } from 'lucide-react';
import { NotificationDropdown } from './NotificationDropdown.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { ROLE_LABELS } from '../constants/helpdesk.js';

function getBreadcrumb(pathname) {
  if (pathname.startsWith('/tickets/new')) return ['Workspace', 'New ticket'];
  if (pathname.startsWith('/tickets/')) return ['All tickets', pathname.split('/')[2]];
  if (pathname.startsWith('/tickets')) return ['Workspace', 'All tickets'];
  if (pathname.startsWith('/assignments')) return ['Workspace', 'My assignments'];
  if (pathname.startsWith('/assistant')) return ['Workspace', 'Resolve Assistant'];
  if (pathname.startsWith('/knowledge-base')) return ['Workspace', 'Knowledge base'];
  if (pathname.startsWith('/teams')) return ['Management', 'Support teams'];
  if (pathname.startsWith('/users')) return ['Management', 'User management'];
  if (pathname.startsWith('/sla')) return ['Management', 'SLA monitoring'];
  if (pathname.startsWith('/analytics')) return ['Management', 'Analytics'];
  if (pathname.startsWith('/audit-logs')) return ['Management', 'Audit logs'];
  if (pathname.startsWith('/notifications')) return ['Workspace', 'Notifications'];
  if (pathname.startsWith('/profile')) return ['Account', 'Profile'];
  if (pathname.startsWith('/settings')) return ['Management', 'Settings'];
  return ['Workspace', 'Overview'];
}

export function Topbar({ onOpenMobile }) {
  const { user, logout } = useAuth();
  const { tickets, knowledgeBase } = useAppData();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef(null);
  const profileRef = useRef(null);

  const crumbs = getBreadcrumb(location.pathname);

  useEffect(() => {
    const onOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { matchedTickets: [], matchedArticles: [] };
    return {
      matchedTickets: tickets
        .filter(
          (t) =>
            t.ticketId?.toLowerCase().includes(q) ||
            t.subject?.toLowerCase().includes(q) ||
            t.category?.toLowerCase().includes(q)
        )
        .slice(0, 5),
      matchedArticles: knowledgeBase
        .filter(
          (a) =>
            a.title?.toLowerCase().includes(q) ||
            a.category?.toLowerCase().includes(q) ||
            (a.keywords || []).some((k) => k.toLowerCase().includes(q))
        )
        .slice(0, 4),
    };
  }, [query, tickets, knowledgeBase]);

  const initials = (user?.displayName || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 h-[70px] bg-white dark:bg-[#131E36] border-b border-[#E1E7EF] dark:border-[#293953] px-4 lg:px-7 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Mobile toggle + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-lg text-[#64748B] hover:bg-[#F4F7FB] dark:text-[#AAB7CE] dark:hover:bg-[#1E2C47]"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-sm min-w-0 whitespace-nowrap">
          <span className="text-[#64748B] dark:text-[#AAB7CE]">{crumbs[0]}</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
          <span className="font-semibold text-[#17233D] dark:text-white truncate">{crumbs[1]}</span>
        </nav>
        <span className="sm:hidden text-sm font-semibold text-[#17233D] dark:text-white truncate">
          {crumbs[1]}
        </span>
      </div>

      {/* Right: Search + Actions */}
      <div className="flex items-center gap-1.5 sm:gap-3 justify-end min-w-0">
        {/* Mobile Search Toggle */}
        <button
          type="button"
          onClick={() => {
            setMobileSearchOpen((o) => !o);
            setSearchOpen(true);
          }}
          aria-label="Toggle search"
          className="sm:hidden w-9 h-9 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#17233D] hover:bg-[#F4F7FB] dark:text-[#AAB7CE] dark:hover:text-white dark:hover:bg-[#1E2C47] shrink-0"
        >
          {mobileSearchOpen ? <X className="w-[18px] h-[18px]" /> : <Search className="w-[18px] h-[18px]" />}
        </button>

        {/* Global Search */}
        <div
          className={`${
            mobileSearchOpen
              ? 'fixed top-[70px] left-0 right-0 px-4 py-2.5 bg-white dark:bg-[#131E36] border-b border-[#E1E7EF] dark:border-[#293953] z-40 block'
              : 'hidden sm:block relative sm:w-72 md:w-80'
          }`}
          ref={searchRef}
        >
          <div className="relative">
            <Search className="w-4 h-4 text-[#64748B] dark:text-[#AAB7CE] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search tickets, articles..."
              aria-label="Search tickets and knowledge base articles"
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#F4F7FB] dark:bg-[#0B1220] border border-[#E1E7EF] dark:border-[#293953] text-sm text-[#17233D] dark:text-white placeholder:text-[#64748B] dark:placeholder:text-[#7E90AE] focus:bg-white dark:focus:bg-[#131E36] transition-colors"
            />
          </div>

          {searchOpen && query.trim().length > 0 && (
            <div className={`${mobileSearchOpen ? 'relative mt-2 w-full' : 'absolute right-0 mt-2 w-80 sm:w-96'} bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl shadow-lg z-40 overflow-hidden`}>
              {searchResults.matchedTickets.length === 0 && searchResults.matchedArticles.length === 0 ? (
                <div className="p-4 text-sm text-[#64748B] dark:text-[#AAB7CE] text-center">
                  No matches for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto divide-y divide-[#E1E7EF] dark:divide-[#293953]">
                  {searchResults.matchedTickets.length > 0 && (
                    <div className="p-2">
                      <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#AAB7CE]">
                        Tickets
                      </div>
                      {searchResults.matchedTickets.map((t) => (
                        <button
                          key={t.ticketId}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setQuery('');
                            navigate(`/tickets/${t.ticketId}`);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono text-[#4D54D6] dark:text-[#93A3FF]">{t.ticketId}</span>
                            <span className="text-[11px] text-[#64748B] dark:text-[#AAB7CE]">{t.status}</span>
                          </div>
                          <div className="text-sm text-[#17233D] dark:text-white truncate">{t.subject}</div>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchResults.matchedArticles.length > 0 && (
                    <div className="p-2">
                      <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#AAB7CE]">
                        Knowledge base
                      </div>
                      {searchResults.matchedArticles.map((a) => (
                        <button
                          key={a.articleId}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setQuery('');
                            navigate(`/knowledge-base?article=${encodeURIComponent(a.articleId)}`);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
                        >
                          <div className="text-sm text-[#17233D] dark:text-white truncate">{a.title}</div>
                          <div className="text-[11px] text-[#64748B] dark:text-[#AAB7CE]">{a.category}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="w-10 h-10 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#17233D] hover:bg-[#F4F7FB] dark:text-[#AAB7CE] dark:hover:text-white dark:hover:bg-[#1E2C47] transition-colors shrink-0"
        >
          {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>

        <NotificationDropdown />

        {/* Profile Dropdown */}
        <div className="relative shrink-0" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((o) => !o)}
            aria-label="Account menu"
            aria-expanded={profileOpen}
            className="flex items-center gap-2 p-1 rounded-lg hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47] transition-colors"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[#E1E7EF] dark:border-[#293953]"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#4D54D6] text-white text-xs font-semibold flex items-center justify-center">
                {initials}
              </div>
            )}
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl shadow-lg z-40 overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E1E7EF] dark:border-[#293953]">
                <div className="text-sm font-semibold text-[#17233D] dark:text-white truncate">{user?.displayName}</div>
                <div className="text-xs text-[#64748B] dark:text-[#AAB7CE] truncate">{ROLE_LABELS[user?.role] || 'Employee'}</div>
              </div>
              <div className="p-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => { setProfileOpen(false); navigate('/profile'); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-[#17233D] dark:text-white hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
                >
                  <User className="w-4 h-4 text-[#64748B] dark:text-[#AAB7CE]" />
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() => { setProfileOpen(false); navigate('/settings'); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-[#17233D] dark:text-white hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
                >
                  <Settings className="w-4 h-4 text-[#64748B] dark:text-[#AAB7CE]" />
                  Settings
                </button>
                <button
                  type="button"
                  onClick={async () => { setProfileOpen(false); await logout(); navigate('/login'); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-[#B42318] dark:text-[#FCA5A5] hover:bg-[#FEE9E7] dark:hover:bg-[#3D1816]"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
