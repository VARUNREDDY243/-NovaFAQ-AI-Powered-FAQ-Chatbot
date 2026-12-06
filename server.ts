import crypto from 'crypto';
import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { AdminAuthManager, extractBearerToken } from './src/nlp/adminAuth.ts';
import {
  DEFAULT_PERSONALITY,
  formatAnswerWithPersonality,
  isValidPersonality,
} from './src/nlp/personality.ts';
import { ChatbotSqliteStore } from './src/nlp/sqliteStore.ts';
import { createDefaultFaqEngine, DEFAULT_THRESHOLD } from './src/nlp/tfidfEngine.ts';
import { isSupportedLanguage, translateText } from './src/nlp/translator.ts';
import type {
  ChatbotPersonality,
  FeedbackRating,
  SupportedLanguage,
  SupportRequestStatus,
  UnansweredStatus,
} from './src/types/chat.ts';

const PORT = Number(process.env.PORT) || 3000;
const FLASK_API_URL = process.env.FLASK_API_URL?.trim().replace(/\/$/, '') || '';
const IS_PROD = process.env.NODE_ENV === 'production';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function proxyToFlask(
  req: express.Request,
  res: express.Response,
  apiPath: string
): Promise<boolean> {
  if (!FLASK_API_URL) return false;

  try {
    const queryIndex = req.originalUrl.indexOf('?');
    const queryString = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
    const targetUrl = `${FLASK_API_URL}${apiPath}${queryString}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const authHeader = req.header('Authorization');
    if (authHeader) {
      headers.Authorization = authHeader;
    }

    const response = await fetch(targetUrl, {
      method: req.method,
      headers,
      body:
        req.method === 'GET' || req.method === 'HEAD'
          ? undefined
          : JSON.stringify(req.body ?? {}),
    });

    const data = await response.json();
    res.status(response.status).json(data);
    return true;
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const engine = createDefaultFaqEngine();
  const adminAuth = new AdminAuthManager();
  const sqliteStore = new ChatbotSqliteStore();

  const requireAdminAuth: express.RequestHandler = (req, res, next) => {
    const token = extractBearerToken(req.header('Authorization'));
    const session = adminAuth.verifyToken(token);
    if (!session) {
      res.status(401).json({ error: 'Admin authentication required. Please sign in.' });
      return;
    }
    next();
  };

  // --- Health ---
  app.get('/api/health', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/health')) return;
    res.json({
      status: 'online',
      engine: 'TF-IDF + Cosine Similarity NLP Engine',
      total_faqs: engine.getFaqs().length,
      default_threshold: DEFAULT_THRESHOLD,
      languages: ['en', 'te', 'hi'],
      personalities: ['friendly', 'professional', 'simple'],
    });
  });

  // --- Admin Auth ---
  app.get('/api/admin/status', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/admin/status')) return;
    const token = extractBearerToken(req.header('Authorization'));
    const session = adminAuth.verifyToken(token);
    res.json({
      configured: adminAuth.isConfigured(),
      authenticated: Boolean(session),
      username: session?.username ?? null,
      using_env_password: adminAuth.isUsingEnvPassword(),
    });
  });

  app.post('/api/admin/setup', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/admin/setup')) return;
    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    try {
      const result = adminAuth.setupFirstAdmin(username, password);
      res.status(201).json({
        token: result.token,
        username: result.username,
        configured: true,
        authenticated: true,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to complete admin setup.';
      const status = message.includes('already configured') ? 409 : 400;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/admin/login', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/admin/login')) return;
    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!adminAuth.isConfigured()) {
      res.status(409).json({
        error: 'Admin credentials have not been set up yet. Complete first-run setup first.',
      });
      return;
    }

    const session = adminAuth.login(username, password);
    if (!session) {
      res.status(401).json({ error: 'Invalid admin username or password.' });
      return;
    }

    res.json({
      token: session.token,
      username: session.username,
      authenticated: true,
    });
  });

  app.post('/api/admin/logout', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/admin/logout')) return;
    const token = extractBearerToken(req.header('Authorization'));
    adminAuth.revokeToken(token);
    res.json({ authenticated: false });
  });

  // --- FAQs, Popularity Ranking & Smart Suggestions ---
  app.get('/api/faqs', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/faqs')) return;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    res.json({
      faqs: engine.getFaqs(category),
      total: engine.getFaqs().length,
      categories: engine.getCategories(),
    });
  });

  app.get('/api/faqs/popular', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/faqs/popular')) return;
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(25, Math.floor(rawLimit))) : 10;
    const popularFaqs = sqliteStore.getPopularFaqs(engine.getFaqs(), limit);
    res.json({
      faqs: popularFaqs,
      total: popularFaqs.length,
    });
  });

  app.get('/api/suggestions', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/suggestions')) return;
    const allFaqs = engine.getFaqs();
    const byCategory: Record<string, string[]> = {};
    for (const faq of allFaqs) {
      if (!byCategory[faq.category]) {
        byCategory[faq.category] = [];
      }
      if (byCategory[faq.category].length < 4) {
        byCategory[faq.category].push(faq.question);
      }
    }
    const popular = sqliteStore
      .getPopularFaqs(allFaqs, 6)
      .filter((item) => item.hit_count > 0)
      .map((item) => item.question);

    res.json({
      by_category: byCategory,
      popular,
      categories: engine.getCategories(),
    });
  });

  app.get('/api/suggestions/related', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/suggestions/related')) return;
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const suggestions = engine.suggestRelated(query, 3);
    res.json({ suggestions });
  });

  app.post(
    '/api/faqs',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, '/api/faqs')) return;
      next();
    },
    requireAdminAuth,
    (req, res) => {
      const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      const answer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';

      if (!category || !question || !answer) {
        res.status(400).json({ error: 'Category, question, and answer are all required.' });
        return;
      }

      try {
        const faq = engine.addFaq(category, question, answer);
        res.status(201).json({
          faq,
          total_faqs: engine.getFaqs().length,
          categories: engine.getCategories(),
        });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to save new FAQ entry.',
        });
      }
    }
  );

  app.put(
    '/api/faqs/:id',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, `/api/faqs/${encodeURIComponent(req.params.id)}`)) return;
      next();
    },
    requireAdminAuth,
    (req, res) => {
      const id = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid FAQ ID.' });
        return;
      }

      const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      const answer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';

      if (!category || !question || !answer) {
        res.status(400).json({ error: 'Category, question, and answer are all required.' });
        return;
      }

      try {
        const updated = engine.updateFaq(id, { category, question, answer });
        res.json({
          faq: updated,
          total_faqs: engine.getFaqs().length,
          categories: engine.getCategories(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update FAQ.';
        res.status(msg.includes('not found') ? 404 : 500).json({ error: msg });
      }
    }
  );

  app.delete(
    '/api/faqs/:id',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, `/api/faqs/${encodeURIComponent(req.params.id)}`)) return;
      next();
    },
    requireAdminAuth,
    (req, res) => {
      const id = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid FAQ ID.' });
        return;
      }

      const deleted = engine.deleteFaq(id);
      if (!deleted) {
        res.status(404).json({ error: `FAQ #${id} not found.` });
        return;
      }

      res.json({
        deleted_id: id,
        total_faqs: engine.getFaqs().length,
        categories: engine.getCategories(),
      });
    }
  );

  // --- Categories ---
  app.get('/api/categories', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/categories')) return;
    res.json({ categories: engine.getCategories() });
  });

  app.post(
    '/api/categories',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, '/api/categories')) return;
      next();
    },
    requireAdminAuth,
    (req, res) => {
      const name = typeof req.body?.name === 'string' ? req.body.name : '';
      try {
        const categories = engine.addCategory(name);
        res.status(201).json({ categories });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to add category.' });
      }
    }
  );

  app.put(
    '/api/categories/:name',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, `/api/categories/${encodeURIComponent(req.params.name)}`)) return;
      next();
    },
    requireAdminAuth,
    (req, res) => {
      const newName = typeof req.body?.name === 'string' ? req.body.name : '';
      try {
        const categories = engine.renameCategory(req.params.name, newName);
        res.json({ categories, faqs: engine.getFaqs() });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to rename category.' });
      }
    }
  );

  app.delete(
    '/api/categories/:name',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, `/api/categories/${encodeURIComponent(req.params.name)}`)) return;
      next();
    },
    requireAdminAuth,
    (req, res) => {
      const reassignTo = typeof req.body?.reassignTo === 'string' ? req.body.reassignTo : undefined;
      try {
        const categories = engine.deleteCategory(req.params.name, reassignTo);
        res.json({ categories, faqs: engine.getFaqs() });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to delete category.' });
      }
    }
  );

  // --- Multilingual TF-IDF Chat Endpoint (Personality + Popularity Hits + Unanswered Tracker) ---
  app.post('/api/chat', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/chat')) return;
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (!message) {
      res.status(400).json({ error: 'Question cannot be empty.' });
      return;
    }

    const rawThreshold = Number(req.body?.threshold);
    const threshold = Number.isFinite(rawThreshold)
      ? Math.max(0.05, Math.min(0.95, rawThreshold))
      : DEFAULT_THRESHOLD;

    const language: SupportedLanguage = isSupportedLanguage(req.body?.language)
      ? req.body.language
      : 'en';

    const personality: ChatbotPersonality = isValidPersonality(req.body?.personality)
      ? req.body.personality
      : DEFAULT_PERSONALITY;

    const requestedConvId =
      typeof req.body?.conversation_id === 'string' ? req.body.conversation_id : null;

    try {
      let queryForMatching = message;
      if (language !== 'en') {
        queryForMatching = await translateText(message, language, 'en');
      }

      const result = engine.match(queryForMatching, {
        threshold,
        originalQuestion: message,
        language,
      });

      // Apply selected personality style while preserving exact FAQ answer meaning
      const styledEnglishAnswer = formatAnswerWithPersonality(result.answer, personality, {
        matched: result.matched,
        category: result.category,
      });
      result.english_answer = styledEnglishAnswer;
      result.personality = personality;

      if (language !== 'en') {
        result.answer = await translateText(styledEnglishAnswer, 'en', language);
      } else {
        result.answer = styledEnglishAnswer;
      }

      // Record FAQ popularity hit OR log unanswered question for admin review
      if (result.matched && result.faq_id) {
        sqliteStore.incrementFaqHit(result.faq_id);
      } else {
        sqliteStore.recordUnansweredQuestion(message, language, result.similarity);
      }

      const conversationId = sqliteStore.ensureConversation(requestedConvId, message, language);
      const userTimestamp = new Date(Date.now() - 1).toISOString();
      const userMessageId = `usr_${crypto.randomBytes(8).toString('hex')}`;
      const botMessageId = `bot_${crypto.randomBytes(8).toString('hex')}`;

      sqliteStore.saveMessage(conversationId, {
        id: userMessageId,
        sender: 'user',
        text: message,
        timestamp: userTimestamp,
        language,
      });

      sqliteStore.saveMessage(conversationId, {
        id: botMessageId,
        sender: 'bot',
        text: result.answer,
        timestamp: result.timestamp,
        language,
        personality,
        matched: result.matched,
        faqId: result.faq_id ?? null,
        matchedQuestion: result.matched_question,
        category: result.category,
        similarity: result.similarity,
        confidenceLevel: result.confidence_level,
        threshold: result.threshold,
        translatedQuery: result.translated_query,
        processedTokens: result.processed_tokens,
        relatedQuestions: result.related_questions,
      });

      result.conversation_id = conversationId;
      result.message_id = botMessageId;
      res.json(result);
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : 'Failed to process multilingual FAQ request.';
      res.status(502).json({ error: errorMessage });
    }
  });

  // --- Feature 4: Unanswered Question Tracker (Admin-Protected) ---
  app.get(
    '/api/unanswered',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, '/api/unanswered')) return;
      next();
    },
    requireAdminAuth,
    (req, res) => {
      const rawStatus = typeof req.query.status === 'string' ? req.query.status : 'all';
      const status: UnansweredStatus | 'all' =
        rawStatus === 'open' || rawStatus === 'converted' || rawStatus === 'dismissed'
          ? rawStatus
          : 'all';
      const items = sqliteStore.listUnansweredQuestions(status);
      res.json({
        unanswered: items,
        total: items.length,
        open_count: items.filter((item) => item.status === 'open').length,
      });
    }
  );

  app.post(
    '/api/unanswered/:id/convert',
    async (req, res, next) => {
      if (
        await proxyToFlask(
          req,
          res,
          `/api/unanswered/${encodeURIComponent(req.params.id)}/convert`
        )
      ) {
        return;
      }
      next();
    },
    requireAdminAuth,
    (req, res) => {
      const id = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid unanswered question ID.' });
        return;
      }

      const existing = sqliteStore.getUnansweredQuestionById(id);
      if (!existing) {
        res.status(404).json({ error: 'Unanswered question not found.' });
        return;
      }

      const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
      const question =
        typeof req.body?.question === 'string' && req.body.question.trim()
          ? req.body.question.trim()
          : existing.question;
      const answer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';

      if (!category || !question || !answer) {
        res.status(400).json({ error: 'Category, question, and answer are required to convert.' });
        return;
      }

      try {
        const createdFaq = engine.addFaq(category, question, answer);
        sqliteStore.markUnansweredConverted(id, createdFaq.id);
        res.status(201).json({
          faq: createdFaq,
          converted_id: id,
          total_faqs: engine.getFaqs().length,
          categories: engine.getCategories(),
        });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to convert unanswered question.',
        });
      }
    }
  );

  app.delete(
    '/api/unanswered/:id',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, `/api/unanswered/${encodeURIComponent(req.params.id)}`)) {
        return;
      }
      next();
    },
    requireAdminAuth,
    (req, res) => {
      const id = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid unanswered question ID.' });
        return;
      }

      const deleted = sqliteStore.deleteUnansweredQuestion(id);
      if (!deleted) {
        res.status(404).json({ error: 'Unanswered question not found.' });
        return;
      }
      res.json({ deleted_id: id });
    }
  );

  // --- Feature 6: Contact Support Requests ---
  app.post('/api/support', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/support')) return;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';

    if (name.length < 2 || name.length > 120) {
      res.status(400).json({ error: 'Please enter your name (2–120 characters).' });
      return;
    }
    if (!EMAIL_REGEX.test(email) || email.length > 200) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (question.length < 5 || question.length > 2000) {
      res.status(400).json({ error: 'Please describe your question (at least 5 characters).' });
      return;
    }

    try {
      const saved = sqliteStore.createSupportRequest({ name, email, question });
      res.status(201).json({
        request: saved,
        message: 'Your support request has been submitted! Our team will review it shortly.',
      });
    } catch {
      res.status(500).json({ error: 'Unable to submit your support request right now.' });
    }
  });

  app.get(
    '/api/support',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, '/api/support')) return;
      next();
    },
    requireAdminAuth,
    (req, res) => {
      const rawStatus = typeof req.query.status === 'string' ? req.query.status : 'all';
      const status: SupportRequestStatus | 'all' =
        rawStatus === 'open' || rawStatus === 'resolved' ? rawStatus : 'all';
      const requests = sqliteStore.listSupportRequests(status);
      res.json({
        requests,
        total: requests.length,
        open_count: requests.filter((r) => r.status === 'open').length,
      });
    }
  );

  app.put(
    '/api/support/:id',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, `/api/support/${encodeURIComponent(req.params.id)}`)) return;
      next();
    },
    requireAdminAuth,
    (req, res) => {
      const id = Number.parseInt(req.params.id, 10);
      const status = req.body?.status;
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid support request ID.' });
        return;
      }
      if (status !== 'open' && status !== 'resolved') {
        res.status(400).json({ error: "Status must be 'open' or 'resolved'." });
        return;
      }
      const updated = sqliteStore.updateSupportRequestStatus(id, status);
      if (!updated) {
        res.status(404).json({ error: 'Support request not found.' });
        return;
      }
      res.json({ request: updated });
    }
  );

  app.delete(
    '/api/support/:id',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, `/api/support/${encodeURIComponent(req.params.id)}`)) return;
      next();
    },
    requireAdminAuth,
    (req, res) => {
      const id = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid support request ID.' });
        return;
      }
      const deleted = sqliteStore.deleteSupportRequest(id);
      if (!deleted) {
        res.status(404).json({ error: 'Support request not found.' });
        return;
      }
      res.json({ deleted_id: id });
    }
  );

  // --- Feedback System (SQLite persistent) ---
  app.post('/api/feedback', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/feedback')) return;
    const messageId = typeof req.body?.message_id === 'string' ? req.body.message_id.trim() : '';
    const conversationId =
      typeof req.body?.conversation_id === 'string' ? req.body.conversation_id.trim() : null;
    const faqId = Number.isInteger(req.body?.faq_id) ? Number(req.body.faq_id) : null;
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const answer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';
    const rating = req.body?.rating;
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';

    if (!messageId || (rating !== 'like' && rating !== 'dislike')) {
      res.status(400).json({ error: "Valid 'message_id' and rating ('like' or 'dislike') are required." });
      return;
    }

    try {
      const saved = sqliteStore.saveFeedback({
        messageId,
        conversationId,
        faqId,
        question: question || 'User query',
        answer: answer || '',
        rating: rating as FeedbackRating,
        comment,
      });
      res.status(201).json({
        feedback: saved,
        message: 'Thank you for your feedback!',
      });
    } catch {
      res.status(500).json({ error: 'Failed to save feedback.' });
    }
  });

  app.get(
    '/api/feedback/summary',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, '/api/feedback/summary')) return;
      next();
    },
    requireAdminAuth,
    (_req, res) => {
      res.json(sqliteStore.getFeedbackSummary());
    }
  );

  // --- Persistent Chat History & Search ---
  app.get('/api/history', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/history')) return;
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const conversations = sqliteStore.listConversations(q);
    res.json({ conversations, total: conversations.length });
  });

  app.get('/api/history/:id', async (req, res) => {
    if (await proxyToFlask(req, res, `/api/history/${encodeURIComponent(req.params.id)}`)) return;
    const detail = sqliteStore.getConversation(req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json(detail);
  });

  app.delete('/api/history/:id', async (req, res) => {
    if (await proxyToFlask(req, res, `/api/history/${encodeURIComponent(req.params.id)}`)) return;
    const deleted = sqliteStore.deleteConversation(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ deleted_id: req.params.id });
  });

  app.delete('/api/history', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/history')) return;
    const cleared = sqliteStore.clearAllConversations();
    res.json({ cleared_count: cleared });
  });

  // --- Analytics ---
  app.get('/api/analytics', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/analytics')) return;
    res.json(engine.getAnalytics());
  });

  app.get('/api/stats', async (req, res) => {
    if (await proxyToFlask(req, res, '/api/stats')) return;
    const summary = engine.getAnalytics();
    res.json({
      total_faqs: summary.total_faqs,
      questions_asked: summary.total_questions,
      matched_answers: summary.answered_questions,
      fallback_answers: summary.unanswered_questions,
      average_similarity: summary.average_similarity,
      categories: summary.categories,
    });
  });

  app.post(
    '/api/analytics/reset',
    async (req, res, next) => {
      if (await proxyToFlask(req, res, '/api/analytics/reset')) return;
      next();
    },
    requireAdminAuth,
    (_req, res) => {
      sqliteStore.resetFaqHits();
      res.json(engine.resetAnalytics());
    }
  );

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NovaFAQ server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
