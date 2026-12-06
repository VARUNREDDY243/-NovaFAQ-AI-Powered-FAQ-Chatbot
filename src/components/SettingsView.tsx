import {
  Briefcase,
  CheckCircle2,
  Globe,
  LogOut,
  Mic,
  Moon,
  Palette,
  ShieldCheck,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Sun,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  AdminStatus,
  ChatbotPersonality,
  SupportedLanguage,
  ThemeMode,
} from '../types/chat';
import { LANGUAGE_LIST, LANGUAGE_OPTIONS } from '../utils/languages';

interface SettingsViewProps {
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  personality: ChatbotPersonality;
  onPersonalityChange: (personality: ChatbotPersonality) => void;
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  threshold: number;
  onThresholdChange: (value: number) => void;
  isVoiceSupported: boolean;
  hasMessages: boolean;
  onClearChat: () => void;
  adminStatus: AdminStatus;
  onLogoutAdmin: () => Promise<void>;
  onOpenAdmin: () => void;
}

const PERSONALITY_OPTIONS: Array<{
  id: ChatbotPersonality;
  label: string;
  description: string;
  Icon: typeof Smile;
}> = [
  {
    id: 'friendly',
    label: 'Friendly',
    description: 'Warm, approachable tone with helpful encouragement around the exact FAQ answer.',
    Icon: Smile,
  },
  {
    id: 'professional',
    label: 'Professional',
    description: 'Formal, structured phrasing tailored for academic and enterprise queries.',
    Icon: Briefcase,
  },
  {
    id: 'simple',
    label: 'Simple',
    description: 'Direct, easy-to-scan key takeaways that keep answers concise and clear.',
    Icon: Zap,
  },
];

export function SettingsView({
  theme,
  onThemeChange,
  personality,
  onPersonalityChange,
  language,
  onLanguageChange,
  threshold,
  onThresholdChange,
  isVoiceSupported,
  hasMessages,
  onClearChat,
  adminStatus,
  onLogoutAdmin,
  onOpenAdmin,
}: SettingsViewProps) {
  const currentLang = LANGUAGE_OPTIONS[language];

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-8 sm:py-8 space-y-6">
      <div className="border-b border-indigo-500/15 dark:border-indigo-400/15 pb-5">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Customize appearance theme, NLP cosine similarity matching, multilingual preferences,
          voice recognition, and session controls.
        </p>
      </div>

      {/* Appearance: Dark Mode & Light Mode Toggle */}
      <section className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Palette className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              Appearance Theme
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Switch between the deep navy, purple & electric blue Dark Mode and the crisp Light
              Mode with soft grey & purple accents. Saved automatically across visits.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300 shrink-0">
            {theme === 'dark' ? 'Dark' : 'Light'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Color theme">
          <button
            type="button"
            role="radio"
            aria-checked={theme === 'dark'}
            onClick={() => onThemeChange('dark')}
            className={`rounded-xl border p-4 text-left transition-all ${
              theme === 'dark'
                ? 'border-blue-400/60 bg-gradient-to-br from-violet-600/20 via-indigo-600/20 to-blue-600/20 shadow-[0_0_22px_-6px_rgba(99,102,241,0.5)]'
                : 'border-indigo-500/15 dark:border-indigo-400/15 bg-white/75 dark:bg-[#0A1024]/70 hover:border-indigo-500/40 dark:hover:border-indigo-400/35'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0D142C] text-indigo-300 border border-indigo-400/30">
                  <Moon className="h-4 w-4" />
                </div>
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Dark Mode
                </span>
              </div>
              {theme === 'dark' && <CheckCircle2 className="h-4 w-4 text-blue-500 dark:text-blue-300" />}
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              Deep navy glassmorphism with purple and electric blue ambient lighting.
            </p>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={theme === 'light'}
            onClick={() => onThemeChange('light')}
            className={`rounded-xl border p-4 text-left transition-all ${
              theme === 'light'
                ? 'border-indigo-500/60 bg-gradient-to-br from-violet-500/12 via-indigo-500/10 to-blue-500/12 shadow-[0_8px_22px_-8px_rgba(99,102,241,0.35)]'
                : 'border-indigo-500/15 dark:border-indigo-400/15 bg-white/75 dark:bg-[#0A1024]/70 hover:border-indigo-500/40 dark:hover:border-indigo-400/35'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-200">
                  <Sun className="h-4 w-4" />
                </div>
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Light Mode
                </span>
              </div>
              {theme === 'light' && <CheckCircle2 className="h-4 w-4 text-indigo-600 dark:text-blue-300" />}
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              Clean white and soft grey surfaces paired with subtle purple accents.
            </p>
          </button>
        </div>
      </section>

      {/* Chatbot Personality Style */}
      <section className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Chatbot Personality
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Choose how answers are presented. Every style preserves the exact factual meaning of
              the matched FAQ dataset answer.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300 shrink-0">
            {personality}
          </span>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          role="radiogroup"
          aria-label="Chatbot response style"
        >
          {PERSONALITY_OPTIONS.map(({ id, label, description, Icon }) => {
            const active = personality === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onPersonalityChange(id)}
                className={`rounded-xl border p-4 text-left transition-all ${
                  active
                    ? 'border-indigo-500/60 dark:border-blue-400/60 bg-gradient-to-br from-violet-500/15 via-indigo-500/12 to-blue-500/15 dark:from-violet-600/25 dark:via-indigo-600/20 dark:to-blue-600/25 shadow-[0_0_20px_-6px_rgba(99,102,241,0.45)]'
                    : 'border-indigo-500/15 dark:border-indigo-400/15 bg-white/75 dark:bg-[#0A1024]/70 hover:border-indigo-500/40 dark:hover:border-indigo-400/35'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
                    <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      {label}
                    </span>
                  </div>
                  {active && (
                    <CheckCircle2 className="h-4 w-4 text-indigo-600 dark:text-blue-300 shrink-0" />
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Similarity Threshold Setting */}
      <section className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Cosine Similarity Threshold
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Sets the minimum TF-IDF cosine similarity score required to return a matched FAQ.
              Queries scoring below this cutoff display the fallback message.
            </p>
          </div>
          <span className="font-mono text-xl font-bold text-indigo-600 dark:text-indigo-300 tabular-nums shrink-0">
            {Math.round(threshold * 100)}%
          </span>
        </div>

        <input
          type="range"
          min={0.1}
          max={0.5}
          step={0.05}
          value={threshold}
          aria-label="Cosine similarity threshold"
          onChange={(e) => onThresholdChange(Number(e.target.value))}
          className="w-full accent-indigo-600 dark:accent-indigo-500 cursor-pointer h-2 bg-slate-200 dark:bg-slate-800 rounded-lg"
        />

        <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 tabular-nums">
          <span>10% (Broad)</span>
          <span>20% (Recommended)</span>
          <span>50% (Strict)</span>
        </div>
      </section>

      {/* Multilingual Preference */}
      <section className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Multilingual Conversation Language
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Choose the active language for questions, server-side translation, responses, and speech
            recognition.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {LANGUAGE_LIST.map((opt) => {
            const active = language === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => onLanguageChange(opt.code)}
                className={`rounded-xl border p-3.5 text-left transition-all ${
                  active
                    ? 'border-indigo-500/60 dark:border-blue-400/60 bg-gradient-to-br from-violet-500/15 via-indigo-500/12 to-blue-500/15 dark:from-violet-600/25 dark:via-indigo-600/20 dark:to-blue-600/25 shadow-[0_0_20px_-6px_rgba(99,102,241,0.45)]'
                    : 'border-indigo-500/15 dark:border-indigo-400/15 bg-white/75 dark:bg-[#0A1024]/70 hover:border-indigo-500/40 dark:hover:border-indigo-400/35'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {opt.nativeLabel}
                  </span>
                  {active && <CheckCircle2 className="h-4 w-4 text-indigo-600 dark:text-blue-300" />}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {opt.label} · {opt.speechLocale}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Voice Recognition & Session Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="glass-card rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Mic className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            Voice Input Status
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {isVoiceSupported
              ? `Browser Speech Recognition is available. Active speech locale: ${currentLang.label} (${currentLang.speechLocale}).`
              : 'Web Speech Recognition is unavailable in this browser. Switch to Chrome or Edge to enable voice capture.'}
          </p>
          <div className="text-xs font-medium text-indigo-600 dark:text-indigo-300">
            Status: {isVoiceSupported ? 'Ready' : 'Unavailable'}
          </div>
        </section>

        <section className="glass-card rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Admin & Session Controls
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {adminStatus.authenticated
              ? `Signed in as ${adminStatus.username ?? 'admin'}. Session token is kept securely in memory.`
              : 'Sign in through Manage FAQs to add, edit, or delete FAQs, categories, and inspect feedback.'}
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {adminStatus.authenticated ? (
              <button
                type="button"
                onClick={() => void onLogoutAdmin()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out Admin
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="glow-button inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
              >
                Open Admin Login
              </button>
            )}

            <button
              type="button"
              disabled={!hasMessages}
              onClick={onClearChat}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/80 dark:bg-[#0A1024]/80 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500/45 dark:hover:border-indigo-400/45 disabled:opacity-40 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              New Chat Session
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
