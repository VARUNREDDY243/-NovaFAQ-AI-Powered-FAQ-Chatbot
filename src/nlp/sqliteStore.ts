import crypto from 'crypto';
import fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import type {
  ChatMessage,
  ConfidenceLevel,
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
} from '../types/chat.ts';

interface ConversationRow {
  id: string;
  title: string;
  language: string;
  created_at: string;
  updated_at: string;
  message_count: number;
  last_message_preview: string | null;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  sender: string;
  text: string;
  language: string;
  matched: number | null;
  faq_id: number | null;
  matched_question: string | null;
  category: string | null;
  similarity: number | null;
  confidence_level: string | null;
  threshold: number | null;
  translated_query: string | null;
  processed_tokens_json: string | null;
  related_questions_json: string | null;
  timestamp: string;
  feedback_rating: string | null;
  feedback_comment: string | null;
}

interface FeedbackRow {
  id: number;
  message_id: string;
  conversation_id: string | null;
  faq_id: number | null;
  question: string;
  answer: string;
  rating: string;
  comment: string;
  created_at: string;
}

interface UnansweredRow {
  id: number;
  question: string;
  normalized_question: string;
  language: string;
  best_similarity: number;
  occurrences: number;
  status: string;
  converted_faq_id: number | null;
  created_at: string;
  last_asked_at: string;
}

interface FaqHitRow {
  faq_id: number;
  hit_count: number;
  last_requested_at: string;
}

interface SupportRequestRow {
  id: number;
  name: string;
  email: string;
  question: string;
  status: string;
  created_at: string;
  updated_at: string;
}

function safeJsonArray(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export class ChatbotSqliteStore {
  private readonly db: DatabaseSync;

  constructor(dbPath?: string) {
    const resolved = dbPath ?? path.resolve(process.cwd(), 'backend', 'chatbot.db');
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    this.db = new DatabaseSync(resolved);
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'en',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        sender TEXT NOT NULL CHECK(sender IN ('user', 'bot')),
        text TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'en',
        matched INTEGER,
        faq_id INTEGER,
        matched_question TEXT,
        category TEXT,
        similarity REAL,
        confidence_level TEXT,
        threshold REAL,
        translated_query TEXT,
        processed_tokens_json TEXT,
        related_questions_json TEXT,
        timestamp TEXT NOT NULL,
        FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS feedback (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        message_id TEXT NOT NULL UNIQUE,
        conversation_id TEXT,
        faq_id INTEGER,
        question TEXT NOT NULL,
        answer TEXT NOT NULL,
        rating TEXT NOT NULL CHECK(rating IN ('like', 'dislike')),
        comment TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS unanswered_questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question TEXT NOT NULL,
        normalized_question TEXT NOT NULL UNIQUE,
        language TEXT NOT NULL DEFAULT 'en',
        best_similarity REAL NOT NULL DEFAULT 0,
        occurrences INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'converted', 'dismissed')),
        converted_faq_id INTEGER,
        created_at TEXT NOT NULL,
        last_asked_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS faq_hits (
        faq_id INTEGER PRIMARY KEY,
        hit_count INTEGER NOT NULL DEFAULT 0,
        last_requested_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS support_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        question TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'resolved')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
      CREATE INDEX IF NOT EXISTS idx_conversations_updated_at ON conversations(updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_unanswered_last_asked ON unanswered_questions(last_asked_at DESC);
      CREATE INDEX IF NOT EXISTS idx_faq_hits_count ON faq_hits(hit_count DESC);
      CREATE INDEX IF NOT EXISTS idx_support_created_at ON support_requests(created_at DESC);
    `);
  }

  // --- Conversations & Messages ---
  public ensureConversation(
    conversationId: string | null | undefined,
    firstMessageText: string,
    language: SupportedLanguage
  ): string {
    const now = new Date().toISOString();
    const cleanedId =
      typeof conversationId === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(conversationId)
        ? conversationId
        : null;

    if (cleanedId) {
      const existing = this.db
        .prepare('SELECT id FROM conversations WHERE id = ?')
        .get(cleanedId) as { id: string } | undefined;
      if (existing) {
        this.db
          .prepare('UPDATE conversations SET updated_at = ?, language = ? WHERE id = ?')
          .run(now, language, cleanedId);
        return cleanedId;
      }
    }

    const newId = cleanedId ?? `conv_${crypto.randomBytes(10).toString('hex')}`;
    const trimmed = firstMessageText.trim().replace(/\s+/g, ' ');
    const title = trimmed.length > 72 ? `${trimmed.slice(0, 69)}...` : trimmed || 'New Conversation';

    this.db
      .prepare(
        'INSERT INTO conversations (id, title, language, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(newId, title, language, now, now);

    return newId;
  }

  public saveMessage(conversationId: string, msg: ChatMessage): void {
    const now = msg.timestamp || new Date().toISOString();
    this.db
      .prepare(
        `INSERT OR REPLACE INTO messages (
          id, conversation_id, sender, text, language,
          matched, faq_id, matched_question, category, similarity,
          confidence_level, threshold, translated_query,
          processed_tokens_json, related_questions_json, timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        msg.id,
        conversationId,
        msg.sender,
        msg.text,
        msg.language ?? 'en',
        msg.matched === undefined ? null : msg.matched ? 1 : 0,
        msg.faqId ?? null,
        msg.matchedQuestion ?? null,
        msg.category ?? null,
        msg.similarity ?? null,
        msg.confidenceLevel ?? null,
        msg.threshold ?? null,
        msg.translatedQuery ?? null,
        msg.processedTokens ? JSON.stringify(msg.processedTokens) : null,
        msg.relatedQuestions ? JSON.stringify(msg.relatedQuestions) : null,
        now
      );

    this.db
      .prepare('UPDATE conversations SET updated_at = ? WHERE id = ?')
      .run(now, conversationId);
  }

  public listConversations(searchQuery?: string): ConversationSummary[] {
    const q = (searchQuery ?? '').trim().toLowerCase();
    let rows: ConversationRow[];

    if (q) {
      const likePattern = `%${q}%`;
      rows = this.db
        .prepare(
          `SELECT
            c.id, c.title, c.language, c.created_at, c.updated_at,
            COUNT(m.id) AS message_count,
            (SELECT text FROM messages WHERE conversation_id = c.id ORDER BY timestamp DESC LIMIT 1) AS last_message_preview
          FROM conversations c
          LEFT JOIN messages m ON m.conversation_id = c.id
          WHERE LOWER(c.title) LIKE ?
             OR EXISTS (
               SELECT 1 FROM messages m2
               WHERE m2.conversation_id = c.id AND LOWER(m2.text) LIKE ?
             )
          GROUP BY c.id
          ORDER BY c.updated_at DESC
          LIMIT 100`
        )
        .all(likePattern, likePattern) as unknown as ConversationRow[];
    } else {
      rows = this.db
        .prepare(
          `SELECT
            c.id, c.title, c.language, c.created_at, c.updated_at,
            COUNT(m.id) AS message_count,
            (SELECT text FROM messages WHERE conversation_id = c.id ORDER BY timestamp DESC LIMIT 1) AS last_message_preview
          FROM conversations c
          LEFT JOIN messages m ON m.conversation_id = c.id
          GROUP BY c.id
          ORDER BY c.updated_at DESC
          LIMIT 100`
        )
        .all() as unknown as ConversationRow[];
    }

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      language: (row.language === 'te' || row.language === 'hi' ? row.language : 'en') as SupportedLanguage,
      message_count: Number(row.message_count ?? 0),
      last_message_preview: row.last_message_preview ?? '',
      created_at: row.created_at,
      updated_at: row.updated_at,
    }));
  }

  public getConversation(id: string): ConversationDetail | null {
    const conv = this.db
      .prepare('SELECT id, title, language, created_at, updated_at FROM conversations WHERE id = ?')
      .get(id) as
      | { id: string; title: string; language: string; created_at: string; updated_at: string }
      | undefined;

    if (!conv) return null;

    const rows = this.db
      .prepare(
        `SELECT
          m.*,
          f.rating AS feedback_rating,
          f.comment AS feedback_comment
        FROM messages m
        LEFT JOIN feedback f ON f.message_id = m.id
        WHERE m.conversation_id = ?
        ORDER BY m.timestamp ASC, m.rowid ASC`
      )
      .all(id) as unknown as MessageRow[];

    const messages: ChatMessage[] = rows.map((row) => ({
      id: row.id,
      sender: row.sender === 'user' ? 'user' : 'bot',
      text: row.text,
      timestamp: row.timestamp,
      language: (row.language === 'te' || row.language === 'hi' ? row.language : 'en') as SupportedLanguage,
      matched: row.matched === null ? undefined : row.matched === 1,
      faqId: row.faq_id,
      matchedQuestion: row.matched_question,
      category: row.category,
      similarity: row.similarity ?? undefined,
      confidenceLevel: (row.confidence_level as ConfidenceLevel | null) ?? undefined,
      threshold: row.threshold ?? undefined,
      translatedQuery: row.translated_query,
      processedTokens: safeJsonArray(row.processed_tokens_json),
      relatedQuestions: safeJsonArray(row.related_questions_json),
      feedback:
        row.feedback_rating === 'like' || row.feedback_rating === 'dislike'
          ? {
              rating: row.feedback_rating,
              comment: row.feedback_comment ?? '',
            }
          : undefined,
    }));

    return {
      id: conv.id,
      title: conv.title,
      language: (conv.language === 'te' || conv.language === 'hi' ? conv.language : 'en') as SupportedLanguage,
      created_at: conv.created_at,
      updated_at: conv.updated_at,
      messages,
    };
  }

  public deleteConversation(id: string): boolean {
    const result = this.db.prepare('DELETE FROM conversations WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  public clearAllConversations(): number {
    const result = this.db.prepare('DELETE FROM conversations').run();
    return Number(result.changes);
  }

  // --- Feedback ---
  public saveFeedback(input: {
    messageId: string;
    conversationId?: string | null;
    faqId?: number | null;
    question: string;
    answer: string;
    rating: FeedbackRating;
    comment?: string;
  }): FeedbackEntry {
    const now = new Date().toISOString();
    const cleanComment = (input.comment ?? '').trim().slice(0, 500);
    const cleanQuestion = input.question.trim().slice(0, 500);
    const cleanAnswer = input.answer.trim().slice(0, 1500);

    this.db
      .prepare(
        `INSERT INTO feedback (message_id, conversation_id, faq_id, question, answer, rating, comment, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(message_id) DO UPDATE SET
           rating = excluded.rating,
           comment = excluded.comment,
           created_at = excluded.created_at`
      )
      .run(
        input.messageId,
        input.conversationId ?? null,
        input.faqId ?? null,
        cleanQuestion,
        cleanAnswer,
        input.rating,
        cleanComment,
        now
      );

    const saved = this.db
      .prepare('SELECT * FROM feedback WHERE message_id = ?')
      .get(input.messageId) as unknown as FeedbackRow;

    return {
      id: saved.id,
      message_id: saved.message_id,
      conversation_id: saved.conversation_id,
      faq_id: saved.faq_id,
      question: saved.question,
      answer: saved.answer,
      rating: saved.rating === 'like' ? 'like' : 'dislike',
      comment: saved.comment,
      created_at: saved.created_at,
    };
  }

  public getFeedbackSummary(): FeedbackSummary {
    const counts = this.db
      .prepare(
        `SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN rating = 'like' THEN 1 ELSE 0 END) AS positive,
          SUM(CASE WHEN rating = 'dislike' THEN 1 ELSE 0 END) AS negative
        FROM feedback`
      )
      .get() as { total: number; positive: number | null; negative: number | null };

    const total = Number(counts?.total ?? 0);
    const positive = Number(counts?.positive ?? 0);
    const negative = Number(counts?.negative ?? 0);

    const recentRows = this.db
      .prepare('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 20')
      .all() as unknown as FeedbackRow[];

    return {
      total_feedback: total,
      positive_count: positive,
      negative_count: negative,
      positive_rate: total > 0 ? Number(((positive / total) * 100).toFixed(1)) : 0,
      recent_feedback: recentRows.map((row) => ({
        id: row.id,
        message_id: row.message_id,
        conversation_id: row.conversation_id,
        faq_id: row.faq_id,
        question: row.question,
        answer: row.answer,
        rating: row.rating === 'like' ? 'like' : 'dislike',
        comment: row.comment,
        created_at: row.created_at,
      })),
    };
  }

  public clearAllFeedback(): void {
    this.db.prepare('DELETE FROM feedback').run();
  }

  // --- Feature 4: Unanswered Question Tracker ---
  public recordUnansweredQuestion(
    question: string,
    language: SupportedLanguage,
    bestSimilarity: number
  ): void {
    const clean = question.trim().replace(/\s+/g, ' ').slice(0, 500);
    if (!clean) return;
    const normalized = clean.toLowerCase();
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO unanswered_questions (
          question, normalized_question, language, best_similarity, occurrences, status, created_at, last_asked_at
        ) VALUES (?, ?, ?, ?, 1, 'open', ?, ?)
        ON CONFLICT(normalized_question) DO UPDATE SET
          occurrences = unanswered_questions.occurrences + 1,
          best_similarity = excluded.best_similarity,
          language = excluded.language,
          last_asked_at = excluded.last_asked_at,
          status = CASE WHEN unanswered_questions.status = 'dismissed' THEN 'open' ELSE unanswered_questions.status END`
      )
      .run(clean, normalized, language, Number(bestSimilarity.toFixed(4)), now, now);
  }

  public listUnansweredQuestions(statusFilter?: UnansweredStatus | 'all'): UnansweredQuestionEntry[] {
    let rows: UnansweredRow[];
    if (statusFilter && statusFilter !== 'all') {
      rows = this.db
        .prepare(
          'SELECT * FROM unanswered_questions WHERE status = ? ORDER BY occurrences DESC, last_asked_at DESC LIMIT 200'
        )
        .all(statusFilter) as unknown as UnansweredRow[];
    } else {
      rows = this.db
        .prepare(
          `SELECT * FROM unanswered_questions ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'converted' THEN 1 ELSE 2 END, occurrences DESC, last_asked_at DESC LIMIT 200`
        )
        .all() as unknown as UnansweredRow[];
    }

    return rows.map((row) => ({
      id: row.id,
      question: row.question,
      language: (row.language === 'te' || row.language === 'hi' ? row.language : 'en') as SupportedLanguage,
      best_similarity: Number(row.best_similarity ?? 0),
      occurrences: Number(row.occurrences ?? 1),
      status: (row.status === 'converted' || row.status === 'dismissed'
        ? row.status
        : 'open') as UnansweredStatus,
      converted_faq_id: row.converted_faq_id,
      created_at: row.created_at,
      last_asked_at: row.last_asked_at,
    }));
  }

  public getUnansweredQuestionById(id: number): UnansweredQuestionEntry | null {
    const row = this.db
      .prepare('SELECT * FROM unanswered_questions WHERE id = ?')
      .get(id) as unknown as UnansweredRow | undefined;
    if (!row) return null;
    return {
      id: row.id,
      question: row.question,
      language: (row.language === 'te' || row.language === 'hi' ? row.language : 'en') as SupportedLanguage,
      best_similarity: Number(row.best_similarity ?? 0),
      occurrences: Number(row.occurrences ?? 1),
      status: (row.status === 'converted' || row.status === 'dismissed'
        ? row.status
        : 'open') as UnansweredStatus,
      converted_faq_id: row.converted_faq_id,
      created_at: row.created_at,
      last_asked_at: row.last_asked_at,
    };
  }

  public markUnansweredConverted(id: number, faqId: number): boolean {
    const result = this.db
      .prepare(
        "UPDATE unanswered_questions SET status = 'converted', converted_faq_id = ? WHERE id = ?"
      )
      .run(faqId, id);
    return Number(result.changes) > 0;
  }

  public deleteUnansweredQuestion(id: number): boolean {
    const result = this.db.prepare('DELETE FROM unanswered_questions WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  // --- Feature 5: FAQ Popularity Ranking ---
  public incrementFaqHit(faqId: number): void {
    if (!Number.isInteger(faqId) || faqId <= 0) return;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO faq_hits (faq_id, hit_count, last_requested_at)
         VALUES (?, 1, ?)
         ON CONFLICT(faq_id) DO UPDATE SET
           hit_count = faq_hits.hit_count + 1,
           last_requested_at = excluded.last_requested_at`
      )
      .run(faqId, now);
  }

  public getPopularFaqs(allFaqs: FaqItem[], limit = 10): PopularFaqItem[] {
    const rows = this.db
      .prepare('SELECT faq_id, hit_count, last_requested_at FROM faq_hits')
      .all() as unknown as FaqHitRow[];

    const hitMap = new Map<number, { count: number; lastRequestedAt: string }>();
    for (const row of rows) {
      hitMap.set(Number(row.faq_id), {
        count: Number(row.hit_count ?? 0),
        lastRequestedAt: row.last_requested_at,
      });
    }

    return allFaqs
      .map((faq) => {
        const stat = hitMap.get(faq.id);
        return {
          ...faq,
          hit_count: stat?.count ?? 0,
          last_requested_at: stat?.lastRequestedAt ?? null,
        };
      })
      .sort((a, b) => {
        if (b.hit_count !== a.hit_count) return b.hit_count - a.hit_count;
        if (a.last_requested_at && b.last_requested_at) {
          return b.last_requested_at.localeCompare(a.last_requested_at);
        }
        return a.id - b.id;
      })
      .slice(0, limit);
  }

  public resetFaqHits(): void {
    this.db.prepare('DELETE FROM faq_hits').run();
  }

  // --- Feature 6: Contact Support Requests ---
  public createSupportRequest(input: {
    name: string;
    email: string;
    question: string;
  }): SupportRequestEntry {
    const now = new Date().toISOString();
    const cleanName = input.name.trim().slice(0, 120);
    const cleanEmail = input.email.trim().toLowerCase().slice(0, 200);
    const cleanQuestion = input.question.trim().slice(0, 2000);

    const result = this.db
      .prepare(
        `INSERT INTO support_requests (name, email, question, status, created_at, updated_at)
         VALUES (?, ?, ?, 'open', ?, ?)`
      )
      .run(cleanName, cleanEmail, cleanQuestion, now, now);

    const insertedId = Number(result.lastInsertRowid);
    const row = this.db
      .prepare('SELECT * FROM support_requests WHERE id = ?')
      .get(insertedId) as unknown as SupportRequestRow;

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      question: row.question,
      status: row.status === 'resolved' ? 'resolved' : 'open',
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  public listSupportRequests(statusFilter?: SupportRequestStatus | 'all'): SupportRequestEntry[] {
    let rows: SupportRequestRow[];
    if (statusFilter && statusFilter !== 'all') {
      rows = this.db
        .prepare('SELECT * FROM support_requests WHERE status = ? ORDER BY created_at DESC LIMIT 200')
        .all(statusFilter) as unknown as SupportRequestRow[];
    } else {
      rows = this.db
        .prepare(
          `SELECT * FROM support_requests ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, created_at DESC LIMIT 200`
        )
        .all() as unknown as SupportRequestRow[];
    }

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      question: row.question,
      status: row.status === 'resolved' ? 'resolved' : 'open',
      created_at: row.created_at,
      updated_at: row.updated_at,
    }));
  }

  public updateSupportRequestStatus(
    id: number,
    status: SupportRequestStatus
  ): SupportRequestEntry | null {
    const now = new Date().toISOString();
    const result = this.db
      .prepare('UPDATE support_requests SET status = ?, updated_at = ? WHERE id = ?')
      .run(status, now, id);
    if (Number(result.changes) === 0) return null;

    const row = this.db
      .prepare('SELECT * FROM support_requests WHERE id = ?')
      .get(id) as unknown as SupportRequestRow;

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      question: row.question,
      status: row.status === 'resolved' ? 'resolved' : 'open',
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  public deleteSupportRequest(id: number): boolean {
    const result = this.db.prepare('DELETE FROM support_requests WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }
}
