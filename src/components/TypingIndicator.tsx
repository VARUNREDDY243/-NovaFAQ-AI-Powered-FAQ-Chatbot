import { motion } from 'motion/react';
import type { ChatbotPersonality } from '../types/chat';

interface TypingIndicatorProps {
  personality?: ChatbotPersonality;
}

const PERSONALITY_LABELS: Record<ChatbotPersonality, string> = {
  friendly: 'Friendly style',
  professional: 'Professional style',
  simple: 'Simple style',
};

export function TypingIndicator({ personality = 'friendly' }: TypingIndicatorProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="flex items-start gap-3"
      role="status"
      aria-live="polite"
    >
      <div
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/15 via-indigo-600/15 to-blue-500/15 dark:from-violet-600/35 dark:via-indigo-600/30 dark:to-blue-500/35 border border-indigo-500/25 dark:border-indigo-400/35 text-indigo-600 dark:text-indigo-200"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8M8 14h5" />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8Z"
          />
        </svg>
      </div>

      <div className="glass-card inline-flex items-center gap-3 rounded-2xl rounded-tl-sm px-4 py-3">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="typing-dot h-2 w-2 rounded-full bg-violet-500 dark:bg-violet-400" />
          <span className="typing-dot h-2 w-2 rounded-full bg-indigo-500 dark:bg-indigo-400" />
          <span className="typing-dot h-2 w-2 rounded-full bg-blue-500 dark:bg-blue-400" />
        </div>
        <span className="text-xs text-slate-600 dark:text-slate-300">
          Matching TF-IDF vectors · {PERSONALITY_LABELS[personality]}…
        </span>
      </div>
    </motion.div>
  );
}
