import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Flame,
  History,
  MessageSquare,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  AnalyticsSummary,
  CategoryCount,
  PopularFaqItem,
  SupportedLanguage,
} from '../types/chat';
import { getCategoryMeta } from '../utils/categoryIcons';
import { LANGUAGE_OPTIONS } from '../utils/languages';
import type { AppView } from './SidebarDashboard';

interface OverviewDashboardProps {
  analytics: AnalyticsSummary | null;
  totalFaqs: number;
  categories: CategoryCount[];
  popularFaqs: PopularFaqItem[];
  language: SupportedLanguage;
  threshold: number;
  isAdminAuthenticated: boolean;
  onNavigate: (view: AppView) => void;
  onAskQuestion: (question: string) => void;
  onSelectCategory: (category: string) => void;
}

export function OverviewDashboard({
  analytics,
  totalFaqs,
  categories,
  popularFaqs,
  language,
  threshold,
  isAdminAuthenticated,
  onNavigate,
  onAskQuestion,
  onSelectCategory,
}: OverviewDashboardProps) {
  const totalQuestions = analytics?.total_questions ?? 0;
  const answered = analytics?.answered_questions ?? 0;
  const unanswered = analytics?.unanswered_questions ?? 0;
  const successRate = analytics?.success_rate ?? 0;
  const avgSim = analytics?.average_similarity ?? 0;
  const langConfig = LANGUAGE_OPTIONS[language];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-8 space-y-6">
      {/* Hero Banner Card */}
      <section className="glass-card relative overflow-hidden rounded-2xl p-6 sm:p-7">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-gradient-to-br from-violet-500/20 to-blue-500/15 dark:from-violet-600/30 dark:to-blue-500/25 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              AI FAQ Assistant{' '}
              <span className="bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 dark:from-violet-400 dark:via-indigo-300 dark:to-blue-400 bg-clip-text text-transparent">
                Workspace Overview
              </span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300/90 leading-relaxed">
              Monitor live TF-IDF & Cosine Similarity performance across{' '}
              <span className="font-mono text-indigo-600 dark:text-indigo-300 tabular-nums">
                {totalFaqs}
              </span>{' '}
              FAQs in English, Telugu, and Hindi. Current matching threshold is{' '}
              <span className="font-mono text-blue-600 dark:text-blue-300 tabular-nums">
                {Math.round(threshold * 100)}%
              </span>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="glow-button inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Open Chatbot
            </button>
            <button
              type="button"
              onClick={() => onNavigate('search')}
              className="glass-card glass-card-hover inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
              Search FAQs
            </button>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="glass-card glass-card-hover inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              <History className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
              History
            </button>
            <button
              type="button"
              onClick={() => onNavigate('manage')}
              className="glass-card glass-card-hover inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
              {isAdminAuthenticated ? 'Admin' : 'Admin Console'}
            </button>
          </div>
        </div>
      </section>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total FAQs</span>
            <BookOpen className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {totalFaqs}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {categories.length} smart categories
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Answered</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-300 tabular-nums">
            {answered}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {totalQuestions > 0 ? `${successRate}% success rate` : 'Ready for queries'}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Unanswered</span>
            <ShieldAlert className="h-4 w-4 text-rose-500 dark:text-rose-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-rose-600 dark:text-rose-300 tabular-nums">
            {unanswered}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Tracked for admin review
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Avg Confidence</span>
            <BarChart3 className="h-4 w-4 text-sky-500 dark:text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-sky-600 dark:text-sky-300 tabular-nums">
            {answered > 0 ? `${Math.round(avgSim * 100)}%` : '—'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Cosine similarity mean
          </div>
        </div>
      </div>

      {/* Smart FAQ Category Cards + Top Popular FAQs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Smart FAQ Categories
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any category card to explore FAQs
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('All');
                onNavigate('search');
              }}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:text-indigo-700 dark:hover:text-blue-300 transition-colors"
            >
              Open search
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {categories.map((cat) => {
              const meta = getCategoryMeta(cat.name);
              const Icon = meta.Icon;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat.name);
                    onNavigate('search');
                  }}
                  className="flex items-center gap-3 rounded-xl border border-indigo-500/15 dark:border-indigo-400/15 bg-white/75 dark:bg-[#0A1024]/75 p-3 text-left hover:border-indigo-500/40 dark:hover:border-indigo-400/40 hover:bg-indigo-50/70 dark:hover:bg-[#111B3B]/80 transition-colors"
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${meta.iconBg} ${meta.iconColor}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {cat.name}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {cat.count} {cat.count === 1 ? 'FAQ' : 'FAQs'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-500 dark:text-amber-400" />
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Popular FAQs · {langConfig.nativeLabel}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Most requested questions from live usage
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:text-indigo-700 dark:hover:text-blue-300 transition-colors"
            >
              Top 10
            </button>
          </div>

          <div className="space-y-2">
            {(popularFaqs.length > 0 && language === 'en'
              ? popularFaqs.slice(0, 5).map((item) => ({
                  question: item.question,
                  meta: `${item.hit_count} ${item.hit_count === 1 ? 'ask' : 'asks'}`,
                }))
              : langConfig.suggestedPrompts.slice(0, 5).map((p) => ({
                  question: p.question,
                  meta: p.category,
                }))
            ).map((entry) => (
              <button
                key={entry.question}
                type="button"
                onClick={() => onAskQuestion(entry.question)}
                className="group flex w-full items-center justify-between gap-3 rounded-xl border border-indigo-500/15 dark:border-indigo-400/15 bg-white/75 dark:bg-[#0A1024]/75 px-3.5 py-2.5 text-left hover:border-violet-500/40 dark:hover:border-violet-400/40 hover:bg-indigo-50/70 dark:hover:bg-[#111B3B]/80 transition-colors"
              >
                <span className="text-xs text-slate-700 dark:text-slate-200 group-hover:text-slate-950 dark:group-hover:text-white truncate">
                  {entry.question}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  {entry.meta}
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-blue-400" />
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
