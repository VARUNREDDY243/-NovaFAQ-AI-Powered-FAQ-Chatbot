import {
  Clock,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ConversationSummary } from '../types/chat';
import { LANGUAGE_OPTIONS } from '../utils/languages';

interface ChatHistoryViewProps {
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  isLoading: boolean;
  onSearch: (query: string) => Promise<void>;
  onReopenConversation: (id: string) => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  onClearAllHistory: () => Promise<void>;
  onStartNewChat: () => void;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function ChatHistoryView({
  conversations,
  activeConversationId,
  isLoading,
  onSearch,
  onReopenConversation,
  onDeleteConversation,
  onClearAllHistory,
  onStartNewChat,
}: ChatHistoryViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [isMutating, setIsMutating] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void onSearch(searchTerm);
    }, 220);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm]);

  const handleDelete = async (id: string) => {
    setIsMutating(true);
    try {
      await onDeleteConversation(id);
      setConfirmDeleteId(null);
    } finally {
      setIsMutating(false);
    }
  };

  const handleClearAll = async () => {
    setIsMutating(true);
    try {
      await onClearAllHistory();
      setConfirmClearAll(false);
      setSearchTerm('');
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-indigo-500/15 dark:border-indigo-400/15 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Chat History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Conversations saved persistently in SQLite. Search by keyword, reopen any session, or
            clear history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onStartNewChat}
            className="glow-button inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            New Chat
          </button>

          {conversations.length > 0 &&
            (confirmClearAll ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => void handleClearAll()}
                  className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50 whitespace-nowrap"
                >
                  {isMutating ? 'Clearing...' : 'Confirm Clear All'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="glass-card inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-300 hover:border-rose-500/50 transition-colors whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear All History
              </button>
            ))}
        </div>
      </div>

      {/* Keyword Search Bar */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search previous conversations by keyword..."
            aria-label="Search chat history"
            className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/90 dark:bg-[#0A1024]/80 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500 dark:focus:border-blue-400/60 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => void onSearch(searchTerm)}
          className="glass-card glass-card-hover inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 shrink-0"
          aria-label="Refresh chat history"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Conversation Count */}
      <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
        {conversations.length} {conversations.length === 1 ? 'conversation' : 'conversations'} found
        {searchTerm.trim() ? ` matching "${searchTerm.trim()}"` : ''}
      </div>

      {/* Conversations List */}
      {conversations.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center space-y-3">
          <Clock className="mx-auto h-7 w-7 text-slate-400 dark:text-slate-500" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {searchTerm.trim()
              ? 'No conversations match your keyword search.'
              : 'No saved conversations yet.'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            {searchTerm.trim()
              ? 'Try another keyword or clear your search filter.'
              : 'Every question and answer session in the chatbot is saved automatically so you can revisit it anytime.'}
          </p>
          {searchTerm.trim() ? (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="rounded-xl border border-indigo-500/25 px-4 py-2 text-xs font-medium text-indigo-600 dark:text-indigo-300"
            >
              Clear Search
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartNewChat}
              className="glow-button rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              Start a Conversation
            </button>
          )}
        </div>
      ) : (
        <div className="glass-card divide-y divide-indigo-500/12 dark:divide-indigo-400/12 rounded-2xl overflow-hidden">
          {conversations.map((conv) => {
            const isCurrent = conv.id === activeConversationId;
            return (
              <div
                key={conv.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-indigo-500/6 dark:hover:bg-indigo-500/8 transition-colors"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">{formatDateTime(conv.updated_at)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {conv.message_count} {conv.message_count === 1 ? 'message' : 'messages'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-indigo-600 dark:text-indigo-300 font-medium">
                      {LANGUAGE_OPTIONS[conv.language]?.nativeLabel ?? conv.language}
                    </span>
                    {isCurrent && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-600 dark:text-emerald-300 font-medium">
                          Active
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                    {conv.title}
                  </h3>

                  {conv.last_message_preview && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {conv.last_message_preview}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                  {confirmDeleteId === conv.id ? (
                    <>
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => void handleDelete(conv.id)}
                        className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 whitespace-nowrap"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-xl border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void onReopenConversation(conv.id)}
                        className="glow-button inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Reopen
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(conv.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/80 dark:bg-[#0A1024]/80 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-300 whitespace-nowrap"
                        aria-label={`Delete conversation ${conv.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
