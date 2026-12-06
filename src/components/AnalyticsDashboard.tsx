import {
  CheckCircle2,
  Flame,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsSummary, PopularFaqItem, ThemeMode } from '../types/chat';
import { LANGUAGE_OPTIONS } from '../utils/languages';

interface AnalyticsDashboardProps {
  analytics: AnalyticsSummary | null;
  popularFaqs: PopularFaqItem[];
  theme: ThemeMode;
  isLoading: boolean;
  isAdminAuthenticated: boolean;
  onRefresh: () => Promise<void>;
  onResetAnalytics: () => Promise<void>;
  onAskQuestion: (question: string) => void;
  onGoToChat: () => void;
}

export function AnalyticsDashboard({
  analytics,
  popularFaqs,
  theme,
  isLoading,
  isAdminAuthenticated,
  onRefresh,
  onResetAnalytics,
  onAskQuestion,
  onGoToChat,
}: AnalyticsDashboardProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const isDark = theme === 'dark';
  const gridStroke = isDark ? 'rgba(129,140,248,0.12)' : 'rgba(99,102,241,0.14)';
  const axisStroke = isDark ? 'rgba(129,140,248,0.15)' : 'rgba(99,102,241,0.2)';
  const tickFill = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0B1126' : '#FFFFFF',
    border: isDark ? '1px solid rgba(129, 140, 248, 0.3)' : '1px solid rgba(99, 102, 241, 0.25)',
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#F8FAFC' : '#0F172A',
    boxShadow: isDark
      ? '0 12px 30px -10px rgba(2,6,23,0.75)'
      : '0 10px 25px -10px rgba(15,23,42,0.18)',
  };

  if (isLoading && !analytics) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 space-y-6">
        <div className="h-8 w-64 rounded-lg bg-slate-200 dark:bg-slate-800/70" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="glass-card h-24 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  const data: AnalyticsSummary = analytics ?? {
    total_faqs: 0,
    total_questions: 0,
    answered_questions: 0,
    unanswered_questions: 0,
    success_rate: 0,
    average_similarity: 0,
    confidence_breakdown: { high: 0, medium: 0, low: 0, none: 0 },
    language_counts: { en: 0, te: 0, hi: 0 },
    frequent_questions: [],
    recent_activity: [],
    categories: [],
  };

  const confidenceChartData = [
    { name: 'High', value: data.confidence_breakdown.high, fill: '#10B981' },
    { name: 'Medium', value: data.confidence_breakdown.medium, fill: '#0EA5E9' },
    { name: 'Low', value: data.confidence_breakdown.low, fill: '#F59E0B' },
    { name: 'Unanswered', value: data.confidence_breakdown.none, fill: '#F43F5E' },
  ];

  const categoryChartData = data.categories.map((cat) => ({
    name: cat.name.length > 14 ? `${cat.name.slice(0, 12)}…` : cat.name,
    fullName: cat.name,
    count: cat.count,
  }));

  const languageRows: Array<{ code: 'en' | 'te' | 'hi'; label: string; count: number }> = [
    { code: 'en', label: 'English', count: data.language_counts.en ?? 0 },
    { code: 'te', label: 'Telugu (తెలుగు)', count: data.language_counts.te ?? 0 },
    { code: 'hi', label: 'Hindi (हिन्दी)', count: data.language_counts.hi ?? 0 },
  ];

  const handleReset = async () => {
    setIsResetting(true);
    try {
      await onResetAnalytics();
      setConfirmReset(false);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-indigo-500/15 dark:border-indigo-400/15 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Analytics Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live performance metrics persisted by the backend from real chatbot queries.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="glass-card glass-card-hover inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {isAdminAuthenticated &&
            (confirmReset ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isResetting}
                  onClick={() => void handleReset()}
                  className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500 whitespace-nowrap"
                >
                  {isResetting ? 'Resetting...' : 'Confirm Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="glass-card inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-rose-500/50 hover:text-rose-600 dark:hover:text-rose-300 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Stats
              </button>
            ))}
        </div>
      </div>

      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Questions Asked</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {data.total_questions}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Recorded queries</div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Answered</div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-300 tabular-nums">
            {data.answered_questions}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Matched FAQs</div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Unanswered</div>
          <div className="mt-2 font-mono text-2xl font-bold text-rose-600 dark:text-rose-300 tabular-nums">
            {data.unanswered_questions}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Below cutoff</div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total FAQs</div>
          <div className="mt-2 font-mono text-2xl font-bold text-indigo-600 dark:text-indigo-300 tabular-nums">
            {data.total_faqs}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {data.categories.length} categories
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 glass-card rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Success Rate</div>
          <div className="mt-2 font-mono text-2xl font-bold text-sky-600 dark:text-sky-300 tabular-nums">
            {data.total_questions > 0 ? `${data.success_rate}%` : '—'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {data.answered_questions > 0
              ? `Avg ${Math.round(data.average_similarity * 100)}%`
              : 'Awaiting data'}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="glass-card rounded-2xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Match Confidence Distribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Response counts grouped by cosine similarity tier
            </p>
          </div>

          {data.total_questions === 0 ? (
            <div className="flex h-56 flex-col items-center justify-center text-center">
              <p className="text-sm text-slate-700 dark:text-slate-300">No questions asked yet.</p>
              <p className="mt-1 text-xs text-slate-500">
                Ask questions in the chatbot to populate live charts.
              </p>
              <button
                type="button"
                onClick={onGoToChat}
                className="glow-button mt-4 rounded-xl px-4 py-2 text-xs font-semibold text-white"
              >
                Ask First Question
              </button>
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={confidenceChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: tickFill, fontSize: 12 }}
                    axisLine={{ stroke: axisStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: tickFill, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(99, 102, 241, 0.1)' }}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {confidenceChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="glass-card rounded-2xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              FAQs by Knowledge Category
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Indexed entries from backend/faqs.json
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: tickFill, fontSize: 11 }}
                  axisLine={{ stroke: axisStroke }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: tickFill, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(99, 102, 241, 0.1)' }}
                  formatter={(value) => [`${value} FAQs`, 'Entries']}
                  labelFormatter={(_label, payload) =>
                    (payload?.[0]?.payload as { fullName?: string } | undefined)?.fullName ?? ''
                  }
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="count" fill="#6366F1" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Language Breakdown */}
      <section className="glass-card rounded-2xl p-5">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
          Questions by Language
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {languageRows.map((row) => {
            const pct =
              data.total_questions > 0 ? Math.round((row.count / data.total_questions) * 100) : 0;
            return (
              <div key={row.code} className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-300">{row.label}</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                    {row.count} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800/90 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 via-indigo-500 to-blue-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Top 10 FAQ Popularity Ranking (SQLite hit counter) */}
      <section className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-indigo-500/12 dark:border-indigo-400/12 flex items-center gap-2.5">
          <Flame className="h-4 w-4 text-amber-500 dark:text-amber-400 shrink-0" />
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Top 10 Popular FAQs
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live ranking persisted in SQLite from actual matched FAQ requests
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-indigo-500/12 dark:border-indigo-400/12 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5 w-14">Rank</th>
                <th className="py-3 px-4">FAQ Question</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Requests</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-500/10 dark:divide-indigo-400/10 text-sm">
              {popularFaqs.slice(0, 10).map((faq, idx) => (
                <tr
                  key={faq.id}
                  className="hover:bg-indigo-500/5 dark:hover:bg-indigo-500/8 transition-colors"
                >
                  <td className="py-3 px-5 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-300 tabular-nums">
                    #{String(idx + 1).padStart(2, '0')}
                  </td>
                  <td className="py-3 px-4 text-slate-800 dark:text-slate-100 max-w-md">
                    {faq.question}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {faq.category}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-amber-600 dark:text-amber-300 tabular-nums whitespace-nowrap">
                    {faq.hit_count}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onAskQuestion(faq.question)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-blue-300 hover:text-indigo-800 dark:hover:text-white transition-colors"
                    >
                      <MessageSquare className="h-3 w-3" />
                      Ask
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Most Frequently Asked Questions */}
      <section className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-indigo-500/12 dark:border-indigo-400/12">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Most Frequently Asked Questions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ranked by real query frequency on the backend
          </p>
        </div>

        {data.frequent_questions.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-700 dark:text-slate-300">
              No question frequency data yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Once users ask questions, the top queries will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-indigo-500/12 dark:border-indigo-400/12 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Question</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Asked</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-500/10 dark:divide-indigo-400/10 text-sm">
                {data.frequent_questions.map((item) => (
                  <tr
                    key={item.question}
                    className="hover:bg-indigo-500/5 dark:hover:bg-indigo-500/8 transition-colors"
                  >
                    <td className="py-3 px-5 text-slate-800 dark:text-slate-100 max-w-md">
                      {item.question}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs">
                      {item.matched ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Answered
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-300">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Unanswered
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {item.category ?? '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-indigo-600 dark:text-indigo-300 tabular-nums whitespace-nowrap">
                      {item.count}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onAskQuestion(item.question)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-blue-300 hover:text-indigo-800 dark:hover:text-white transition-colors"
                      >
                        <MessageSquare className="h-3 w-3" />
                        Ask
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Queries Feed */}
      {data.recent_activity.length > 0 && (
        <section className="glass-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-indigo-500/12 dark:border-indigo-400/12">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Recent Queries
            </h2>
          </div>
          <div className="divide-y divide-indigo-500/10 dark:divide-indigo-400/10">
            {data.recent_activity.slice(0, 8).map((ev, index) => (
              <div
                key={`${ev.timestamp}-${index}`}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <span className="text-slate-800 dark:text-slate-200 truncate">{ev.question}</span>
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-mono tabular-nums shrink-0">
                  <span className="font-sans text-slate-600 dark:text-slate-300">
                    {LANGUAGE_OPTIONS[ev.language]?.nativeLabel ?? ev.language}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      ev.matched
                        ? 'text-emerald-600 dark:text-emerald-300'
                        : 'text-rose-600 dark:text-rose-300'
                    }
                  >
                    {Math.round(ev.similarity * 100)}%
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {new Date(ev.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
