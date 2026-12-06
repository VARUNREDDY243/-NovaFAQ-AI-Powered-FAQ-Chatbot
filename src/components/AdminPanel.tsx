import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Edit3,
  FolderPlus,
  HelpCircle,
  LifeBuoy,
  Lock,
  LogOut,
  Mail,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  AdminStatus,
  CategoryCount,
  FaqItem,
  FeedbackSummary,
  SupportRequestEntry,
  SupportRequestStatus,
  UnansweredQuestionEntry,
} from '../types/chat';
import { FaqKnowledgeBase } from './FaqKnowledgeBase';

interface AdminPanelProps {
  adminStatus: AdminStatus;
  adminToken: string | null;
  faqs: FaqItem[];
  categories: CategoryCount[];
  feedbackSummary: FeedbackSummary | null;
  isLoadingFeedback: boolean;
  onRefreshFeedback: () => Promise<void>;
  unansweredQuestions: UnansweredQuestionEntry[];
  isLoadingUnanswered: boolean;
  onRefreshUnanswered: () => Promise<void>;
  onConvertUnanswered: (
    id: number,
    entry: { category: string; question: string; answer: string }
  ) => Promise<void>;
  onDeleteUnanswered: (id: number) => Promise<void>;
  supportRequests: SupportRequestEntry[];
  isLoadingSupport: boolean;
  onRefreshSupport: () => Promise<void>;
  onUpdateSupportStatus: (id: number, status: SupportRequestStatus) => Promise<void>;
  onDeleteSupport: (id: number) => Promise<void>;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  onAskInChat: (question: string) => void;
  onSetupAdmin: (username: string, password: string) => Promise<void>;
  onLoginAdmin: (username: string, password: string) => Promise<void>;
  onLogoutAdmin: () => Promise<void>;
  onAddFaq: (entry: { category: string; question: string; answer: string }) => Promise<void>;
  onUpdateFaq: (
    id: number,
    entry: { category: string; question: string; answer: string }
  ) => Promise<void>;
  onDeleteFaq: (id: number) => Promise<void>;
  onAddCategory: (name: string) => Promise<void>;
  onRenameCategory: (oldName: string, newName: string) => Promise<void>;
  onDeleteCategory: (name: string, reassignTo?: string) => Promise<void>;
}

function formatFeedbackDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function AdminPanel({
  adminStatus,
  adminToken,
  faqs,
  categories,
  feedbackSummary,
  isLoadingFeedback,
  onRefreshFeedback,
  unansweredQuestions,
  isLoadingUnanswered,
  onRefreshUnanswered,
  onConvertUnanswered,
  onDeleteUnanswered,
  supportRequests,
  isLoadingSupport,
  onRefreshSupport,
  onUpdateSupportStatus,
  onDeleteSupport,
  selectedCategory,
  onSelectCategory,
  onAskInChat,
  onSetupAdmin,
  onLoginAdmin,
  onLogoutAdmin,
  onAddFaq,
  onUpdateFaq,
  onDeleteFaq,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
}: AdminPanelProps) {
  const isAuthenticated = Boolean(adminToken && adminStatus.authenticated);
  const [sectionMode, setSectionMode] = useState<'browse' | 'admin'>(
    isAuthenticated ? 'admin' : 'browse'
  );

  // Auth form state
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  // Admin workspace state
  const [activeTab, setActiveTab] = useState<
    'faqs' | 'categories' | 'unanswered' | 'support' | 'feedback'
  >('faqs');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Add / Edit FAQ form state
  const [isAddingFaq, setIsAddingFaq] = useState(false);
  const [editingFaqId, setEditingFaqId] = useState<number | null>(null);
  const [formCategory, setFormCategory] = useState(categories[0]?.name ?? 'Education');
  const [formQuestion, setFormQuestion] = useState('');
  const [formAnswer, setFormAnswer] = useState('');
  const [isSavingFaq, setIsSavingFaq] = useState(false);
  const [confirmDeleteFaqId, setConfirmDeleteFaqId] = useState<number | null>(null);

  // Category management state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [renamingCategory, setRenamingCategory] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deletingCategory, setDeletingCategory] = useState<string | null>(null);
  const [reassignTarget, setReassignTarget] = useState('');
  const [isMutatingCategory, setIsMutatingCategory] = useState(false);

  // Unanswered question tracker state
  const [unansweredFilter, setUnansweredFilter] = useState<'all' | 'open' | 'converted'>('open');
  const [convertingUnansweredId, setConvertingUnansweredId] = useState<number | null>(null);
  const [convertCategory, setConvertCategory] = useState(categories[0]?.name ?? 'Education');
  const [convertQuestion, setConvertQuestion] = useState('');
  const [convertAnswer, setConvertAnswer] = useState('');
  const [isConvertingUnanswered, setIsConvertingUnanswered] = useState(false);
  const [confirmDeleteUnansweredId, setConfirmDeleteUnansweredId] = useState<number | null>(null);

  // Support requests management state
  const [supportFilter, setSupportFilter] = useState<'all' | 'open' | 'resolved'>('open');
  const [mutatingSupportId, setMutatingSupportId] = useState<number | null>(null);
  const [confirmDeleteSupportId, setConfirmDeleteSupportId] = useState<number | null>(null);

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faqs.filter((item) => {
      const catMatch =
        categoryFilter === 'All' || item.category.toLowerCase() === categoryFilter.toLowerCase();
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [faqs, searchQuery, categoryFilter]);

  const showSuccess = (message: string) => {
    setFeedbackBanner({ type: 'success', message });
    window.setTimeout(() => setFeedbackBanner(null), 3500);
  };

  const showError = (err: unknown, fallback: string) => {
    setFeedbackBanner({
      type: 'error',
      message: err instanceof Error ? err.message : fallback,
    });
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!adminStatus.configured) {
      if (password.length < 8) {
        setAuthError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
      setIsSubmittingAuth(true);
      try {
        await onSetupAdmin(username, password);
        setPassword('');
        setConfirmPassword('');
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Admin setup failed.');
      } finally {
        setIsSubmittingAuth(false);
      }
      return;
    }

    setIsSubmittingAuth(true);
    try {
      await onLoginAdmin(username, password);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid credentials.');
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const openAddFaqForm = () => {
    setEditingFaqId(null);
    setFormCategory(categories[0]?.name ?? 'Education');
    setFormQuestion('');
    setFormAnswer('');
    setIsAddingFaq(true);
  };

  const openEditFaqForm = (faq: FaqItem) => {
    setIsAddingFaq(false);
    setEditingFaqId(faq.id);
    setFormCategory(faq.category);
    setFormQuestion(faq.question);
    setFormAnswer(faq.answer);
  };

  const closeFaqForm = () => {
    setIsAddingFaq(false);
    setEditingFaqId(null);
    setFormQuestion('');
    setFormAnswer('');
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formQuestion.trim() || !formAnswer.trim()) {
      setFeedbackBanner({ type: 'error', message: 'Question and answer cannot be empty.' });
      return;
    }

    setIsSavingFaq(true);
    try {
      if (editingFaqId !== null) {
        await onUpdateFaq(editingFaqId, {
          category: formCategory,
          question: formQuestion.trim(),
          answer: formAnswer.trim(),
        });
        showSuccess(`Updated FAQ #${editingFaqId} and rebuilt TF-IDF index.`);
      } else {
        await onAddFaq({
          category: formCategory,
          question: formQuestion.trim(),
          answer: formAnswer.trim(),
        });
        showSuccess('Added new FAQ permanently and rebuilt TF-IDF index.');
      }
      closeFaqForm();
    } catch (err) {
      showError(err, 'Failed to save FAQ changes.');
    } finally {
      setIsSavingFaq(false);
    }
  };

  const handleConfirmDeleteFaq = async (id: number) => {
    try {
      await onDeleteFaq(id);
      setConfirmDeleteFaqId(null);
      if (editingFaqId === id) closeFaqForm();
      showSuccess(`Deleted FAQ #${id} permanently.`);
    } catch (err) {
      showError(err, 'Failed to delete FAQ.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setIsMutatingCategory(true);
    try {
      await onAddCategory(newCategoryName.trim());
      setNewCategoryName('');
      showSuccess('Category added permanently.');
    } catch (err) {
      showError(err, 'Could not add category.');
    } finally {
      setIsMutatingCategory(false);
    }
  };

  const handleConfirmRename = async (oldName: string) => {
    if (!renameValue.trim() || renameValue.trim() === oldName) {
      setRenamingCategory(null);
      return;
    }
    setIsMutatingCategory(true);
    try {
      await onRenameCategory(oldName, renameValue.trim());
      setRenamingCategory(null);
      showSuccess(`Renamed "${oldName}" to "${renameValue.trim()}".`);
    } catch (err) {
      showError(err, 'Could not rename category.');
    } finally {
      setIsMutatingCategory(false);
    }
  };

  const handleConfirmDeleteCategory = async (name: string) => {
    setIsMutatingCategory(true);
    try {
      await onDeleteCategory(name, reassignTarget || undefined);
      setDeletingCategory(null);
      setReassignTarget('');
      showSuccess(`Deleted category "${name}".`);
    } catch (err) {
      showError(err, 'Could not delete category.');
    } finally {
      setIsMutatingCategory(false);
    }
  };

  const openConvertUnanswered = (entry: UnansweredQuestionEntry) => {
    setConvertingUnansweredId(entry.id);
    setConvertCategory(categories[0]?.name ?? 'Education');
    setConvertQuestion(entry.question);
    setConvertAnswer('');
  };

  const handleConfirmConvertUnanswered = async (e: React.FormEvent, id: number) => {
    e.preventDefault();
    if (!convertQuestion.trim() || !convertAnswer.trim()) {
      setFeedbackBanner({
        type: 'error',
        message: 'Question and answer are required to convert into an FAQ.',
      });
      return;
    }
    setIsConvertingUnanswered(true);
    try {
      await onConvertUnanswered(id, {
        category: convertCategory,
        question: convertQuestion.trim(),
        answer: convertAnswer.trim(),
      });
      setConvertingUnansweredId(null);
      setConvertQuestion('');
      setConvertAnswer('');
      showSuccess('Converted unanswered question into a permanent FAQ and rebuilt TF-IDF index.');
    } catch (err) {
      showError(err, 'Failed to convert unanswered question.');
    } finally {
      setIsConvertingUnanswered(false);
    }
  };

  const handleConfirmDeleteUnanswered = async (id: number) => {
    try {
      await onDeleteUnanswered(id);
      setConfirmDeleteUnansweredId(null);
      if (convertingUnansweredId === id) setConvertingUnansweredId(null);
      showSuccess('Removed unanswered question entry.');
    } catch (err) {
      showError(err, 'Failed to delete unanswered question.');
    }
  };

  const handleToggleSupportStatus = async (entry: SupportRequestEntry) => {
    const nextStatus: SupportRequestStatus = entry.status === 'open' ? 'resolved' : 'open';
    setMutatingSupportId(entry.id);
    try {
      await onUpdateSupportStatus(entry.id, nextStatus);
      showSuccess(
        nextStatus === 'resolved'
          ? `Marked support ticket #${entry.id} as resolved.`
          : `Reopened support ticket #${entry.id}.`
      );
    } catch (err) {
      showError(err, 'Failed to update support ticket status.');
    } finally {
      setMutatingSupportId(null);
    }
  };

  const handleConfirmDeleteSupport = async (id: number) => {
    setMutatingSupportId(id);
    try {
      await onDeleteSupport(id);
      setConfirmDeleteSupportId(null);
      showSuccess(`Deleted support ticket #${id}.`);
    } catch (err) {
      showError(err, 'Failed to delete support ticket.');
    } finally {
      setMutatingSupportId(null);
    }
  };

  const isFirstRun = !adminStatus.configured;
  const totalFeedback = feedbackSummary?.total_feedback ?? 0;
  const openUnansweredCount = useMemo(
    () => unansweredQuestions.filter((u) => u.status === 'open').length,
    [unansweredQuestions]
  );
  const openSupportCount = useMemo(
    () => supportRequests.filter((r) => r.status === 'open').length,
    [supportRequests]
  );
  const filteredUnanswered = useMemo(() => {
    if (unansweredFilter === 'all') return unansweredQuestions;
    return unansweredQuestions.filter((u) => u.status === unansweredFilter);
  }, [unansweredQuestions, unansweredFilter]);
  const filteredSupport = useMemo(() => {
    if (supportFilter === 'all') return supportRequests;
    return supportRequests.filter((r) => r.status === supportFilter);
  }, [supportRequests, supportFilter]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-8 space-y-6">
      {/* Unified Manage FAQs Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-indigo-500/15 dark:border-indigo-400/15 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Manage FAQs
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Browse the live TF-IDF dataset or sign in to manage FAQs, categories, and user feedback.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="glass-card flex items-center gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setSectionMode('browse')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                sectionMode === 'browse'
                  ? 'glow-button text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Browse ({faqs.length})
            </button>
            <button
              type="button"
              onClick={() => setSectionMode('admin')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                sectionMode === 'admin'
                  ? 'glow-button text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {isAuthenticated ? (
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              Admin Dashboard
            </button>
          </div>

          {isAuthenticated && (
            <button
              type="button"
              onClick={() => void onLogoutAdmin()}
              className="glass-card inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-rose-500/50 hover:text-rose-600 dark:hover:text-rose-200 transition-colors whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          )}
        </div>
      </div>

      {/* Mode 1: Public FAQ Library */}
      {sectionMode === 'browse' && (
        <FaqKnowledgeBase
          faqs={faqs}
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={onSelectCategory}
          onAskInChat={onAskInChat}
        />
      )}

      {/* Mode 2: Authenticated Admin Panel */}
      {sectionMode === 'admin' && !isAuthenticated && (
        <div className="mx-auto max-w-md py-6">
          <div className="glass-card rounded-2xl p-6 sm:p-7 space-y-6">
            <div className="space-y-2">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/20 to-blue-500/20 dark:from-violet-600/30 dark:to-blue-500/30 border border-indigo-400/35 text-indigo-600 dark:text-indigo-200">
                <Lock className="h-5 w-5" />
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                {isFirstRun ? 'Set Up Admin Account' : 'Admin Sign In'}
              </h2>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {isFirstRun
                  ? 'Create administrator credentials once to unlock permanent FAQ editing, category management, and feedback review.'
                  : 'Sign in with your administrator credentials to manage FAQs, categories, and view user feedback ratings.'}
              </p>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-username"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Username
                </label>
                <input
                  id="admin-username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0A1024]/85 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  autoComplete={isFirstRun ? 'new-password' : 'current-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isFirstRun ? 'Minimum 8 characters' : 'Enter admin password'}
                  className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0A1024]/85 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none"
                />
              </div>

              {isFirstRun && (
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="admin-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0A1024]/85 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none"
                  />
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/35 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200"
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmittingAuth}
                className="glow-button w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {isSubmittingAuth
                  ? isFirstRun
                    ? 'Creating Admin Account...'
                    : 'Signing In...'
                  : isFirstRun
                    ? 'Create Admin Account & Unlock'
                    : 'Sign In to Admin Dashboard'}
              </button>
            </form>
          </div>
        </div>
      )}

      {sectionMode === 'admin' && isAuthenticated && (
        <div className="space-y-5">
          {/* Sub-tabs: FAQs | Categories | User Feedback */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              <span>Signed in as {adminStatus.username ?? 'admin'}</span>
            </div>

            <div className="glass-card flex flex-wrap items-center gap-1 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setActiveTab('faqs')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'faqs'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                FAQs ({faqs.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('categories')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'categories'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Categories ({categories.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('unanswered');
                  void onRefreshUnanswered();
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'unanswered'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Unanswered ({openUnansweredCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('support');
                  void onRefreshSupport();
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'support'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LifeBuoy className="h-3.5 w-3.5" />
                Support ({openSupportCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('feedback');
                  void onRefreshFeedback();
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'feedback'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                Feedback ({totalFeedback})
              </button>
            </div>
          </div>

          {feedbackBanner && (
            <div
              role="status"
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                feedbackBanner.type === 'success'
                  ? 'border-emerald-500/35 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                  : 'border-rose-500/35 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200'
              }`}
            >
              <span>{feedbackBanner.message}</span>
              <button
                type="button"
                onClick={() => setFeedbackBanner(null)}
                className="opacity-70 hover:opacity-100"
                aria-label="Dismiss message"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* TAB 1: FAQs */}
          {activeTab === 'faqs' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search FAQs to edit or delete..."
                    className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0A1024]/80 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none"
                  />
                </div>

                <select
                  aria-label="Filter FAQs by category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0A1024]/85 px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-200 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none"
                >
                  <option value="All">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.name} value={cat.name}>
                      {cat.name} ({cat.count})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={openAddFaqForm}
                  className="glow-button inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add New FAQ
                </button>
              </div>

              {(isAddingFaq || editingFaqId !== null) && (
                <form
                  onSubmit={handleSaveFaq}
                  className="glass-card rounded-2xl border-indigo-500/40 dark:border-blue-400/40 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {editingFaqId !== null ? `Edit FAQ #${editingFaqId}` : 'Create New FAQ'}
                    </h3>
                    <button
                      type="button"
                      onClick={closeFaqForm}
                      className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      aria-label="Close form"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="admin-faq-category"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                      >
                        Category
                      </label>
                      <select
                        id="admin-faq-category"
                        value={formCategory}
                        onChange={(e) => setFormCategory(e.target.value)}
                        className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0A1024]/90 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none"
                      >
                        {categories.map((cat) => (
                          <option key={cat.name} value={cat.name}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="admin-faq-question"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                      >
                        Question
                      </label>
                      <input
                        id="admin-faq-question"
                        type="text"
                        required
                        value={formQuestion}
                        onChange={(e) => setFormQuestion(e.target.value)}
                        placeholder="Enter the FAQ question..."
                        className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0A1024]/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-faq-answer"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Answer
                    </label>
                    <textarea
                      id="admin-faq-answer"
                      rows={3}
                      required
                      value={formAnswer}
                      onChange={(e) => setFormAnswer(e.target.value)}
                      placeholder="Enter a clear, accurate answer..."
                      className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0A1024]/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none resize-y"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={closeFaqForm}
                      className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingFaq}
                      className="glow-button rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {isSavingFaq
                        ? 'Saving...'
                        : editingFaqId !== null
                          ? 'Save Changes'
                          : 'Add FAQ'}
                    </button>
                  </div>
                </form>
              )}

              <div className="glass-card divide-y divide-indigo-500/12 dark:divide-indigo-400/12 rounded-2xl overflow-hidden">
                {filteredFaqs.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No FAQs match your search filter.
                  </div>
                ) : (
                  filteredFaqs.map((faq) => (
                    <div
                      key={faq.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-indigo-500/5 dark:hover:bg-indigo-500/8 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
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
                        <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300/90">
                          {faq.answer}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-start">
                        {confirmDeleteFaqId === faq.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleConfirmDeleteFaq(faq.id)}
                              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 whitespace-nowrap"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFaqId(null)}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditFaqForm(faq)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0A1024]/80 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500/55 dark:hover:border-blue-400/55 hover:text-slate-950 dark:hover:text-white whitespace-nowrap"
                            >
                              <Edit3 className="h-3.5 w-3.5 text-indigo-600 dark:text-blue-400" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFaqId(faq.id)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0A1024]/80 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-300 whitespace-nowrap"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Categories */}
          {activeTab === 'categories' && (
            <div className="space-y-5">
              <form
                onSubmit={handleCreateCategory}
                className="glass-card flex flex-col sm:flex-row items-stretch sm:items-center gap-3 rounded-2xl p-4"
              >
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="New category name (e.g., Career Guidance, Cloud Security)"
                  className="flex-1 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0A1024]/85 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500/60 dark:focus:border-blue-400/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newCategoryName.trim() || isMutatingCategory}
                  className="glow-button inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  Add Category
                </button>
              </form>

              <div className="glass-card divide-y divide-indigo-500/12 dark:divide-indigo-400/12 rounded-2xl overflow-hidden">
                {categories.map((cat) => {
                  const otherCategories = categories.filter((c) => c.name !== cat.name);
                  const isRenaming = renamingCategory === cat.name;
                  const isDeleting = deletingCategory === cat.name;

                  return (
                    <div
                      key={cat.name}
                      className="p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center justify-between"
                    >
                      {isRenaming ? (
                        <div className="flex flex-1 items-center gap-2">
                          <input
                            type="text"
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            className="flex-1 max-w-xs rounded-lg border border-indigo-500/60 dark:border-blue-400/60 bg-white dark:bg-[#0A1024] px-3 py-1.5 text-sm text-slate-900 dark:text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={isMutatingCategory}
                            onClick={() => void handleConfirmRename(cat.name)}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingCategory(null)}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div>
                          <div className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                            {cat.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            {cat.count} {cat.count === 1 ? 'FAQ' : 'FAQs'} assigned
                          </div>
                        </div>
                      )}

                      {isDeleting ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {cat.count > 0 && otherCategories.length > 0 && (
                            <select
                              aria-label="Reassign FAQs to category"
                              value={reassignTarget}
                              onChange={(e) => setReassignTarget(e.target.value)}
                              className="rounded-lg border border-indigo-500/25 dark:border-indigo-400/25 bg-white dark:bg-[#0A1024] px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                            >
                              <option value="">Reassign {cat.count} FAQs to...</option>
                              {otherCategories.map((opt) => (
                                <option key={opt.name} value={opt.name}>
                                  {opt.name}
                                </option>
                              ))}
                            </select>
                          )}
                          <button
                            type="button"
                            disabled={isMutatingCategory || (cat.count > 0 && !reassignTarget)}
                            onClick={() => void handleConfirmDeleteCategory(cat.name)}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-40 whitespace-nowrap"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingCategory(null);
                              setReassignTarget('');
                            }}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        !isRenaming && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingCategory(cat.name);
                                setRenameValue(cat.name);
                                setDeletingCategory(null);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0A1024]/80 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500/55 dark:hover:border-blue-400/55 hover:text-slate-950 dark:hover:text-white"
                            >
                              <Edit3 className="h-3.5 w-3.5 text-indigo-600 dark:text-blue-400" />
                              Rename
                            </button>
                            <button
                              type="button"
                              disabled={categories.length <= 1}
                              onClick={() => {
                                setDeletingCategory(cat.name);
                                setReassignTarget(otherCategories[0]?.name ?? '');
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0A1024]/80 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-300 disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: User Feedback Summary & Ratings */}
          {activeTab === 'feedback' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Response Feedback Summary
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Like/Dislike ratings and optional user comments stored in SQLite.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshFeedback()}
                  className="glass-card glass-card-hover inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoadingFeedback ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {/* Feedback KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="glass-card rounded-2xl p-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Total Ratings</span>
                    <MessageSquareText className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {feedbackSummary?.total_feedback ?? 0}
                  </div>
                </div>

                <div className="glass-card rounded-2xl p-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Positive (Likes)</span>
                    <ThumbsUp className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-300 tabular-nums">
                    {feedbackSummary?.positive_count ?? 0}
                  </div>
                </div>

                <div className="glass-card rounded-2xl p-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Negative (Dislikes)</span>
                    <ThumbsDown className="h-4 w-4 text-rose-500 dark:text-rose-400" />
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-rose-600 dark:text-rose-300 tabular-nums">
                    {feedbackSummary?.negative_count ?? 0}
                  </div>
                </div>

                <div className="glass-card rounded-2xl p-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Helpfulness Rate</span>
                    <ShieldCheck className="h-4 w-4 text-sky-500 dark:text-sky-400" />
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-sky-600 dark:text-sky-300 tabular-nums">
                    {(feedbackSummary?.total_feedback ?? 0) > 0
                      ? `${feedbackSummary?.positive_rate ?? 0}%`
                      : '—'}
                  </div>
                </div>
              </div>

              {/* Recent Feedback Entries */}
              <div className="glass-card rounded-2xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-indigo-500/12 dark:border-indigo-400/12">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Recent Feedback & User Comments
                  </h3>
                </div>

                {!feedbackSummary || feedbackSummary.recent_feedback.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No feedback ratings submitted yet. Users can rate any chatbot answer using the
                    Like and Dislike buttons.
                  </div>
                ) : (
                  <div className="divide-y divide-indigo-500/10 dark:divide-indigo-400/10">
                    {feedbackSummary.recent_feedback.map((entry) => {
                      const isPositive = entry.rating === 'like';
                      return (
                        <div key={entry.id} className="p-4 sm:p-5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                isPositive
                                  ? 'text-emerald-600 dark:text-emerald-300'
                                  : 'text-rose-600 dark:text-rose-300'
                              }`}
                            >
                              {isPositive ? (
                                <ThumbsUp className="h-3.5 w-3.5" />
                              ) : (
                                <ThumbsDown className="h-3.5 w-3.5" />
                              )}
                              {isPositive ? 'Helpful' : 'Not Helpful'}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                              {formatFeedbackDate(entry.created_at)}
                            </span>
                          </div>

                          <div className="text-sm font-medium text-slate-900 dark:text-white">
                            Q: {entry.question}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                            A: {entry.answer}
                          </p>

                          {entry.comment && (
                            <div className="rounded-xl border border-indigo-500/15 dark:border-indigo-400/15 bg-indigo-50/60 dark:bg-[#0A1024]/75 px-3 py-2 text-xs text-slate-700 dark:text-slate-200">
                              <span className="font-semibold text-indigo-600 dark:text-indigo-300">
                                Comment:
                              </span>{' '}
                              {entry.comment}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: Unanswered Question Tracker */}
          {activeTab === 'unanswered' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Unanswered Question Tracker
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Questions scoring below the similarity threshold are logged automatically.
                    Convert any question directly into a new FAQ.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="glass-card flex items-center gap-1 rounded-xl p-1">
                    {(['open', 'converted', 'all'] as const).map((statusOpt) => (
                      <button
                        key={statusOpt}
                        type="button"
                        onClick={() => setUnansweredFilter(statusOpt)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                          unansweredFilter === statusOpt
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {statusOpt}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void onRefreshUnanswered()}
                    className="glass-card glass-card-hover inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isLoadingUnanswered ? 'animate-spin' : ''}`}
                    />
                    Refresh
                  </button>
                </div>
              </div>

              <div className="glass-card rounded-2xl overflow-hidden">
                {filteredUnanswered.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    {unansweredFilter === 'open'
                      ? 'No open unanswered questions right now. All user queries matched the FAQ dataset.'
                      : 'No unanswered question records found for this filter.'}
                  </div>
                ) : (
                  <div className="divide-y divide-indigo-500/12 dark:divide-indigo-400/12">
                    {filteredUnanswered.map((item) => {
                      const isConverting = convertingUnansweredId === item.id;
                      const isConverted = item.status === 'converted';
                      return (
                        <div key={item.id} className="p-4 sm:p-5 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span
                                  className={`inline-flex items-center gap-1 font-semibold ${
                                    isConverted
                                      ? 'text-emerald-600 dark:text-emerald-300'
                                      : 'text-amber-600 dark:text-amber-300'
                                  }`}
                                >
                                  {isConverted ? (
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                  ) : (
                                    <AlertCircle className="h-3.5 w-3.5" />
                                  )}
                                  {isConverted
                                    ? `Converted to FAQ #${item.converted_faq_id ?? ''}`
                                    : 'Needs FAQ'}
                                </span>
                                <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                                  ·
                                </span>
                                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                  Asked {item.occurrences} {item.occurrences === 1 ? 'time' : 'times'}
                                </span>
                                <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                                  ·
                                </span>
                                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                  Best match {Math.round(item.best_similarity * 100)}%
                                </span>
                                <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                                  ·
                                </span>
                                <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                                  {formatFeedbackDate(item.last_asked_at)}
                                </span>
                              </div>
                              <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                                {item.question}
                              </h3>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 self-start">
                              {!isConverted && !isConverting && (
                                <button
                                  type="button"
                                  onClick={() => openConvertUnanswered(item)}
                                  className="glow-button inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                                >
                                  <Sparkles className="h-3.5 w-3.5" />
                                  Convert to FAQ
                                </button>
                              )}

                              {confirmDeleteUnansweredId === item.id ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleConfirmDeleteUnanswered(item.id)}
                                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 whitespace-nowrap"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUnansweredId(null)}
                                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUnansweredId(item.id)}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0A1024]/80 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-300 whitespace-nowrap"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>

                          {isConverting && (
                            <form
                              onSubmit={(e) => void handleConfirmConvertUnanswered(e, item.id)}
                              className="rounded-xl border border-indigo-500/35 dark:border-blue-400/35 bg-indigo-50/50 dark:bg-[#0A1024]/85 p-4 space-y-3"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-display text-xs font-semibold text-indigo-700 dark:text-indigo-200">
                                  Convert Question into Permanent FAQ
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setConvertingUnansweredId(null)}
                                  className="text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                  aria-label="Cancel conversion"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                                    Category
                                  </label>
                                  <select
                                    value={convertCategory}
                                    onChange={(e) => setConvertCategory(e.target.value)}
                                    className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0D1530] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                                  >
                                    {categories.map((cat) => (
                                      <option key={cat.name} value={cat.name}>
                                        {cat.name}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                                    FAQ Question
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    value={convertQuestion}
                                    onChange={(e) => setConvertQuestion(e.target.value)}
                                    className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0D1530] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                                  FAQ Answer
                                </label>
                                <textarea
                                  rows={3}
                                  required
                                  value={convertAnswer}
                                  onChange={(e) => setConvertAnswer(e.target.value)}
                                  placeholder="Write a clear, accurate answer to store in backend/faqs.json..."
                                  className="w-full rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white dark:bg-[#0D1530] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none resize-y"
                                />
                              </div>

                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setConvertingUnansweredId(null)}
                                  className="rounded-lg px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  disabled={isConvertingUnanswered}
                                  className="glow-button rounded-xl px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                                >
                                  {isConvertingUnanswered ? 'Saving FAQ...' : 'Save as New FAQ'}
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: Support Requests */}
          {activeTab === 'support' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Contact Support Requests
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Review, resolve, or remove questions submitted through the Contact Support form.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="glass-card flex items-center gap-1 rounded-xl p-1">
                    {(['open', 'resolved', 'all'] as const).map((statusOpt) => (
                      <button
                        key={statusOpt}
                        type="button"
                        onClick={() => setSupportFilter(statusOpt)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                          supportFilter === statusOpt
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {statusOpt}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void onRefreshSupport()}
                    className="glass-card glass-card-hover inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isLoadingSupport ? 'animate-spin' : ''}`}
                    />
                    Refresh
                  </button>
                </div>
              </div>

              <div className="glass-card rounded-2xl overflow-hidden">
                {filteredSupport.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    {supportFilter === 'open'
                      ? 'No open support requests right now.'
                      : 'No support requests match this filter.'}
                  </div>
                ) : (
                  <div className="divide-y divide-indigo-500/12 dark:divide-indigo-400/12">
                    {filteredSupport.map((ticket) => {
                      const isResolved = ticket.status === 'resolved';
                      const isBusy = mutatingSupportId === ticket.id;
                      return (
                        <div
                          key={ticket.id}
                          className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                        >
                          <div className="min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                                Ticket #{ticket.id}
                              </span>
                              <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                                ·
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 font-semibold ${
                                  isResolved
                                    ? 'text-emerald-600 dark:text-emerald-300'
                                    : 'text-indigo-600 dark:text-blue-300'
                                }`}
                              >
                                {isResolved ? (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                ) : (
                                  <AlertCircle className="h-3.5 w-3.5" />
                                )}
                                {isResolved ? 'Resolved' : 'Open'}
                              </span>
                              <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                                {formatFeedbackDate(ticket.created_at)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {ticket.name}
                              </span>
                              <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-300">
                                <Mail className="h-3 w-3" />
                                {ticket.email}
                              </span>
                            </div>

                            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                              {ticket.question}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-start">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleSupportStatus(ticket)}
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                                isResolved
                                  ? 'border-indigo-500/25 bg-white/85 dark:bg-[#0A1024]/80 text-slate-700 dark:text-slate-200 hover:border-indigo-500/55'
                                  : 'border-emerald-500/35 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-950/60'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                              {isResolved ? 'Reopen' : 'Mark Resolved'}
                            </button>

                            {confirmDeleteSupportId === ticket.id ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleConfirmDeleteSupport(ticket.id)}
                                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 whitespace-nowrap"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSupportId(null)}
                                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteSupportId(ticket.id)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0A1024]/80 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-300 whitespace-nowrap"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
