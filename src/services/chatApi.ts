import type {
  AdminStatus,
  AnalyticsSummary,
  CategoryCount,
  ChatbotPersonality,
  ChatResponse,
  ConversationDetail,
  ConversationSummary,
  FaqItem,
  FeedbackEntry,
  FeedbackRating,
  FeedbackSummary,
  PopularFaqItem,
  SupportedLanguage,
  SupportRequestEntry,
  SupportRequestStatus,
  UnansweredQuestionEntry,
  UnansweredStatus,
} from '../types/chat';

export interface FaqListPayload {
  faqs: FaqItem[];
  total: number;
  categories: CategoryCount[];
}

export interface HealthPayload {
  status: string;
  engine: string;
  total_faqs: number;
  default_threshold: number;
  languages?: SupportedLanguage[];
  personalities?: ChatbotPersonality[];
}

export interface SuggestionsPayload {
  by_category: Record<string, string[]>;
  popular: string[];
  categories: CategoryCount[];
}

export interface RelatedSuggestionItem {
  id: number;
  category: string;
  question: string;
  similarity: number;
}

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

function authHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof (data as { error?: string }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchHealth(): Promise<HealthPayload> {
  const res = await fetch(`${API_BASE}/api/health`);
  return parseJson<HealthPayload>(res);
}

export async function fetchFaqs(category?: string): Promise<FaqListPayload> {
  const query = category && category !== 'All' ? `?category=${encodeURIComponent(category)}` : '';
  const res = await fetch(`${API_BASE}/api/faqs${query}`);
  return parseJson<FaqListPayload>(res);
}

export async function fetchPopularFaqs(limit = 10): Promise<{ faqs: PopularFaqItem[]; total: number }> {
  const res = await fetch(`${API_BASE}/api/faqs/popular?limit=${encodeURIComponent(String(limit))}`);
  return parseJson<{ faqs: PopularFaqItem[]; total: number }>(res);
}

export async function fetchSuggestions(): Promise<SuggestionsPayload> {
  const res = await fetch(`${API_BASE}/api/suggestions`);
  return parseJson<SuggestionsPayload>(res);
}

export async function fetchRelatedSuggestions(
  query: string
): Promise<{ suggestions: RelatedSuggestionItem[] }> {
  const res = await fetch(`${API_BASE}/api/suggestions/related?q=${encodeURIComponent(query)}`);
  return parseJson<{ suggestions: RelatedSuggestionItem[] }>(res);
}

export async function askChatbot(
  message: string,
  threshold: number,
  language: SupportedLanguage,
  conversationId?: string | null,
  personality: ChatbotPersonality = 'friendly'
): Promise<ChatResponse> {
  const res = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      threshold,
      language,
      personality,
      conversation_id: conversationId ?? undefined,
    }),
  });
  return parseJson<ChatResponse>(res);
}

export async function fetchAnalytics(): Promise<AnalyticsSummary> {
  const res = await fetch(`${API_BASE}/api/analytics`);
  return parseJson<AnalyticsSummary>(res);
}

// --- Feedback System ---
export async function submitFeedback(input: {
  message_id: string;
  conversation_id?: string | null;
  faq_id?: number | null;
  question: string;
  answer: string;
  rating: FeedbackRating;
  comment?: string;
}): Promise<{ feedback: FeedbackEntry; message: string }> {
  const res = await fetch(`${API_BASE}/api/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJson<{ feedback: FeedbackEntry; message: string }>(res);
}

export async function fetchFeedbackSummary(token: string): Promise<FeedbackSummary> {
  const res = await fetch(`${API_BASE}/api/feedback/summary`, {
    headers: authHeaders(token),
  });
  return parseJson<FeedbackSummary>(res);
}

// --- Unanswered Question Tracker (Admin-Protected) ---
export async function fetchUnansweredQuestions(
  token: string,
  status: UnansweredStatus | 'all' = 'all'
): Promise<{ unanswered: UnansweredQuestionEntry[]; total: number; open_count: number }> {
  const res = await fetch(`${API_BASE}/api/unanswered?status=${encodeURIComponent(status)}`, {
    headers: authHeaders(token),
  });
  return parseJson<{ unanswered: UnansweredQuestionEntry[]; total: number; open_count: number }>(
    res
  );
}

export async function convertUnansweredToFaq(
  token: string,
  id: number,
  input: { category: string; question: string; answer: string }
): Promise<{ faq: FaqItem; converted_id: number; total_faqs: number; categories: CategoryCount[] }> {
  const res = await fetch(`${API_BASE}/api/unanswered/${id}/convert`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
  return parseJson<{
    faq: FaqItem;
    converted_id: number;
    total_faqs: number;
    categories: CategoryCount[];
  }>(res);
}

export async function deleteUnansweredQuestion(
  token: string,
  id: number
): Promise<{ deleted_id: number }> {
  const res = await fetch(`${API_BASE}/api/unanswered/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJson<{ deleted_id: number }>(res);
}

// --- Contact Support ---
export async function submitSupportRequest(input: {
  name: string;
  email: string;
  question: string;
}): Promise<{ request: SupportRequestEntry; message: string }> {
  const res = await fetch(`${API_BASE}/api/support`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJson<{ request: SupportRequestEntry; message: string }>(res);
}

export async function fetchSupportRequests(
  token: string,
  status: SupportRequestStatus | 'all' = 'all'
): Promise<{ requests: SupportRequestEntry[]; total: number; open_count: number }> {
  const res = await fetch(`${API_BASE}/api/support?status=${encodeURIComponent(status)}`, {
    headers: authHeaders(token),
  });
  return parseJson<{ requests: SupportRequestEntry[]; total: number; open_count: number }>(res);
}

export async function updateSupportRequestStatus(
  token: string,
  id: number,
  status: SupportRequestStatus
): Promise<{ request: SupportRequestEntry }> {
  const res = await fetch(`${API_BASE}/api/support/${id}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify({ status }),
  });
  return parseJson<{ request: SupportRequestEntry }>(res);
}

export async function deleteSupportRequest(
  token: string,
  id: number
): Promise<{ deleted_id: number }> {
  const res = await fetch(`${API_BASE}/api/support/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJson<{ deleted_id: number }>(res);
}

// --- Persistent Chat History & Search ---
export async function fetchChatHistory(
  searchQuery?: string
): Promise<{ conversations: ConversationSummary[]; total: number }> {
  const query = searchQuery?.trim() ? `?q=${encodeURIComponent(searchQuery.trim())}` : '';
  const res = await fetch(`${API_BASE}/api/history${query}`);
  return parseJson<{ conversations: ConversationSummary[]; total: number }>(res);
}

export async function fetchConversationById(id: string): Promise<ConversationDetail> {
  const res = await fetch(`${API_BASE}/api/history/${encodeURIComponent(id)}`);
  return parseJson<ConversationDetail>(res);
}

export async function deleteConversationById(id: string): Promise<{ deleted_id: string }> {
  const res = await fetch(`${API_BASE}/api/history/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return parseJson<{ deleted_id: string }>(res);
}

export async function clearAllChatHistory(): Promise<{ cleared_count: number }> {
  const res = await fetch(`${API_BASE}/api/history`, {
    method: 'DELETE',
  });
  return parseJson<{ cleared_count: number }>(res);
}

// --- Admin Authentication ---
export async function fetchAdminStatus(token?: string | null): Promise<AdminStatus> {
  const res = await fetch(`${API_BASE}/api/admin/status`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  return parseJson<AdminStatus>(res);
}

export async function setupAdminAccount(
  username: string,
  password: string
): Promise<{ token: string; username: string }> {
  const res = await fetch(`${API_BASE}/api/admin/setup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseJson<{ token: string; username: string }>(res);
}

export async function loginAdmin(
  username: string,
  password: string
): Promise<{ token: string; username: string }> {
  const res = await fetch(`${API_BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseJson<{ token: string; username: string }>(res);
}

export async function logoutAdmin(token: string): Promise<void> {
  await fetch(`${API_BASE}/api/admin/logout`, {
    method: 'POST',
    headers: authHeaders(token),
  });
}

// --- Admin-Protected FAQ CRUD & Category Management ---
export async function addFaqEntry(
  token: string,
  input: { category: string; question: string; answer: string }
): Promise<{ faq: FaqItem; total_faqs: number; categories: CategoryCount[] }> {
  const res = await fetch(`${API_BASE}/api/faqs`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
  return parseJson<{ faq: FaqItem; total_faqs: number; categories: CategoryCount[] }>(res);
}

export async function updateFaqEntry(
  token: string,
  id: number,
  input: { category: string; question: string; answer: string }
): Promise<{ faq: FaqItem; total_faqs: number; categories: CategoryCount[] }> {
  const res = await fetch(`${API_BASE}/api/faqs/${id}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
  return parseJson<{ faq: FaqItem; total_faqs: number; categories: CategoryCount[] }>(res);
}

export async function deleteFaqEntry(
  token: string,
  id: number
): Promise<{ deleted_id: number; total_faqs: number; categories: CategoryCount[] }> {
  const res = await fetch(`${API_BASE}/api/faqs/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJson<{ deleted_id: number; total_faqs: number; categories: CategoryCount[] }>(res);
}

export async function addCategory(
  token: string,
  name: string
): Promise<{ categories: CategoryCount[] }> {
  const res = await fetch(`${API_BASE}/api/categories`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ name }),
  });
  return parseJson<{ categories: CategoryCount[] }>(res);
}

export async function renameCategory(
  token: string,
  oldName: string,
  newName: string
): Promise<{ categories: CategoryCount[]; faqs: FaqItem[] }> {
  const res = await fetch(`${API_BASE}/api/categories/${encodeURIComponent(oldName)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify({ name: newName }),
  });
  return parseJson<{ categories: CategoryCount[]; faqs: FaqItem[] }>(res);
}

export async function deleteCategory(
  token: string,
  name: string,
  reassignTo?: string
): Promise<{ categories: CategoryCount[]; faqs: FaqItem[] }> {
  const res = await fetch(`${API_BASE}/api/categories/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
    body: JSON.stringify({ reassignTo }),
  });
  return parseJson<{ categories: CategoryCount[]; faqs: FaqItem[] }>(res);
}

export async function resetAnalytics(token: string): Promise<AnalyticsSummary> {
  const res = await fetch(`${API_BASE}/api/analytics/reset`, {
    method: 'POST',
    headers: authHeaders(token),
  });
  return parseJson<AnalyticsSummary>(res);
}
