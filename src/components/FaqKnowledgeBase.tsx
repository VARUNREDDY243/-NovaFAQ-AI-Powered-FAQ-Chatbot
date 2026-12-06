import { MessageSquare, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CategoryCount, FaqItem } from '../types/chat';

interface FaqKnowledgeBaseProps {
  faqs: FaqItem[];
  categories: CategoryCount[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  onAskInChat: (question: string) => void;
}

export function FaqKnowledgeBase({
  faqs,
  categories,
  selectedCategory,
  onSelectCategory,
  onAskInChat,
}: FaqKnowledgeBaseProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filterOptions = useMemo(() => ['All', ...categories.map((c) => c.name)], [categories]);

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faqs.filter((item) => {
      const matchesCategory =
        selectedCategory === 'All' ||
        item.category.toLowerCase() === selectedCategory.toLowerCase();
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [faqs, searchQuery, selectedCategory]);

  return (
    <div className="space-y-5">
      {/* Search & Category Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search questions, answers, or topics..."
            className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0A1024]/80 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {filterOptions.map((cat) => {
            const active = selectedCategory.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-400 ${
                  active
                    ? 'glow-button text-white'
                    : 'border border-indigo-500/15 dark:border-indigo-400/15 bg-white/80 dark:bg-[#0A1024]/75 text-slate-600 dark:text-slate-300 hover:border-indigo-500/40 dark:hover:border-indigo-400/40 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
        Showing {filteredFaqs.length} of {faqs.length} FAQs
      </div>

      {filteredFaqs.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No FAQs match your filter.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Try clearing your search query or switching to All categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              onSelectCategory('All');
            }}
            className="mt-4 rounded-xl border border-indigo-500/25 dark:border-indigo-400/25 bg-white dark:bg-[#0A1024] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="glass-card divide-y divide-indigo-500/12 dark:divide-indigo-400/12 rounded-2xl overflow-hidden">
          {filteredFaqs.map((faq) => (
            <article
              key={faq.id}
              className="p-5 hover:bg-indigo-500/5 dark:hover:bg-indigo-500/8 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                    #{String(faq.id).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-indigo-600 dark:text-indigo-300 font-medium">
                    {faq.category}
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
                className="inline-flex items-center gap-1.5 self-start rounded-xl border border-indigo-500/25 dark:border-indigo-400/25 bg-white/85 dark:bg-[#0A1024]/80 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500/60 dark:hover:border-blue-400/60 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-400"
              >
                <MessageSquare className="h-3.5 w-3.5 text-indigo-600 dark:text-blue-400" />
                Test in Chat
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
