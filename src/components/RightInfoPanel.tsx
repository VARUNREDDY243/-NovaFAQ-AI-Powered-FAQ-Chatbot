import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AnalyticsSummary, ChatMessage, ConfidenceLevel } from '../types/chat';
import { LANGUAGE_OPTIONS } from '../utils/languages';

interface RightInfoPanelProps {
  analytics: AnalyticsSummary | null;
  totalFaqs: number;
  latestBotMessage: ChatMessage | null;
  threshold: number;
  onSelectRecentQuestion: (question: string) => void;
  onOpenAnalytics: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

function getRingStyle(level: ConfidenceLevel | undefined, hasData: boolean) {
  if (!hasData) {
    return {
      stroke: '#64748B',
      label: 'Awaiting Query',
      textClass: 'text-slate-500 dark:text-slate-400',
      Icon: Activity,
    };
  }
  if (level === 'high') {
    return {
      stroke: '#10B981',
      label: 'High Confidence',
      textClass: 'text-emerald-600 dark:text-emerald-300',
      Icon: ShieldCheck,
    };
  }
  if (level === 'medium') {
    return {
      stroke: '#0EA5E9',
      label: 'Medium Confidence',
      textClass: 'text-sky-600 dark:text-sky-300',
      Icon: CheckCircle2,
    };
  }
  if (level === 'low') {
    return {
      stroke: '#F59E0B',
      label: 'Low Confidence',
      textClass: 'text-amber-600 dark:text-amber-300',
      Icon: AlertTriangle,
    };
  }
  return {
    stroke: '#F43F5E',
    label: 'Below Threshold',
    textClass: 'text-rose-600 dark:text-rose-300',
    Icon: ShieldAlert,
  };
}

export function RightInfoPanel({
  analytics,
  totalFaqs,
  latestBotMessage,
  threshold,
  onSelectRecentQuestion,
  onOpenAnalytics,
  isMobileOpen,
  onCloseMobile,
}: RightInfoPanelProps) {
  const answeredCount = analytics?.answered_questions ?? 0;
  const unansweredCount = analytics?.unanswered_questions ?? 0;
  const totalQuestions = analytics?.total_questions ?? 0;
  const successRate = analytics?.success_rate ?? 0;
  const recentActivity = analytics?.recent_activity ?? [];

  const hasLatestScore =
    latestBotMessage !== null &&
    !latestBotMessage.isWelcome &&
    typeof latestBotMessage.similarity === 'number';
  const hasAnyScore = hasLatestScore || answeredCount > 0;

  const displayScore = hasLatestScore
    ? latestBotMessage.similarity ?? 0
    : analytics?.average_similarity ?? 0;
  const displayPct = Math.round(displayScore * 100);

  const displayLevel: ConfidenceLevel | undefined = hasLatestScore
    ? latestBotMessage.confidenceLevel
    : answeredCount > 0
      ? displayScore >= 0.65
        ? 'high'
        : displayScore >= 0.4
          ? 'medium'
          : 'low'
      : undefined;

  const ring = getRingStyle(displayLevel, hasAnyScore);
  const RingIcon = ring.Icon;

  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset =
    circumference - (Math.min(100, Math.max(0, displayPct)) / 100) * circumference;

  const panelBody = (
    <aside className="glass-panel flex h-full w-[312px] flex-col border-l border-indigo-500/15 dark:border-indigo-400/15 text-slate-700 dark:text-slate-200 transition-colors">
      {/* Header */}
      <div className="flex h-16 shrink-0 items-center justify-between px-5 border-b border-indigo-500/12 dark:border-indigo-400/12">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Live Insights
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Real-time NLP metrics</p>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          className="xl:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-indigo-500/10 dark:hover:bg-indigo-500/15 hover:text-slate-900 dark:hover:text-white transition-colors"
          aria-label="Close information panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Panel Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* KPI Stack: Total FAQs, Answered, Unanswered */}
        <div className="space-y-2.5">
          <div className="glass-card rounded-xl p-3.5 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Total FAQs</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {totalFaqs}
              </div>
              <div className="mt-0.5 text-[11px] text-indigo-600/80 dark:text-indigo-300/80">
                {analytics?.categories.length ?? 6} indexed categories
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 dark:bg-indigo-500/15 border border-indigo-500/20 dark:border-indigo-400/25 text-indigo-600 dark:text-indigo-300">
              <BookOpen className="h-4 w-4" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="glass-card rounded-xl p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Answered</span>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-300 tabular-nums">
                {answeredCount}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-500 font-mono tabular-nums">
                {totalQuestions > 0 ? `${successRate}% rate` : 'No queries yet'}
              </div>
            </div>

            <div className="glass-card rounded-xl p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Unanswered</span>
                <ShieldAlert className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-rose-600 dark:text-rose-300 tabular-nums">
                {unansweredCount}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-500 font-mono tabular-nums">
                Cutoff {Math.round(threshold * 100)}%
              </div>
            </div>
          </div>
        </div>

        {/* Matching Confidence Score Ring Card */}
        <section className="glass-card rounded-xl p-4" aria-labelledby="confidence-card-title">
          <div className="flex items-center justify-between mb-3">
            <h3
              id="confidence-card-title"
              className="text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Matching Confidence
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {hasLatestScore ? 'Latest match' : 'Avg score'}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
              <svg className="h-20 w-20 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
                <circle
                  cx="44"
                  cy="44"
                  r={radius}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.22)"
                  strokeWidth="7"
                />
                <circle
                  cx="44"
                  cy="44"
                  r={radius}
                  fill="none"
                  stroke={ring.stroke}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={hasAnyScore ? strokeOffset : circumference}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {hasAnyScore ? `${displayPct}%` : '—'}
              </span>
            </div>

            <div className="min-w-0 space-y-1">
              <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${ring.textClass}`}>
                <RingIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{ring.label}</span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {hasLatestScore
                  ? latestBotMessage.matched
                    ? `Matched in ${latestBotMessage.category ?? 'FAQ dataset'}`
                    : 'No FAQ met the cosine threshold.'
                  : 'Ask a question to inspect cosine similarity live.'}
              </p>
            </div>
          </div>
        </section>

        {/* Recent Activity Feed */}
        <section className="glass-card rounded-xl p-4" aria-labelledby="recent-activity-title">
          <div className="flex items-center justify-between mb-3">
            <h3
              id="recent-activity-title"
              className="text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Recent Activity
            </h3>
            <button
              type="button"
              onClick={() => {
                onOpenAnalytics();
                onCloseMobile();
              }}
              className="text-[11px] font-medium text-indigo-600 dark:text-indigo-300 hover:text-indigo-700 dark:hover:text-blue-300 transition-colors"
            >
              View all
            </button>
          </div>

          {recentActivity.length === 0 ? (
            <div className="py-5 text-center space-y-1.5">
              <MessageSquare className="mx-auto h-5 w-5 text-slate-400 dark:text-slate-600" />
              <p className="text-xs text-slate-600 dark:text-slate-400">No questions asked yet.</p>
              <p className="text-[11px] text-slate-500">
                Your live queries and confidence scores will stream here.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {recentActivity.slice(0, 6).map((ev, idx) => {
                const pct = Math.round(ev.similarity * 100);
                return (
                  <li key={`${ev.timestamp}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectRecentQuestion(ev.question);
                        onCloseMobile();
                      }}
                      className="w-full rounded-lg border border-indigo-500/12 dark:border-indigo-400/10 bg-white/75 dark:bg-[#0A1024]/70 px-3 py-2 text-left hover:border-indigo-500/40 dark:hover:border-indigo-400/35 hover:bg-indigo-50/60 dark:hover:bg-[#111A38]/80 transition-colors"
                    >
                      <p className="text-xs text-slate-800 dark:text-slate-200 truncate">
                        {ev.question}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        <span
                          className={
                            ev.matched
                              ? 'text-emerald-600 dark:text-emerald-300'
                              : 'text-rose-600 dark:text-rose-300'
                          }
                        >
                          {ev.matched ? `Matched · ${pct}%` : `Fallback · ${pct}%`}
                        </span>
                        <span className="font-sans text-slate-500">
                          {LANGUAGE_OPTIONS[ev.language]?.nativeLabel ?? ev.language}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden xl:block h-full shrink-0">{panelBody}</div>

      {isMobileOpen && (
        <div className="fixed inset-0 z-50 xl:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/50 dark:bg-[#030612]/75 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{panelBody}</div>
        </div>
      )}
    </>
  );
}
