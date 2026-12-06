import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileDown,
  FileText,
  Globe,
  Loader2,
  Menu,
  Mic,
  MicOff,
  Moon,
  PanelRight,
  Plus,
  SendHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { ChatHistoryView } from './components/ChatHistoryView';
import { ChatMessageBubble } from './components/ChatMessageBubble';
import { ContactSupportView } from './components/ContactSupportView';
import { FaqSearchView } from './components/FaqSearchView';
import { OverviewDashboard } from './components/OverviewDashboard';
import { RightInfoPanel } from './components/RightInfoPanel';
import { SettingsView } from './components/SettingsView';
import { type AppView, SidebarDashboard } from './components/SidebarDashboard';
import { TypingIndicator } from './components/TypingIndicator';
import { WelcomeScreen } from './components/WelcomeScreen';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { useTheme } from './hooks/useTheme';
import { DEFAULT_PERSONALITY, isValidPersonality } from './nlp/personality';
import {
  addCategory,
  addFaqEntry,
  askChatbot,
  clearAllChatHistory,
  convertUnansweredToFaq,
  deleteCategory,
  deleteConversationById,
  deleteFaqEntry,
  deleteSupportRequest,
  deleteUnansweredQuestion,
  fetchAdminStatus,
  fetchAnalytics,
  fetchChatHistory,
  fetchConversationById,
  fetchFaqs,
  fetchFeedbackSummary,
  fetchHealth,
  fetchPopularFaqs,
  fetchRelatedSuggestions,
  fetchSupportRequests,
  fetchUnansweredQuestions,
  loginAdmin,
  logoutAdmin,
  type RelatedSuggestionItem,
  renameCategory,
  resetAnalytics,
  setupAdminAccount,
  submitFeedback,
  submitSupportRequest,
  updateFaqEntry,
  updateSupportRequestStatus,
} from './services/chatApi';
import type {
  AdminStatus,
  AnalyticsSummary,
  CategoryCount,
  ChatbotPersonality,
  ChatMessage,
  ConversationSummary,
  FaqItem,
  FeedbackRating,
  FeedbackSummary,
  PopularFaqItem,
  SupportedLanguage,
  SupportRequestEntry,
  SupportRequestStatus,
  UnansweredQuestionEntry,
} from './types/chat';
import { exportChatAsPdf, exportChatAsTxt } from './utils/exportChat';
import { LANGUAGE_LIST, LANGUAGE_OPTIONS } from './utils/languages';

const PERSONALITY_STORAGE_KEY = 'novafaq-personality';

function readStoredPersonality(): ChatbotPersonality {
  try {
    const saved = window.localStorage.getItem(PERSONALITY_STORAGE_KEY);
    if (isValidPersonality(saved)) return saved;
  } catch {
    // Ignore storage restriction
  }
  return DEFAULT_PERSONALITY;
}

function createWelcomeMessage(totalFaqs: number, language: SupportedLanguage): ChatMessage {
  return {
    id: `welcome-greeting-${language}`,
    sender: 'bot',
    text: LANGUAGE_OPTIONS[language].welcomeGreeting(totalFaqs),
    timestamp: new Date().toISOString(),
    language,
    isWelcome: true,
  };
}

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  chat: 'AI FAQ Chatbot',
  search: 'FAQ Search',
  history: 'Chat History',
  manage: 'Manage FAQs',
  analytics: 'Analytics',
  support: 'Contact Support',
  settings: 'Settings',
};

const PERSONALITY_SHORT_OPTIONS: Array<{ id: ChatbotPersonality; label: string }> = [
  { id: 'friendly', label: 'Friendly' },
  { id: 'professional', label: 'Professional' },
  { id: 'simple', label: 'Simple' },
];

export default function App() {
  const { theme, setTheme, toggleTheme } = useTheme();

  const [activeView, setActiveView] = useState<AppView>('chat');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(false);

  // Multilingual, Personality & Threshold state
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [personality, setPersonalityState] = useState<ChatbotPersonality>(readStoredPersonality);
  const [threshold, setThreshold] = useState<number>(0.2);

  const setPersonality = useCallback((next: ChatbotPersonality) => {
    setPersonalityState(next);
    try {
      window.localStorage.setItem(PERSONALITY_STORAGE_KEY, next);
    } catch {
      // Ignore storage restriction
    }
  }, []);

  // Backend data state
  const [isOnline, setIsOnline] = useState(true);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [categories, setCategories] = useState<CategoryCount[]>([]);
  const [popularFaqs, setPopularFaqs] = useState<PopularFaqItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);

  // Persistent Chat History state
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeConversationTitle, setActiveConversationTitle] = useState<string | undefined>(
    undefined
  );

  // Admin auth, feedback, unanswered & support state (Bearer token strictly in JS memory)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminStatus>({
    configured: false,
    authenticated: false,
    username: null,
    using_env_password: false,
  });
  const [feedbackSummary, setFeedbackSummary] = useState<FeedbackSummary | null>(null);
  const [isLoadingFeedback, setIsLoadingFeedback] = useState(false);
  const [unansweredQuestions, setUnansweredQuestions] = useState<UnansweredQuestionEntry[]>([]);
  const [isLoadingUnanswered, setIsLoadingUnanswered] = useState(false);
  const [supportRequests, setSupportRequests] = useState<SupportRequestEntry[]>([]);
  const [isLoadingSupport, setIsLoadingSupport] = useState(false);

  // Support escalation prefill state
  const [supportPrefillQuestion, setSupportPrefillQuestion] = useState('');
  const [supportFormKey, setSupportFormKey] = useState(0);

  // Chat & live smart suggestions state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [liveSuggestions, setLiveSuggestions] = useState<RelatedSuggestionItem[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Export menu & toast notification state
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const {
    isSupported: isVoiceSupported,
    isListening,
    voiceError,
    clearVoiceError,
    startListening,
    stopListening,
  } = useSpeechRecognition({
    language,
    onTranscriptChange: (transcript) => {
      setInputValue(transcript);
      inputRef.current?.focus();
    },
  });

  // Close export dropdown on outside click
  useEffect(() => {
    if (!isExportMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isExportMenuOpen]);

  const refreshFaqsAndAnalytics = useCallback(async () => {
    setIsLoadingAnalytics(true);
    try {
      const [faqPayload, analyticsPayload, popularPayload] = await Promise.all([
        fetchFaqs(),
        fetchAnalytics(),
        fetchPopularFaqs(10).catch(() => ({ faqs: [], total: 0 })),
      ]);
      setFaqs(faqPayload.faqs);
      setCategories(faqPayload.categories);
      setAnalytics(analyticsPayload);
      setPopularFaqs(popularPayload.faqs);
    } catch {
      // Handled via health indicator
    } finally {
      setIsLoadingAnalytics(false);
    }
  }, []);

  const refreshHistory = useCallback(async (searchQuery?: string) => {
    setIsLoadingHistory(true);
    try {
      const payload = await fetchChatHistory(searchQuery);
      setConversations(payload.conversations);
    } catch {
      // Non-blocking
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  const refreshFeedbackSummary = useCallback(
    async (tokenOverride?: string | null) => {
      const tokenToUse = tokenOverride ?? adminToken;
      if (!tokenToUse) return;
      setIsLoadingFeedback(true);
      try {
        const summary = await fetchFeedbackSummary(tokenToUse);
        setFeedbackSummary(summary);
      } catch {
        // Ignore if token expired
      } finally {
        setIsLoadingFeedback(false);
      }
    },
    [adminToken]
  );

  const refreshUnansweredQuestions = useCallback(
    async (tokenOverride?: string | null) => {
      const tokenToUse = tokenOverride ?? adminToken;
      if (!tokenToUse) return;
      setIsLoadingUnanswered(true);
      try {
        const payload = await fetchUnansweredQuestions(tokenToUse, 'all');
        setUnansweredQuestions(payload.unanswered);
      } catch {
        // Ignore if token expired
      } finally {
        setIsLoadingUnanswered(false);
      }
    },
    [adminToken]
  );

  const refreshSupportRequests = useCallback(
    async (tokenOverride?: string | null) => {
      const tokenToUse = tokenOverride ?? adminToken;
      if (!tokenToUse) return;
      setIsLoadingSupport(true);
      try {
        const payload = await fetchSupportRequests(tokenToUse, 'all');
        setSupportRequests(payload.requests);
      } catch {
        // Ignore if token expired
      } finally {
        setIsLoadingSupport(false);
      }
    },
    [adminToken]
  );

  const loadInitialData = useCallback(async () => {
    try {
      const [health, faqPayload, analyticsPayload, status, historyPayload, popularPayload] =
        await Promise.all([
          fetchHealth(),
          fetchFaqs(),
          fetchAnalytics(),
          fetchAdminStatus(null),
          fetchChatHistory().catch(() => ({ conversations: [], total: 0 })),
          fetchPopularFaqs(10).catch(() => ({ faqs: [], total: 0 })),
        ]);
      setIsOnline(health.status === 'online');
      setFaqs(faqPayload.faqs);
      setCategories(faqPayload.categories);
      setAnalytics(analyticsPayload);
      setAdminStatus(status);
      setConversations(historyPayload.conversations);
      setPopularFaqs(popularPayload.faqs);
    } catch {
      setIsOnline(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  // Debounced live Smart FAQ Suggestions while typing in Chatbot
  useEffect(() => {
    const trimmed = inputValue.trim();
    if (activeView !== 'chat' || isTyping || trimmed.length < 3) {
      setLiveSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void fetchRelatedSuggestions(trimmed)
        .then((payload) => {
          if (!cancelled) {
            setLiveSuggestions(payload.suggestions.slice(0, 3));
          }
        })
        .catch(() => {
          if (!cancelled) setLiveSuggestions([]);
        });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [inputValue, activeView, isTyping]);

  useEffect(() => {
    if (activeView === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (activeView === 'analytics' || activeView === 'dashboard' || activeView === 'search') {
      void refreshFaqsAndAnalytics();
    } else if (activeView === 'history') {
      void refreshHistory();
    } else if (activeView === 'manage' || activeView === 'settings') {
      void fetchAdminStatus(adminToken)
        .then(setAdminStatus)
        .catch(() => undefined);
      if (adminToken) {
        void refreshFeedbackSummary(adminToken);
        void refreshUnansweredQuestions(adminToken);
        void refreshSupportRequests(adminToken);
      }
    }
  }, [
    messages,
    isTyping,
    activeView,
    adminToken,
    refreshFaqsAndAnalytics,
    refreshHistory,
    refreshFeedbackSummary,
    refreshUnansweredQuestions,
    refreshSupportRequests,
  ]);

  const latestBotMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender === 'bot' && !messages[i].isWelcome) {
        return messages[i];
      }
    }
    return null;
  }, [messages]);

  const popularQuestions = useMemo(() => {
    if (!analytics?.frequent_questions) return [];
    return analytics.frequent_questions
      .filter((item) => item.matched)
      .map((item) => item.question);
  }, [analytics]);

  const handleSendMessage = async (rawText?: string, overrideLang?: SupportedLanguage) => {
    const text = (rawText ?? inputValue).trim();
    if (!text || isTyping) return;

    if (isListening) {
      stopListening();
    }
    clearVoiceError();
    setErrorBanner(null);
    setActiveView('chat');
    setInputValue('');
    setLiveSuggestions([]);

    const activeLang = overrideLang ?? language;
    const now = new Date().toISOString();
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sender: 'user',
      text,
      timestamp: now,
      language: activeLang,
    };

    const currentConvId = activeConversationId;
    if (!currentConvId) {
      setActiveConversationTitle(text.length > 72 ? `${text.slice(0, 69)}...` : text);
    }

    setMessages((prev) => {
      if (prev.length === 0) {
        return [createWelcomeMessage(faqs.length || 36, activeLang), userMessage];
      }
      return [...prev, userMessage];
    });

    setIsTyping(true);

    const startedAt = Date.now();
    try {
      const response = await askChatbot(text, threshold, activeLang, currentConvId, personality);
      const elapsed = Date.now() - startedAt;
      if (elapsed < 380) {
        await new Promise((resolve) => window.setTimeout(resolve, 380 - elapsed));
      }

      if (response.conversation_id) {
        setActiveConversationId(response.conversation_id);
      }

      const botMessage: ChatMessage = {
        id: response.message_id || `bot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        conversationId: response.conversation_id,
        sender: 'bot',
        text: response.answer,
        timestamp: response.timestamp || new Date().toISOString(),
        language: response.language,
        personality: response.personality ?? personality,
        matched: response.matched,
        faqId: response.faq_id,
        matchedQuestion: response.matched_question,
        category: response.category,
        similarity: response.similarity,
        confidenceLevel: response.confidence_level,
        threshold: response.threshold,
        translatedQuery: response.translated_query,
        englishAnswer: response.english_answer,
        processedTokens: response.processed_tokens,
        relatedQuestions: response.related_questions ?? [],
      };

      setIsOnline(true);
      setMessages((prev) => [...prev, botMessage]);
      void fetchAnalytics().then(setAnalytics).catch(() => undefined);
      void fetchPopularFaqs(10)
        .then((payload) => setPopularFaqs(payload.faqs))
        .catch(() => undefined);
      void fetchChatHistory()
        .then((payload) => setConversations(payload.conversations))
        .catch(() => undefined);
      if (adminToken && !response.matched) {
        void refreshUnansweredQuestions(adminToken);
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Could not reach the FAQ backend. Please try again.'
      );
    } finally {
      setIsTyping(false);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  };

  const handleSubmitFeedback = async (
    botMessage: ChatMessage,
    rating: FeedbackRating,
    comment: string
  ) => {
    // Locate the preceding user question for this bot response
    const msgIndex = messages.findIndex((m) => m.id === botMessage.id);
    let userQuestion = botMessage.matchedQuestion ?? '';
    if (msgIndex > 0) {
      for (let i = msgIndex - 1; i >= 0; i--) {
        if (messages[i].sender === 'user') {
          userQuestion = messages[i].text;
          break;
        }
      }
    }

    const result = await submitFeedback({
      message_id: botMessage.id,
      conversation_id: botMessage.conversationId ?? activeConversationId,
      faq_id: botMessage.faqId ?? null,
      question: userQuestion || 'User question',
      answer: botMessage.text,
      rating,
      comment: comment.trim() || undefined,
    });

    setMessages((prev) =>
      prev.map((m) =>
        m.id === botMessage.id
          ? {
              ...m,
              feedback: {
                rating: result.feedback.rating,
                comment: result.feedback.comment ?? '',
              },
            }
          : m
      )
    );

    if (adminToken) {
      void refreshFeedbackSummary(adminToken);
    }
  };

  const handleClearChat = () => {
    setMessages([]);
    setActiveConversationId(null);
    setActiveConversationTitle(undefined);
    setErrorBanner(null);
    clearVoiceError();
    setInputValue('');
    setIsExportMenuOpen(false);
    inputRef.current?.focus();
  };

  // --- Chat History Handlers ---
  const handleReopenConversation = async (id: string) => {
    const detail = await fetchConversationById(id);
    setActiveConversationId(detail.id);
    setActiveConversationTitle(detail.title);
    setLanguage(detail.language);

    const restoredMessages: ChatMessage[] = detail.messages.map((m) => ({
      id: m.id,
      conversationId: detail.id,
      sender: m.sender,
      text: m.text,
      timestamp: m.timestamp,
      language: m.language,
      matched: m.matched,
      faqId: m.faqId,
      matchedQuestion: m.matchedQuestion,
      category: m.category,
      similarity: m.similarity,
      confidenceLevel: m.confidenceLevel,
      threshold: m.threshold,
      translatedQuery: m.translatedQuery,
      englishAnswer: m.englishAnswer,
      processedTokens: m.processedTokens,
      relatedQuestions: m.relatedQuestions,
      feedback: m.feedback,
    }));

    setMessages(restoredMessages);
    setErrorBanner(null);
    setActiveView('chat');
  };

  const handleDeleteConversation = async (id: string) => {
    await deleteConversationById(id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setMessages([]);
      setActiveConversationId(null);
      setActiveConversationTitle(undefined);
    }
  };

  const handleClearAllHistory = async () => {
    await clearAllChatHistory();
    setConversations([]);
    setMessages([]);
    setActiveConversationId(null);
    setActiveConversationTitle(undefined);
  };

  // --- Export Chat Handlers ---
  const showExportNotification = (filename: string) => {
    setExportToast(`Exported ${filename}`);
    window.setTimeout(() => setExportToast(null), 4000);
  };

  const handleExportTxt = () => {
    setIsExportMenuOpen(false);
    const filename = exportChatAsTxt(messages, activeConversationTitle);
    showExportNotification(filename);
  };

  const handleExportPdf = () => {
    setIsExportMenuOpen(false);
    const filename = exportChatAsPdf(messages, activeConversationTitle);
    showExportNotification(filename);
  };

  // --- Admin Auth & CRUD Handlers ---
  const handleSetupAdmin = async (username: string, password: string) => {
    const result = await setupAdminAccount(username, password);
    setAdminToken(result.token);
    setAdminStatus({
      configured: true,
      authenticated: true,
      username: result.username,
      using_env_password: false,
    });
    void refreshFeedbackSummary(result.token);
    void refreshUnansweredQuestions(result.token);
    void refreshSupportRequests(result.token);
  };

  const handleLoginAdmin = async (username: string, password: string) => {
    const result = await loginAdmin(username, password);
    setAdminToken(result.token);
    setAdminStatus((prev) => ({
      ...prev,
      configured: true,
      authenticated: true,
      username: result.username,
    }));
    void refreshFeedbackSummary(result.token);
    void refreshUnansweredQuestions(result.token);
    void refreshSupportRequests(result.token);
  };

  const handleLogoutAdmin = async () => {
    if (adminToken) {
      await logoutAdmin(adminToken).catch(() => undefined);
    }
    setAdminToken(null);
    setFeedbackSummary(null);
    setUnansweredQuestions([]);
    setSupportRequests([]);
    setAdminStatus((prev) => ({
      ...prev,
      authenticated: false,
      username: null,
    }));
  };

  const requireToken = (): string => {
    if (!adminToken) {
      throw new Error('Your admin session expired. Please sign in again.');
    }
    return adminToken;
  };

  const handleAddFaq = async (entry: { category: string; question: string; answer: string }) => {
    await addFaqEntry(requireToken(), entry);
    await refreshFaqsAndAnalytics();
  };

  const handleUpdateFaq = async (
    id: number,
    entry: { category: string; question: string; answer: string }
  ) => {
    await updateFaqEntry(requireToken(), id, entry);
    await refreshFaqsAndAnalytics();
  };

  const handleDeleteFaq = async (id: number) => {
    await deleteFaqEntry(requireToken(), id);
    await refreshFaqsAndAnalytics();
  };

  const handleAddCategory = async (name: string) => {
    await addCategory(requireToken(), name);
    await refreshFaqsAndAnalytics();
  };

  const handleRenameCategory = async (oldName: string, newName: string) => {
    await renameCategory(requireToken(), oldName, newName);
    await refreshFaqsAndAnalytics();
  };

  const handleDeleteCategory = async (name: string, reassignTo?: string) => {
    await deleteCategory(requireToken(), name, reassignTo);
    await refreshFaqsAndAnalytics();
  };

  const handleConvertUnanswered = async (
    id: number,
    entry: { category: string; question: string; answer: string }
  ) => {
    await convertUnansweredToFaq(requireToken(), id, entry);
    await Promise.all([refreshFaqsAndAnalytics(), refreshUnansweredQuestions()]);
  };

  const handleDeleteUnanswered = async (id: number) => {
    await deleteUnansweredQuestion(requireToken(), id);
    setUnansweredQuestions((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateSupportStatus = async (id: number, status: SupportRequestStatus) => {
    const result = await updateSupportRequestStatus(requireToken(), id, status);
    setSupportRequests((prev) =>
      prev.map((ticket) => (ticket.id === id ? result.request : ticket))
    );
  };

  const handleDeleteSupport = async (id: number) => {
    await deleteSupportRequest(requireToken(), id);
    setSupportRequests((prev) => prev.filter((ticket) => ticket.id !== id));
  };

  const handleSubmitSupportRequest = async (input: {
    name: string;
    email: string;
    question: string;
  }) => {
    const result = await submitSupportRequest(input);
    if (adminToken) {
      void refreshSupportRequests(adminToken);
    }
    return result;
  };

  const handleOpenSupportWithQuestion = (question?: string) => {
    setSupportPrefillQuestion(question ?? '');
    setSupportFormKey((prev) => prev + 1);
    setActiveView('support');
  };

  const handleResetAnalytics = async () => {
    const updated = await resetAnalytics(requireToken());
    setAnalytics(updated);
    void fetchPopularFaqs(10)
      .then((payload) => setPopularFaqs(payload.faqs))
      .catch(() => undefined);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendMessage();
    }
  };

  const toggleVoiceCapture = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening(inputValue);
    }
  };

  const hasMessages = messages.length > 0;
  const hasExportableMessages = useMemo(
    () => messages.some((m) => !m.isWelcome),
    [messages]
  );
  const isAdminAuthenticated = Boolean(adminToken && adminStatus.authenticated);
  const currentLangConfig = LANGUAGE_OPTIONS[language];

  // Dynamic quick reply chips below the conversation
  const quickReplyChips = useMemo(() => {
    if (language === 'en' && latestBotMessage?.relatedQuestions?.length) {
      return latestBotMessage.relatedQuestions;
    }
    return currentLangConfig.quickFollowups;
  }, [language, latestBotMessage, currentLangConfig]);

  return (
    <div className="app-ambient-canvas flex h-dvh w-full overflow-hidden text-slate-900 dark:text-slate-100">
      {/* Column 1: Modern Left Sidebar */}
      <SidebarDashboard
        activeView={activeView}
        onChangeView={setActiveView}
        isOnline={isOnline}
        isAdminAuthenticated={isAdminAuthenticated}
        adminUsername={adminStatus.username}
        totalFaqs={faqs.length}
        historyCount={conversations.length}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Column 2: Central Workspace */}
      <div className="flex min-w-0 flex-1 flex-col h-full">
        {/* Glass Top Bar */}
        <header className="glass-panel flex h-16 shrink-0 items-center justify-between gap-3 border-b border-indigo-500/15 dark:border-indigo-400/15 px-4 sm:px-6 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/20 dark:border-indigo-400/15 bg-white/80 dark:bg-[#0D142B]/80 text-slate-600 dark:text-slate-300 hover:border-indigo-500/45 dark:hover:border-indigo-400/40 hover:text-slate-950 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-blue-400"
              aria-label="Open navigation sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-display font-semibold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                  {VIEW_TITLES[activeView]}
                </span>
                <span className="hidden md:inline text-slate-300 dark:text-slate-600" aria-hidden="true">
                  /
                </span>
                <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400 truncate">
                  {activeView === 'chat' && 'Natural Language TF-IDF & Cosine Similarity'}
                  {activeView === 'dashboard' && 'Real-time assistant overview'}
                  {activeView === 'search' && `${faqs.length} searchable FAQs & Top 10 popular`}
                  {activeView === 'history' && `${conversations.length} saved conversations`}
                  {activeView === 'manage' && `${faqs.length} indexed entries`}
                  {activeView === 'analytics' && 'Live backend usage insights'}
                  {activeView === 'support' && 'Submit questions to our support team'}
                  {activeView === 'settings' && 'Theme, personality, threshold, language & voice'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Language Selector */}
            <div
              className="flex items-center gap-1 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0B1126]/85 p-1"
              role="group"
              aria-label="Select chatbot language"
            >
              <Globe className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-indigo-600 dark:text-blue-400 hidden sm:block shrink-0" />
              {LANGUAGE_LIST.map((opt) => {
                const active = language === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLanguage(opt.code)}
                    className={`rounded-lg px-2 sm:px-2.5 py-1 text-xs font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-400 ${
                      active
                        ? 'glow-button text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {opt.nativeLabel}
                  </button>
                );
              })}
            </div>

            {/* Export Chat Dropdown (TXT & PDF) */}
            {activeView === 'chat' && hasExportableMessages && (
              <div ref={exportMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsExportMenuOpen((prev) => !prev)}
                  aria-expanded={isExportMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0B1126]/85 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500/50 dark:hover:border-blue-400/50 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5 text-indigo-600 dark:text-blue-400" />
                  <span className="hidden sm:inline">Export</span>
                </button>

                {isExportMenuOpen && (
                  <div
                    role="menu"
                    className="glass-card absolute right-0 mt-2 w-48 rounded-xl p-1.5 z-40 shadow-xl"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleExportTxt}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-500/10 hover:text-indigo-700 dark:hover:text-white transition-colors"
                    >
                      <FileText className="h-4 w-4 text-indigo-500 dark:text-indigo-300" />
                      Export as TXT
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleExportPdf}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-500/10 hover:text-indigo-700 dark:hover:text-white transition-colors"
                    >
                      <FileDown className="h-4 w-4 text-violet-500 dark:text-blue-300" />
                      Export as PDF
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* New Chat Button (starts fresh session without wiping saved SQLite history) */}
            {activeView === 'chat' && hasMessages && (
              <button
                type="button"
                onClick={handleClearChat}
                title="Start a new conversation"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0B1126]/85 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-indigo-500/45 dark:hover:border-indigo-400/45 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                New Chat
              </button>
            )}

            {/* Quick Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0D142B]/80 text-indigo-600 dark:text-indigo-300 hover:border-indigo-500/50 dark:hover:border-blue-400/50 hover:text-slate-950 dark:hover:text-white transition-colors shrink-0"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Right Insights Panel Toggle (visible below xl breakpoint) */}
            <button
              type="button"
              onClick={() => setIsRightPanelOpen(true)}
              className="xl:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0D142B]/80 text-indigo-600 dark:text-indigo-300 hover:border-indigo-500/50 dark:hover:border-blue-400/50 hover:text-slate-950 dark:hover:text-white transition-colors shrink-0"
              aria-label="Open live insights panel"
            >
              <PanelRight className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Export Success Toast */}
        {exportToast && (
          <div
            role="status"
            className="mx-auto mt-3 w-full max-w-3xl px-4 sm:px-8 shrink-0"
          >
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2 text-xs text-emerald-800 dark:text-emerald-200 backdrop-blur-md">
              <span className="inline-flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                {exportToast}
              </span>
              <button
                type="button"
                onClick={() => setExportToast(null)}
                aria-label="Dismiss notification"
                className="opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Page Content */}
        {activeView === 'dashboard' && (
          <main className="flex-1 overflow-y-auto">
            <OverviewDashboard
              analytics={analytics}
              totalFaqs={faqs.length}
              categories={categories}
              popularFaqs={popularFaqs}
              language={language}
              threshold={threshold}
              isAdminAuthenticated={isAdminAuthenticated}
              onNavigate={setActiveView}
              onAskQuestion={(q) => void handleSendMessage(q)}
              onSelectCategory={setSelectedCategory}
            />
          </main>
        )}

        {activeView === 'search' && (
          <main className="flex-1 overflow-y-auto">
            <FaqSearchView
              faqs={faqs}
              categories={categories}
              popularFaqs={popularFaqs}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              onAskInChat={(question) => {
                setLanguage('en');
                void handleSendMessage(question, 'en');
              }}
            />
          </main>
        )}

        {activeView === 'history' && (
          <main className="flex-1 overflow-y-auto">
            <ChatHistoryView
              conversations={conversations}
              activeConversationId={activeConversationId}
              isLoading={isLoadingHistory}
              onSearch={refreshHistory}
              onReopenConversation={handleReopenConversation}
              onDeleteConversation={handleDeleteConversation}
              onClearAllHistory={handleClearAllHistory}
              onStartNewChat={() => {
                handleClearChat();
                setActiveView('chat');
              }}
            />
          </main>
        )}

        {activeView === 'manage' && (
          <main className="flex-1 overflow-y-auto">
            <AdminPanel
              adminStatus={adminStatus}
              adminToken={adminToken}
              faqs={faqs}
              categories={categories}
              feedbackSummary={feedbackSummary}
              isLoadingFeedback={isLoadingFeedback}
              onRefreshFeedback={() => refreshFeedbackSummary()}
              unansweredQuestions={unansweredQuestions}
              isLoadingUnanswered={isLoadingUnanswered}
              onRefreshUnanswered={() => refreshUnansweredQuestions()}
              onConvertUnanswered={handleConvertUnanswered}
              onDeleteUnanswered={handleDeleteUnanswered}
              supportRequests={supportRequests}
              isLoadingSupport={isLoadingSupport}
              onRefreshSupport={() => refreshSupportRequests()}
              onUpdateSupportStatus={handleUpdateSupportStatus}
              onDeleteSupport={handleDeleteSupport}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              onAskInChat={(question) => {
                setLanguage('en');
                void handleSendMessage(question, 'en');
              }}
              onSetupAdmin={handleSetupAdmin}
              onLoginAdmin={handleLoginAdmin}
              onLogoutAdmin={handleLogoutAdmin}
              onAddFaq={handleAddFaq}
              onUpdateFaq={handleUpdateFaq}
              onDeleteFaq={handleDeleteFaq}
              onAddCategory={handleAddCategory}
              onRenameCategory={handleRenameCategory}
              onDeleteCategory={handleDeleteCategory}
            />
          </main>
        )}

        {activeView === 'analytics' && (
          <main className="flex-1 overflow-y-auto">
            <AnalyticsDashboard
              analytics={analytics}
              popularFaqs={popularFaqs}
              theme={theme}
              isLoading={isLoadingAnalytics}
              isAdminAuthenticated={isAdminAuthenticated}
              onRefresh={refreshFaqsAndAnalytics}
              onResetAnalytics={handleResetAnalytics}
              onAskQuestion={(q) => void handleSendMessage(q)}
              onGoToChat={() => setActiveView('chat')}
            />
          </main>
        )}

        {activeView === 'support' && (
          <main className="flex-1 overflow-y-auto">
            <ContactSupportView
              key={supportFormKey}
              initialQuestion={supportPrefillQuestion}
              onSubmitSupport={handleSubmitSupportRequest}
              onGoToChat={() => setActiveView('chat')}
              onGoToSearch={() => setActiveView('search')}
            />
          </main>
        )}

        {activeView === 'settings' && (
          <main className="flex-1 overflow-y-auto">
            <SettingsView
              theme={theme}
              onThemeChange={setTheme}
              personality={personality}
              onPersonalityChange={setPersonality}
              language={language}
              onLanguageChange={setLanguage}
              threshold={threshold}
              onThresholdChange={setThreshold}
              isVoiceSupported={isVoiceSupported}
              hasMessages={hasMessages}
              onClearChat={handleClearChat}
              adminStatus={adminStatus}
              onLogoutAdmin={handleLogoutAdmin}
              onOpenAdmin={() => setActiveView('manage')}
            />
          </main>
        )}

        {activeView === 'chat' && (
          <main className="flex min-h-0 flex-1 flex-col">
            {/* Scrollable Conversation Area */}
            <div className="flex-1 overflow-y-auto">
              {!hasMessages ? (
                <WelcomeScreen
                  faqs={faqs}
                  categories={categories}
                  popularQuestions={popularQuestions}
                  language={language}
                  onSelectQuestion={(q) => void handleSendMessage(q)}
                />
              ) : (
                <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-8 space-y-6">
                  {messages.map((msg, idx) => {
                    const prevUserMsg =
                      msg.sender === 'bot' && idx > 0 && messages[idx - 1].sender === 'user'
                        ? messages[idx - 1].text
                        : undefined;
                    return (
                      <ChatMessageBubble
                        key={msg.id}
                        message={msg}
                        userQuestion={prevUserMsg}
                        onSelectFollowUp={(q) => void handleSendMessage(q)}
                        onContactSupport={handleOpenSupportWithQuestion}
                        onSubmitFeedback={handleSubmitFeedback}
                      />
                    );
                  })}
                  {isTyping && <TypingIndicator personality={personality} />}
                  <div ref={chatEndRef} />
                </div>
              )}
            </div>

            {/* Error or Voice Notice */}
            {(errorBanner || voiceError) && (
              <div role="alert" className="mx-auto mb-2 w-full max-w-3xl px-4 sm:px-8">
                <div className="rounded-xl border border-rose-500/35 bg-rose-50 dark:bg-rose-950/45 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200 backdrop-blur-md">
                  {errorBanner ?? voiceError}
                </div>
              </div>
            )}

            {/* Rounded Glowing Message Input Composer */}
            <div className="shrink-0 px-4 pb-4 pt-2 sm:px-8 sm:pb-6">
              <div className="mx-auto w-full max-w-3xl space-y-2.5">
                {/* Live Smart FAQ Suggestions (TF-IDF match as user types) */}
                {liveSuggestions.length > 0 && (
                  <div className="glass-card rounded-2xl p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between px-1 text-[11px] text-indigo-600 dark:text-indigo-300 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5" />
                        Smart FAQ suggestions for your question
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                        TF-IDF Match
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      {liveSuggestions.map((sug) => (
                        <button
                          key={sug.id}
                          type="button"
                          onClick={() => void handleSendMessage(sug.question)}
                          className="group flex items-center justify-between gap-2 rounded-xl border border-indigo-500/18 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0D1530]/85 px-2.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:border-indigo-500/50 dark:hover:border-blue-400/55 hover:text-indigo-700 dark:hover:text-white transition-colors"
                        >
                          <span className="line-clamp-2 leading-snug">{sug.question}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-indigo-500 dark:group-hover:text-blue-400" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {hasMessages && quickReplyChips.length > 0 && liveSuggestions.length === 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 mr-1">
                      Quick replies:
                    </span>
                    {quickReplyChips.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={isTyping}
                        onClick={() => void handleSendMessage(prompt)}
                        className="rounded-full border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0D1530]/80 px-3 py-1 text-xs text-slate-700 dark:text-slate-300 hover:border-indigo-500/50 dark:hover:border-blue-400/50 hover:text-indigo-700 dark:hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}

                {isListening && (
                  <div
                    role="status"
                    className="flex items-center justify-between rounded-2xl border border-rose-500/40 bg-rose-50 dark:bg-rose-950/35 px-4 py-2 text-xs text-rose-700 dark:text-rose-200 backdrop-blur-md"
                  >
                    <span>
                      Listening in {currentLangConfig.label} ({currentLangConfig.speechLocale})…
                      Edit the recognized text below before sending.
                    </span>
                    <button
                      type="button"
                      onClick={stopListening}
                      className="font-semibold text-rose-600 dark:text-rose-300 hover:text-rose-900 dark:hover:text-white whitespace-nowrap ml-3"
                    >
                      Stop
                    </button>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendMessage();
                  }}
                  className="glow-input-shell flex items-end gap-2 rounded-3xl p-2 pl-4 transition-all"
                >
                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={currentLangConfig.placeholder}
                    aria-label="Type or speak your question"
                    className="max-h-32 min-h-[42px] flex-1 resize-none bg-transparent py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-400/80 focus:outline-none"
                  />

                  {/* Voice Input Microphone Button */}
                  <button
                    type="button"
                    onClick={toggleVoiceCapture}
                    disabled={isTyping}
                    title={
                      isVoiceSupported
                        ? isListening
                          ? 'Stop voice recording'
                          : `Speak in ${currentLangConfig.label}`
                        : 'Voice recognition unavailable in this browser'
                    }
                    aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition-all shrink-0 focus-visible:outline-2 focus-visible:outline-blue-400 ${
                      isListening
                        ? 'border-rose-400 bg-rose-600 text-white shadow-[0_0_18px_rgba(244,63,94,0.65)]'
                        : 'border-indigo-500/25 dark:border-indigo-400/25 bg-indigo-50/80 dark:bg-[#121B3A]/85 text-indigo-600 dark:text-indigo-200 hover:border-indigo-500/60 dark:hover:border-blue-400/60 hover:text-indigo-800 dark:hover:text-white'
                    }`}
                  >
                    {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>

                  {/* Glowing Send Button with live Sending indicator */}
                  <button
                    type="submit"
                    disabled={!inputValue.trim() || isTyping}
                    aria-label={isTyping ? 'Sending question' : 'Send question'}
                    className="glow-button inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-xs font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-300"
                  >
                    {isTyping ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Sending…</span>
                      </>
                    ) : (
                      <>
                        <span>Send</span>
                        <SendHorizontal className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </form>

                {/* Personality Quick Switcher + Composer Helper */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400/80 px-2">
                  <div
                    className="inline-flex items-center gap-1"
                    role="group"
                    aria-label="Select chatbot response style"
                  >
                    <span className="mr-1 text-slate-500 dark:text-slate-400">Style:</span>
                    {PERSONALITY_SHORT_OPTIONS.map((opt) => {
                      const active = personality === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPersonality(opt.id)}
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-600 dark:text-slate-400 hover:bg-indigo-500/10 hover:text-indigo-700 dark:hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <span className="font-mono tabular-nums hidden sm:inline">
                    {currentLangConfig.nativeLabel} · Threshold {Math.round(threshold * 100)}%
                  </span>
                </div>
              </div>
            </div>
          </main>
        )}
      </div>

      {/* Column 3: Right-Side Information Panel */}
      <RightInfoPanel
        analytics={analytics}
        totalFaqs={faqs.length}
        latestBotMessage={latestBotMessage}
        threshold={threshold}
        onSelectRecentQuestion={(q) => void handleSendMessage(q)}
        onOpenAnalytics={() => setActiveView('analytics')}
        isMobileOpen={isRightPanelOpen}
        onCloseMobile={() => setIsRightPanelOpen(false)}
      />
    </div>
  );
}
