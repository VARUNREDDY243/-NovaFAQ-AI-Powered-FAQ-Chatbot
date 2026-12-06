import { ArrowUpRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CategoryCount, FaqItem, SupportedLanguage } from '../types/chat';
import { LANGUAGE_OPTIONS } from '../utils/languages';

interface WelcomeScreenProps {
  faqs: FaqItem[];
  categories: CategoryCount[];
  popularQuestions: string[];
  language: SupportedLanguage;
  onSelectQuestion: (question: string) => void;
}

export function WelcomeScreen({
  faqs,
  categories,
  popularQuestions,
  language,
  onSelectQuestion,
}: WelcomeScreenProps) {
  const [selectedTab, setSelectedTab] = useState<string>('Featured');
  const langConfig = LANGUAGE_OPTIONS[language];
  const totalFaqs = faqs.length || 36;

  const categoryTabs = useMemo(() => {
    const names = categories.map((c) => c.name);
    return ['Featured', ...names];
  }, [categories]);

  const displayedSuggestions = useMemo(() => {
    // For Telugu or Hindi on Featured tab, show native localized starter prompts
    if (language !== 'en' && selectedTab === 'Featured') {
      return langConfig.suggestedPrompts;
    }

    if (selectedTab === 'Featured') {
      // Combine frequently asked matched questions + one representative FAQ from each category
      const seen = new Set<string>();
      const items: Array<{ category: string; question: string }> = [];

      for (const q of popularQuestions) {
        if (items.length >= 2) break;
        const found = faqs.find((f) => f.question.toLowerCase() === q.toLowerCase());
        if (found && !seen.has(found.question)) {
          seen.add(found.question);
          items.push({ category: found.category, question: found.question });
        }
      }

      const catSeen = new Set<string>();
      for (const faq of faqs) {
        if (items.length >= 6) break;
        if (!catSeen.has(faq.category) && !seen.has(faq.question)) {
          catSeen.add(faq.category);
          seen.add(faq.question);
          items.push({ category: faq.category, question: faq.question });
        }
      }

      return items.length > 0 ? items : langConfig.suggestedPrompts;
    }

    return faqs
      .filter((faq) => faq.category.toLowerCase() === selectedTab.toLowerCase())
      .slice(0, 6)
      .map((faq) => ({ category: faq.category, question: faq.question }));
  }, [faqs, popularQuestions, selectedTab, language, langConfig.suggestedPrompts]);

  return (
    <div className="relative mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center px-4 py-8 sm:px-8 sm:py-10">
      {/* Ambient Purple & Electric Blue Halo */}
      <div
        className="pointer-events-none absolute top-8 left-1/2 -translate-x-1/2 h-56 w-[min(36rem,88vw)] rounded-full bg-gradient-to-r from-violet-500/15 via-indigo-500/15 to-blue-500/15 dark:from-violet-600/25 dark:via-indigo-500/20 dark:to-blue-500/25 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 text-center max-w-2xl">
        {/* Luminous Glass Emblem */}
        <div className="relative mx-auto mb-5 flex h-15 w-15 items-center justify-center">
          <div
            className="absolute inset-0 rounded-2xl bg-gradient-to-br from-violet-500 via-indigo-500 to-blue-500 opacity-30 blur-xl"
            aria-hidden="true"
          />
          <div
            className="relative flex h-15 w-15 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-500 text-white border border-indigo-200/30 shadow-[0_8px_28px_-4px_rgba(99,102,241,0.55)]"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8M8 14h5" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8Z"
              />
            </svg>
          </div>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
          {langConfig.welcomeHeadline}{' '}
          <span className="bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 dark:from-violet-400 dark:via-indigo-300 dark:to-blue-400 bg-clip-text text-transparent">
            {langConfig.welcomeHighlight}
          </span>
        </h1>

        <p className="mt-3.5 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300/90 max-w-xl mx-auto">
          {langConfig.welcomeGreeting(totalFaqs)}
        </p>
      </div>

      {/* Category-Organized Suggested Questions loaded from the FAQ dataset */}
      <div className="relative z-10 mt-8 w-full space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Suggested & Frequently Asked Questions
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Click any question to send immediately
          </span>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Suggestion categories">
          {categoryTabs.map((tab) => {
            const active = selectedTab === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedTab(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                  active
                    ? 'glow-button text-white'
                    : 'border border-indigo-500/15 dark:border-indigo-400/15 bg-white/80 dark:bg-[#0B1228]/80 text-slate-600 dark:text-slate-300 hover:border-indigo-500/40 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {displayedSuggestions.map((item) => (
            <button
              key={`${item.category}-${item.question}`}
              type="button"
              onClick={() => onSelectQuestion(item.question)}
              className="glass-card glass-card-hover group flex flex-col justify-between rounded-2xl p-4 text-left focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-indigo-600 dark:text-indigo-300/85">
                <span className="font-medium">{item.category}</span>
                <ArrowUpRight className="h-4 w-4 text-slate-400 dark:text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-600 dark:group-hover:text-blue-400 shrink-0" />
              </div>
              <p className="mt-2 text-sm font-medium leading-snug text-slate-800 dark:text-slate-100 group-hover:text-slate-950 dark:group-hover:text-white">
                {item.question}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
