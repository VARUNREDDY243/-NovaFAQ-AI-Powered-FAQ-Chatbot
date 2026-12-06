export type SupportedLanguage = 'en' | 'te' | 'hi';

export type ConfidenceLevel = 'high' | 'medium' | 'low' | 'none';

export type FeedbackRating = 'like' | 'dislike';

export type ThemeMode = 'dark' | 'light';

export type ChatbotPersonality = 'friendly' | 'professional' | 'simple';

export type UnansweredStatus = 'open' | 'converted' | 'dismissed';

export type SupportRequestStatus = 'open' | 'resolved';

export interface FaqItem {
  id: number;
  category: string;
  question: string;
  answer: string;
}

export interface PopularFaqItem extends FaqItem {
  hit_count: number;
  last_requested_at: string | null;
}

export interface CategoryCount {
  name: string;
  count: number;
}

export interface ChatResponse {
  answer: string;
  english_answer?: string;
  matched: boolean;
  faq_id?: number;
  matched_question: string | null;
  category: string | null;
  similarity: number;
  confidence_level: ConfidenceLevel;
  threshold: number;
  language: SupportedLanguage;
  personality: ChatbotPersonality;
  translated_query?: string | null;
  processed_tokens: string[];
  related_questions: string[];
  conversation_id: string;
  message_id: string;
  timestamp: string;
}

export interface ChatMessage {
  id: string;
  conversationId?: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  language?: SupportedLanguage;
  personality?: ChatbotPersonality;
  matched?: boolean;
  faqId?: number | null;
  matchedQuestion?: string | null;
  category?: string | null;
  similarity?: number;
  confidenceLevel?: ConfidenceLevel;
  threshold?: number;
  translatedQuery?: string | null;
  englishAnswer?: string;
  processedTokens?: string[];
  relatedQuestions?: string[];
  feedback?: {
    rating: FeedbackRating;
    comment?: string;
  };
  isWelcome?: boolean;
}

export interface ConversationSummary {
  id: string;
  title: string;
  language: SupportedLanguage;
  message_count: number;
  last_message_preview: string;
  created_at: string;
  updated_at: string;
}

export interface ConversationDetail {
  id: string;
  title: string;
  language: SupportedLanguage;
  created_at: string;
  updated_at: string;
  messages: ChatMessage[];
}

export interface FeedbackEntry {
  id: number;
  message_id: string;
  conversation_id: string | null;
  faq_id: number | null;
  question: string;
  answer: string;
  rating: FeedbackRating;
  comment: string;
  created_at: string;
}

export interface FeedbackSummary {
  total_feedback: number;
  positive_count: number;
  negative_count: number;
  positive_rate: number;
  recent_feedback: FeedbackEntry[];
}

export interface UnansweredQuestionEntry {
  id: number;
  question: string;
  language: SupportedLanguage;
  best_similarity: number;
  occurrences: number;
  status: UnansweredStatus;
  converted_faq_id: number | null;
  created_at: string;
  last_asked_at: string;
}

export interface SupportRequestEntry {
  id: number;
  name: string;
  email: string;
  question: string;
  status: SupportRequestStatus;
  created_at: string;
  updated_at: string;
}

export interface FrequentQuestionStat {
  question: string;
  count: number;
  matched: boolean;
  category: string | null;
  last_asked: string;
}

export interface RecentQueryEvent {
  question: string;
  matched: boolean;
  similarity: number;
  confidence_level: ConfidenceLevel;
  category: string | null;
  language: SupportedLanguage;
  timestamp: string;
}

export interface AnalyticsSummary {
  total_faqs: number;
  total_questions: number;
  answered_questions: number;
  unanswered_questions: number;
  success_rate: number;
  average_similarity: number;
  confidence_breakdown: {
    high: number;
    medium: number;
    low: number;
    none: number;
  };
  language_counts: Record<SupportedLanguage, number>;
  frequent_questions: FrequentQuestionStat[];
  recent_activity: RecentQueryEvent[];
  categories: CategoryCount[];
}

export interface AdminStatus {
  configured: boolean;
  authenticated: boolean;
  username: string | null;
  using_env_password: boolean;
}
