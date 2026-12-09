import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  ClipboardList,
  Compass,
  Flag,
  FolderKanban,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldAlert,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useWorkspaceSettings } from '../context/WorkspaceSettingsContext';
import { NotificationItem, ReviewQueueAttempt, UserRole } from '../types';
import { REVIEW_QUEUE_UPDATED_EVENT } from './IntegrityReviewQueue';
import { getSoftAvatarClass, getUserInitials } from '../utils/avatar';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const MENU_BY_ROLE: Record<UserRole, NavItem[]> = {
  STUDENT: [
    { to: '/student', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/student/explore', label: 'Explore Quizzes', icon: Compass },
    { to: '/student/history', label: 'My Attempts', icon: History },
  ],
  INSTRUCTOR: [
    { to: '/instructor', label: 'Analytics', icon: BarChart3, end: true },
    { to: '/instructor/questions', label: 'Question Bank', icon: BookOpen },
    { to: '/instructor/quizzes', label: 'Quiz Builder', icon: ClipboardList },
    { to: '/instructor/flagged-reviews', label: 'Flagged Reviews', icon: Flag },
  ],
  ADMIN: [
    { to: '/admin', label: 'Overview', icon: Activity, end: true },
    { to: '/admin/users', label: 'Users & Roles', icon: Users },
    { to: '/admin/categories', label: 'Categories', icon: FolderKanban },
    { to: '/admin/escalations', label: 'Integrity Escalations', icon: AlertTriangle },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldAlert },
  ],
};

function getSettingsPath(role: UserRole): string {
  if (role === 'ADMIN') return '/admin/settings';
  if (role === 'INSTRUCTOR') return '/instructor/settings';
  return '/student/settings';
}

function getHomePath(role: UserRole): string {
  if (role === 'ADMIN') return '/admin';
  if (role === 'INSTRUCTOR') return '/instructor';
  return '/student';
}

function getActiveSectionMeta(
  pathname: string,
  role: UserRole,
): { title: string; scope: string } {
  const scope =
    role === 'ADMIN'
      ? 'Admin Portal'
      : role === 'INSTRUCTOR'
        ? 'Instructor Portal'
        : 'Student Portal';

  if (pathname.includes('/settings')) {
    return { title: 'Settings', scope };
  }
  if (role === 'STUDENT') {
    if (pathname.includes('/explore')) return { title: 'Explore Quizzes', scope };
    if (pathname.includes('/history')) return { title: 'My Attempts', scope };
    if (pathname.includes('/quiz/')) return { title: 'Live Assessment', scope };
    if (pathname.includes('/results/')) return { title: 'Scorecard', scope };
    return { title: 'Dashboard', scope };
  }
  if (role === 'INSTRUCTOR') {
    if (pathname.includes('/questions')) return { title: 'Question Bank', scope };
    if (pathname.includes('/flagged-reviews')) {
      return { title: 'Flagged Reviews', scope };
    }
    if (pathname.includes('/submissions')) {
      return { title: 'Quiz Submissions', scope };
    }
    if (pathname.includes('/quizzes')) return { title: 'Quiz Builder', scope };
    return { title: 'Analytics & Integrity', scope };
  }
  if (pathname.includes('/users')) return { title: 'Users & Roles', scope };
  if (pathname.includes('/categories')) return { title: 'Categories', scope };
  if (pathname.includes('/escalations')) {
    return { title: 'Integrity Escalations', scope };
  }
  if (pathname.includes('/audit-logs')) return { title: 'Audit Logs', scope };
  return { title: 'Platform Overview', scope };
}

function formatRelativeTime(dateInput: string | Date): string {
  const diffMs = Date.now() - new Date(dateInput).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateInput).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function getNotificationBadgeMeta(n: NotificationItem): {
  initials: string;
  circleClass: string;
} {
  if (n.type === 'PROCTORING_FLAG' || n.severity === 'danger') {
    return {
      initials: getUserInitials(n.title.replace(/^Proctoring Alert:\s*/i, '')) || 'PR',
      circleClass: 'bg-[#FAD1D4] text-[#881337]',
    };
  }
  if (n.type === 'RESULT_GRADED' || n.severity === 'success') {
    return {
      initials: 'GR',
      circleClass: 'bg-[#C8EBD2] text-[#14532D]',
    };
  }
  if (n.severity === 'warning') {
    return {
      initials: 'EX',
      circleClass: 'bg-[#F5CEB8] text-[#4B2410]',
    };
  }
  return {
    initials: 'QZ',
    circleClass: 'bg-[#E5D5F8] text-[#4C1D95]',
  };
}

export const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const { settings, setTheme } = useWorkspaceSettings();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => settings.sidebarDefault === 'collapsed',
  );
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [reviewQueueCount, setReviewQueueCount] = useState(0);

  const notifRef = useRef<HTMLDivElement>(null);

  const fetchReviewQueueCount = useCallback(async () => {
    if (!user || (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN')) {
      setReviewQueueCount(0);
      return;
    }
    try {
      const endpoint =
        user.role === 'INSTRUCTOR'
          ? '/attempts/instructor/flagged'
          : '/attempts/admin/escalated';
      const { data } = await api.get<ReviewQueueAttempt[]>(endpoint);
      setReviewQueueCount(Array.isArray(data) ? data.length : 0);
    } catch {
      // Keep previous badge count on transient errors
    }
  }, [user]);

  useEffect(() => {
    void fetchReviewQueueCount();
  }, [fetchReviewQueueCount, location.pathname]);

  useEffect(() => {
    const onQueueUpdated = () => {
      void fetchReviewQueueCount();
    };
    window.addEventListener(REVIEW_QUEUE_UPDATED_EVENT, onQueueUpdated);
    const intervalId = window.setInterval(onQueueUpdated, 30000);
    return () => {
      window.removeEventListener(REVIEW_QUEUE_UPDATED_EVENT, onQueueUpdated);
      window.clearInterval(intervalId);
    };
  }, [fetchReviewQueueCount]);

  useEffect(() => {
    setSidebarCollapsed(settings.sidebarDefault === 'collapsed');
  }, [settings.sidebarDefault]);

  const fetchNotifications = async () => {
    try {
      const { data } = await api.get<NotificationItem[]>('/notifications');
      setNotifications(data);
    } catch {
      // Keep UI calm on transient fetch errors
    }
  };

  useEffect(() => {
    let active = true;
    api
      .get<NotificationItem[]>('/notifications')
      .then((res) => {
        if (active) {
          setNotifications(res.data);
          setDismissedIds([]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.user_id]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const sectionMeta = useMemo(
    () =>
      user
        ? getActiveSectionMeta(location.pathname, user.role)
        : { title: 'Workspace', scope: 'Portal' },
    [location.pathname, user],
  );

  if (!user) return null;

  const menuItems = MENU_BY_ROLE[user.role] ?? [];
  const settingsPath = getSettingsPath(user.role);
  const homePath = getHomePath(user.role);
  const softAvatarClass = getSoftAvatarClass(user.avatar_color);
  const initials = getUserInitials(user.full_name);

  const prefs = user.preferences ?? {};
  const visibleNotifications = notifications.filter((n) => {
    if (dismissedIds.includes(n.id)) return false;
    if (n.type === 'QUIZ_PUBLISHED' && prefs.notifyNewQuizzes === false) {
      return false;
    }
    if (n.type === 'RESULT_GRADED' && prefs.notifyGradedResults === false) {
      return false;
    }
    if (n.type === 'PROCTORING_FLAG' && prefs.notifyProctoringAlerts === false) {
      return false;
    }
    return true;
  });

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const toggleThemeQuick = () => {
    const next = settings.theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    showToast(
      'success',
      next === 'dark' ? 'Dark Mode Active' : 'Light Mode Active',
      'Workspace theme updated.',
    );
  };

  const promoCard =
    user.role === 'STUDENT'
      ? {
          title: 'Stay sharp today',
          subtitle: 'Check adaptive quizzes & trends',
          ctaLabel: 'Explore quizzes',
          ctaPath: '/student/explore',
          progress: 68,
        }
      : user.role === 'INSTRUCTOR'
        ? {
            title: `${user.assignedCategories?.length ?? 0}/2 courses active`,
            subtitle: 'Manage bank & proctored runs',
            ctaLabel: 'Open builder',
            ctaPath: '/instructor/quizzes',
            progress: ((user.assignedCategories?.length ?? 0) / 2) * 100 || 35,
          }
        : {
            title: 'Governance live',
            subtitle: 'Users, courses & integrity',
            ctaLabel: 'Manage users',
            ctaPath: '/admin/users',
            progress: 82,
          };

  return (
    <div className="h-screen overflow-hidden q-shell-bg quizora-shell-bg flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Calm Bubbly Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 h-screen shrink-0 q-sidebar-bg border-r border-black/[0.06] text-neutral-900 flex flex-col transition-all duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${sidebarCollapsed ? 'w-64 lg:w-[82px]' : 'w-64'}`}
      >
        {/* Brand Header */}
        <div
          className={`h-16 shrink-0 flex items-center ${
            sidebarCollapsed
              ? 'px-4 lg:px-0 lg:justify-center justify-between'
              : 'px-5 justify-between'
          }`}
        >
          <Link to={homePath} className="flex items-center gap-2.5 min-w-0">
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center shadow-xs shrink-0 text-white"
              style={{
                background:
                  'linear-gradient(135deg, var(--q-accent), var(--q-accent-end))',
              }}
            >
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className={sidebarCollapsed ? 'lg:hidden' : ''}>
              <span className="text-lg font-extrabold tracking-tight text-neutral-950 block leading-none">
                Quizora
              </span>
              <span className="text-[10px] uppercase tracking-widest text-neutral-400 font-semibold mt-1 block">
                {user.role.toLowerCase()}
              </span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden h-8 w-8 rounded-full flex items-center justify-center text-neutral-500 hover:bg-black/[0.05]"
            aria-label="Close sidebar"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 min-h-0 px-3.5 pt-2 overflow-y-auto space-y-5">
          <div>
            <p
              className={`px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-neutral-400 ${
                sidebarCollapsed ? 'lg:hidden' : ''
              }`}
            >
              Menu
            </p>
            <div className="space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const badgeCount =
                  item.to === '/instructor/flagged-reviews' ||
                  item.to === '/admin/escalations'
                    ? reviewQueueCount
                    : 0;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    title={item.label}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `relative flex items-center gap-3 px-4 py-2.5 rounded-full text-sm font-medium transition-all ${
                        sidebarCollapsed ? 'lg:justify-center lg:px-2.5' : ''
                      } ${
                        isActive
                          ? 'q-accent-pill text-white font-semibold'
                          : 'text-neutral-600 hover:bg-black/[0.04] hover:text-neutral-950'
                      }`
                    }
                  >
                    <Icon className="h-4.5 w-4.5 shrink-0" />
                    <span className={sidebarCollapsed ? 'lg:hidden' : ''}>
                      {item.label}
                    </span>
                    {badgeCount > 0 && (
                      <span
                        className={`inline-flex items-center justify-center rounded-full text-[11px] font-bold tabular-nums shrink-0 bg-rose-500 text-white ${
                          sidebarCollapsed
                            ? 'lg:absolute lg:top-0.5 lg:right-0.5 lg:min-w-[18px] lg:h-[18px] lg:px-1 ml-auto px-2 py-0.5'
                            : 'ml-auto min-w-[20px] px-2 py-0.5'
                        }`}
                      >
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>

          <div>
            <p
              className={`px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-neutral-400 ${
                sidebarCollapsed ? 'lg:hidden' : ''
              }`}
            >
              General
            </p>
            <div className="space-y-1">
              <NavLink
                to={settingsPath}
                title="Settings"
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 rounded-full text-sm font-medium transition-all ${
                    sidebarCollapsed ? 'lg:justify-center lg:px-2.5' : ''
                  } ${
                    isActive
                      ? 'q-accent-pill text-white font-semibold'
                      : 'text-neutral-600 hover:bg-black/[0.04] hover:text-neutral-950'
                  }`
                }
              >
                <Settings className="h-4.5 w-4.5 shrink-0" />
                <span className={sidebarCollapsed ? 'lg:hidden' : ''}>
                  Settings
                </span>
              </NavLink>
            </div>
          </div>
        </nav>

        {/* Bottom Workspace Highlight Card & Sign Out */}
        <div className="p-3.5 space-y-2.5 shrink-0">
          {!sidebarCollapsed && (
            <div className="q-hero-banner rounded-[22px] p-4 space-y-3">
              <div className="h-7 w-7 rounded-full bg-white text-neutral-900 flex items-center justify-center shadow-xs">
                <Flag className="h-3.5 w-3.5" style={{ color: 'var(--q-accent)' }} />
              </div>
              <div>
                <p className="text-sm font-bold leading-snug text-white">
                  {promoCard.title}
                </p>
                <p className="text-[11px] text-white/75 mt-0.5">
                  {promoCard.subtitle}
                </p>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white/85 transition-all"
                  style={{ width: `${Math.min(100, Math.max(15, promoCard.progress))}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  navigate(promoCard.ctaPath);
                }}
                className="w-full py-2 px-3 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors"
              >
                {promoCard.ctaLabel}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-neutral-100 text-neutral-700 border border-black/[0.06] text-xs font-semibold shadow-2xs transition-colors"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span className={sidebarCollapsed ? 'lg:hidden' : ''}>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Calm, Minimal Header Bar */}
        <header className="h-16 shrink-0 q-header-bg border-b border-black/[0.06] px-4 sm:px-6 flex items-center justify-between gap-4 z-20 transition-colors">
          {/* Left: Collapse + Clean Section Context */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden h-10 w-10 rounded-full bg-white border border-black/[0.06] shadow-xs flex items-center justify-center text-neutral-700 hover:bg-neutral-50 transition-colors"
              aria-label="Open menu"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              className="hidden lg:inline-flex h-10 w-10 rounded-full bg-white border border-black/[0.06] shadow-xs items-center justify-center text-neutral-700 hover:bg-neutral-50 transition-colors focus:outline-none"
              aria-label={
                sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
              }
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            <Link
              to={homePath}
              className="lg:hidden text-base font-extrabold tracking-tight text-neutral-950 shrink-0"
            >
              Quizora
            </Link>

            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <span className="text-sm font-bold tracking-tight text-neutral-900 truncate">
                {sectionMeta.title}
              </span>
              <span className="text-neutral-400 text-xs">·</span>
              <span className="text-xs font-medium text-neutral-500 truncate">
                {sectionMeta.scope}
              </span>
            </div>
          </div>

          {/* Right: Circular Theme Toggle + Notification Bell + Direct Settings Profile Circle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleThemeQuick}
              aria-label={
                settings.theme === 'dark'
                  ? 'Switch to Light Mode'
                  : 'Switch to Dark Mode'
              }
              title={
                settings.theme === 'dark'
                  ? 'Switch to Light Mode'
                  : 'Switch to Dark Mode'
              }
              className="h-10 w-10 rounded-full bg-white border border-black/[0.06] shadow-xs inline-flex items-center justify-center text-neutral-700 hover:bg-neutral-50 transition-transform hover:scale-105 focus:outline-none"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4.5 w-4.5 text-amber-500" />
              ) : (
                <Moon className="h-4.5 w-4.5" />
              )}
            </button>

            {/* Notifications Bell & Calm Bubbly Panel */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => {
                    const next = !prev;
                    if (next) void fetchNotifications();
                    return next;
                  });
                }}
                className="relative h-10 w-10 rounded-full bg-white border border-black/[0.06] shadow-xs inline-flex items-center justify-center text-neutral-700 hover:bg-neutral-50 transition-transform hover:scale-105 focus:outline-none"
                aria-label="Notifications"
                aria-expanded={notifOpen}
              >
                <Bell className="h-4.5 w-4.5" />
                {visibleNotifications.length > 0 && (
                  <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-3 w-[340px] sm:w-[390px] rounded-[24px] bg-white border border-black/[0.06] shadow-[0_18px_48px_rgba(15,23,42,0.12)] p-5 z-50 text-neutral-900">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-neutral-950">
                      Notifications
                    </span>
                    {visibleNotifications.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDismissedIds(notifications.map((n) => n.id))
                        }
                        className="text-xs font-semibold hover:opacity-80 transition-opacity"
                        style={{ color: 'var(--q-accent-text)' }}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="mt-4 max-h-[340px] overflow-y-auto space-y-2.5 pr-0.5">
                    {visibleNotifications.length === 0 ? (
                      <div className="q-surface-soft py-8 px-4 text-center text-xs text-neutral-500">
                        You are all caught up. No new notifications.
                      </div>
                    ) : (
                      visibleNotifications.map((n) => {
                        const badge = getNotificationBadgeMeta(n);
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              setDismissedIds((prev) =>
                                prev.includes(n.id) ? prev : [...prev, n.id],
                              );
                              navigate(n.link);
                            }}
                            className="q-notif-bubble w-full text-left p-3.5 flex items-start gap-3.5"
                          >
                            <div
                              className={`h-10 w-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${badge.circleClass}`}
                            >
                              {badge.initials}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs leading-relaxed text-neutral-700">
                                <span className="font-bold text-neutral-950">
                                  {n.title}
                                </span>{' '}
                                <span className="text-neutral-600">
                                  {n.message}
                                </span>
                              </p>
                              <span className="block text-[11px] font-medium text-neutral-500 mt-1">
                                {formatRelativeTime(n.created_at)}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Clean Circular Profile Button -> Direct Navigation to Settings (No Dropdown) */}
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                navigate(settingsPath);
              }}
              title={`${user.full_name} — Open Settings`}
              aria-label="Open Profile & Settings"
              className={`h-10 w-10 rounded-full flex items-center justify-center font-semibold text-xs shadow-xs transition-transform hover:scale-105 focus:outline-none ${softAvatarClass}`}
            >
              {initials}
            </button>
          </div>
        </header>

        <div className="flex-1 min-w-0 overflow-y-auto">
          <main className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full min-w-0 mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};
