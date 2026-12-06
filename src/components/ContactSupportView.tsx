import {
  CheckCircle2,
  LifeBuoy,
  Mail,
  MessageSquare,
  Search,
  SendHorizontal,
  User,
} from 'lucide-react';
import { useState } from 'react';
import type { SupportRequestEntry } from '../types/chat';

interface ContactSupportViewProps {
  initialQuestion?: string;
  onSubmitSupport: (input: {
    name: string;
    email: string;
    question: string;
  }) => Promise<{ request: SupportRequestEntry; message: string }>;
  onGoToChat: () => void;
  onGoToSearch: () => void;
}

export function ContactSupportView({
  initialQuestion = '',
  onSubmitSupport,
  onGoToChat,
  onGoToSearch,
}: ContactSupportViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [question, setQuestion] = useState(initialQuestion);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<{
    request: SupportRequestEntry;
    message: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (question.trim().length < 5) {
      setError('Please enter your question (at least 5 characters).');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await onSubmitSupport({
        name: name.trim(),
        email: email.trim(),
        question: question.trim(),
      });
      setSubmittedTicket(result);
      setName('');
      setEmail('');
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit support request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-8 sm:py-8 space-y-6">
      <div className="border-b border-indigo-500/15 dark:border-indigo-400/15 pb-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-500 text-white shadow-[0_0_20px_-4px_rgba(99,102,241,0.6)]">
            <LifeBuoy className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Contact Support
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Didn&apos;t find the answer you needed? Submit your question directly to our support
              team.
            </p>
          </div>
        </div>
      </div>

      {submittedTicket ? (
        <div
          role="status"
          className="glass-card rounded-2xl p-6 sm:p-8 text-center space-y-4 border-emerald-500/30"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Support Request Submitted
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              {submittedTicket.message}
            </p>
            <p className="font-mono text-xs text-indigo-600 dark:text-indigo-300 tabular-nums pt-1">
              Ticket #{String(submittedTicket.request.id).padStart(4, '0')} ·{' '}
              {submittedTicket.request.email}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setSubmittedTicket(null)}
              className="glass-card glass-card-hover rounded-xl px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Submit Another Request
            </button>
            <button
              type="button"
              onClick={onGoToChat}
              className="glow-button inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Return to Chatbot
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-5 sm:p-7 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="support-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Your Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="support-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0A1024]/85 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="support-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="support-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0A1024]/85 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="support-question"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Your Question or Issue
            </label>
            <textarea
              id="support-question"
              rows={4}
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Describe your question in detail so our team can assist you..."
              className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0A1024]/85 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none resize-y"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onGoToSearch}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:text-indigo-800 dark:hover:text-white transition-colors"
            >
              <Search className="h-3.5 w-3.5" />
              Browse FAQ Search first
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="glow-button inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              <span>{isSubmitting ? 'Submitting...' : 'Submit Support Request'}</span>
              <SendHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
