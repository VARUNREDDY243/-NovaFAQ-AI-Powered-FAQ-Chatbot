import {
  ArrowUpRight,
  Flame,
  Layers,
  MessageSquare,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CategoryCount, FaqItem, PopularFaqItem } from '../types/chat';
import { getCategoryMeta } from '../utils/categoryIcons';

interface FaqSearchViewProps {
  faqs: FaqItem[];
  categories: CategoryCount[];
  popularFaqs: PopularFaqItem[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  onAskInChat: (question: string) => void;
}

export function FaqSearchView({
  faqs,
  categories,
  popularFaqs,
  selectedCategory,
  onSelectCategory,
  onAskInChat,
}: FaqSearchViewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faqs.filter((item) => {
      const catMatches =
        selectedCategory === 'All' ||
        item.category.toLowerCase() === selectedCategory.toLowerCase();
      if (!catMatches) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [faqs, searchQuery, selectedCategory]);

  const topTenPopular = useMemo(() => popularFaqs.slice(0, 10), [popularFaqs]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-8 space-y-7">
      {/* Page Header */}
      <div className="border-b border-indigo-500/15 dark:border-indigo-400/15 pb-5">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          FAQ Search & Smart Categories
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Search across all {faqs.length} indexed FAQs by keyword, browse smart category cards, or
          explore the Top 10 most frequently requested questions.
        </p>
      </div>

      {/* Prominent Keyword Search Bar */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-500 dark:text-indigo-300" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search FAQs by keyword (e.g., TF-IDF, Python, scholarship, neural network)..."
            aria-label="Search FAQs by keyword"
            className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0A1024]/90 pl-11 pr-10 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search query"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Smart FAQ Category Cards with Icons */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className={`group flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
              selectedCategory === 'All'
                ? 'border-indigo-500/60 dark:border-blue-400/60 bg-gradient-to-br from-violet-500/12 via-indigo-500/12 to-blue-500/12 dark:from-violet-600/25 dark:via-indigo-600/20 dark:to-blue-600/25 shadow-[0_0_20px_-8px_rgba(99,102,241,0.5)]'
                : 'border-indigo-500/15 dark:border-indigo-400/15 bg-white/75 dark:bg-[#0A1024]/70 hover:border-indigo-500/40 dark:hover:border-indigo-400/35'
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-indigo-500/25 bg-indigo-500/12 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300">
              <Layers className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                All Categories
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {faqs.length} FAQs
              </div>
            </div>
          </button>

          {categories.map((cat) => {
            const meta = getCategoryMeta(cat.name);
            const Icon = meta.Icon;
            const active = selectedCategory.toLowerCase() === cat.name.toLowerCase();
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => onSelectCategory(cat.name)}
                className={`group flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                  active
                    ? 'border-indigo-500/60 dark:border-blue-400/60 bg-gradient-to-br from-violet-500/12 via-indigo-500/12 to-blue-500/12 dark:from-violet-600/25 dark:via-indigo-600/20 dark:to-blue-600/25 shadow-[0_0_20px_-8px_rgba(99,102,241,0.5)]'
                    : 'border-indigo-500/15 dark:border-indigo-400/15 bg-white/75 dark:bg-[#0A1024]/70 hover:border-indigo-500/40 dark:hover:border-indigo-400/35'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${meta.iconBg} ${meta.iconColor}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {cat.name}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {cat.count} {cat.count === 1 ? 'FAQ' : 'FAQs'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Matching FAQ Results */}
      <section className="space-y-3" aria-labelledby="faq-search-results-heading">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="faq-search-results-heading"
            className="font-display text-base font-semibold text-slate-900 dark:text-white"
          >
            {selectedCategory === 'All' ? 'Matching FAQs' : `${selectedCategory} FAQs`}
          </h2>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {filteredFaqs.length} of {faqs.length}
          </span>
        </div>

        {filteredFaqs.length === 0 ? (
          <div className="glass-card rounded-2xl p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No FAQs matched "{searchQuery}".
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Try a broader keyword or ask the chatbot directly so our team can track and add it.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  onSelectCategory('All');
                }}
                className="rounded-xl border border-indigo-500/25 dark:border-indigo-400/25 bg-white dark:bg-[#0A1024] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Reset Search
              </button>
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => onAskInChat(searchQuery.trim())}
                  className="glow-button inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Ask Chatbot Instead
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="glass-card divide-y divide-indigo-500/12 dark:divide-indigo-400/12 rounded-2xl overflow-hidden">
            {filteredFaqs.map((faq) => {
              const meta = getCategoryMeta(faq.category);
              const CatIcon = meta.Icon;
              return (
                <article
                  key={faq.id}
                  className="p-5 hover:bg-indigo-500/5 dark:hover:bg-indigo-500/8 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <CatIcon className={`h-3.5 w-3.5 shrink-0 ${meta.iconColor}`} />
                      <span className="font-medium text-indigo-600 dark:text-indigo-300">
                        {faq.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                        FAQ #{String(faq.id).padStart(2, '0')}
                      </span>
                    </div>
                    <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                      {faq.question}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300/90">
                      {faq.answer}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAskInChat(faq.question)}
                    className="inline-flex items-center gap-1.5 self-start rounded-xl border border-indigo-500/25 dark:border-indigo-400/25 bg-white/85 dark:bg-[#0A1024]/80 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500/60 dark:hover:border-blue-400/60 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-indigo-600 dark:text-blue-400" />
                    Ask in Chat
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Top 10 Frequently Asked Questions (Live Popularity Ranking) */}
      <section className="glass-card rounded-2xl overflow-hidden" aria-labelledby="top-popular-heading">
        <div className="px-5 py-4 border-b border-indigo-500/12 dark:border-indigo-400/12 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Flame className="h-4 w-4 text-amber-500 dark:text-amber-400 shrink-0" />
            <div>
              <h2
                id="top-popular-heading"
                className="font-display text-sm font-semibold text-slate-900 dark:text-white"
              >
                Top 10 Frequently Asked Questions
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ranked dynamically by real chatbot request counts
              </p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-indigo-500/10 dark:divide-indigo-400/10">
          {topTenPopular.map((faq, idx) => (
            <button
              key={faq.id}
              type="button"
              onClick={() => onAskInChat(faq.question)}
              className="group flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-indigo-500/5 dark:hover:bg-indigo-500/8 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-300 tabular-nums w-6 shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-800 dark:text-slate-100 group-hover:text-indigo-700 dark:group-hover:text-white truncate">
                    {faq.question}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {faq.category}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                  {faq.hit_count} {faq.hit_count === 1 ? 'ask' : 'asks'}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-blue-400" />
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
