import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  History,
  LayoutDashboard,
  LifeBuoy,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';

export type AppView =
  | 'dashboard'
  | 'chat'
  | 'search'
  | 'history'
  | 'manage'
  | 'analytics'
  | 'support'
  | 'settings';

interface SidebarDashboardProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  isOnline: boolean;
  isAdminAuthenticated: boolean;
  adminUsername: string | null;
  totalFaqs: number;
  historyCount: number;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function SidebarDashboard({
  activeView,
  onChangeView,
  isOnline,
  isAdminAuthenticated,
  adminUsername,
  totalFaqs,
  historyCount,
  isMobileOpen,
  onCloseMobile,
}: SidebarDashboardProps) {
  const navItems: Array<{
    id: AppView;
    label: string;
    Icon: typeof LayoutDashboard;
    meta?: string;
  }> = [
    { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
    { id: 'chat', label: 'Chatbot', Icon: MessageSquare },
    { id: 'search', label: 'FAQ Search', Icon: Search },
    {
      id: 'history',
      label: 'Chat History',
      Icon: History,
      meta: historyCount > 0 ? String(historyCount) : undefined,
    },
    { id: 'manage', label: 'Manage FAQs', Icon: BookOpen, meta: String(totalFaqs) },
    { id: 'analytics', label: 'Analytics', Icon: BarChart3 },
    { id: 'support', label: 'Contact Support', Icon: LifeBuoy },
    { id: 'settings', label: 'Settings', Icon: Settings },
  ];

  const sidebarContent = (
    <aside className="glass-panel flex h-full w-[256px] flex-col border-r border-indigo-500/15 dark:border-indigo-400/15 text-slate-700 dark:text-slate-200 transition-colors">
      {/* AI FAQ Assistant Brand Logo */}
      <div className="px-5 pt-6 pb-5 border-b border-indigo-500/12 dark:border-indigo-400/12">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onChangeView('chat');
              onCloseMobile();
            }}
            className="flex items-center gap-3 min-w-0 text-left group focus-visible:outline-2 focus-visible:outline-blue-400 rounded-xl"
          >
            <div
              className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-500 text-white shadow-[0_0_22px_-3px_rgba(99,102,241,0.65)]"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8M8 14h5" />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8Z"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <span className="block font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-white truncate">
                AI FAQ Assistant
              </span>
              <span className="block text-[11px] text-indigo-600/80 dark:text-indigo-300/80 truncate">
                TF-IDF · Cosine NLP
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-indigo-500/10 dark:hover:bg-indigo-500/15 hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-blue-400"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean Unboxed Live Engine Status */}
        <div className="mt-4 flex items-center gap-1.5 text-xs">
          {isOnline ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
              <span className="text-emerald-700 dark:text-emerald-300 font-medium">Online</span>
              <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-500 dark:text-slate-400">EN / TE / HI</span>
            </>
          ) : (
            <>
              <AlertCircle className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
              <span className="text-amber-700 dark:text-amber-300 font-medium">Reconnecting</span>
            </>
          )}
        </div>
      </div>

      {/* Primary Sidebar Navigation */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3.5 py-5 space-y-1.5">
        {navItems.map(({ id, label, Icon, meta }) => {
          const isActive = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onChangeView(id);
                onCloseMobile();
              }}
              className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-400 ${
                isActive
                  ? 'bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 text-white shadow-[0_0_24px_-6px_rgba(99,102,241,0.7)] border border-indigo-400/25'
                  : 'text-slate-600 dark:text-slate-300 border border-transparent hover:bg-indigo-500/8 dark:hover:bg-indigo-500/10 hover:border-indigo-500/20 dark:hover:border-indigo-400/20 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-indigo-500/80 dark:text-indigo-300/75 group-hover:text-indigo-600 dark:group-hover:text-blue-300'
                  }`}
                />
                {label}
              </span>
              {meta && (
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isActive
                      ? 'text-indigo-100'
                      : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300'
                  }`}
                >
                  {meta}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User Profile Card */}
      <div className="p-3.5 border-t border-indigo-500/12 dark:border-indigo-400/12">
        <button
          type="button"
          onClick={() => {
            onChangeView('manage');
            onCloseMobile();
          }}
          className="glass-card glass-card-hover flex w-full items-center justify-between gap-3 rounded-xl p-3 text-left focus-visible:outline-2 focus-visible:outline-blue-400"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                isAdminAuthenticated
                  ? 'bg-gradient-to-br from-violet-500/20 to-blue-500/20 dark:from-violet-600/30 dark:to-blue-600/30 border-indigo-400/40 text-indigo-700 dark:text-indigo-200'
                  : 'bg-slate-100 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300'
              }`}
            >
              {isAdminAuthenticated ? (
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
              ) : (
                <User className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {isAdminAuthenticated ? adminUsername ?? 'Admin' : 'Guest Workspace'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isAdminAuthenticated ? 'Admin unlocked' : 'Sign in for admin'}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400 dark:text-slate-500 shrink-0" />
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 dark:bg-[#030612]/75 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
