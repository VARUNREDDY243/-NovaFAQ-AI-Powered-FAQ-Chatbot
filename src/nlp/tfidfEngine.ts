import fs from 'fs';
import path from 'path';
import type {
  AnalyticsSummary,
  CategoryCount,
  ChatResponse,
  ConfidenceLevel,
  FaqItem,
  FrequentQuestionStat,
  RecentQueryEvent,
  SupportedLanguage,
} from '../types/chat.ts';

export const DEFAULT_THRESHOLD = 0.2;
export const FALLBACK_MESSAGE =
  "Sorry, I couldn't find a relevant answer. Please try asking another question.";

const ENGLISH_STOP_WORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and',
  'any', 'are', 'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below',
  'between', 'both', 'but', 'by', 'can', 'could', 'did', 'do', 'does', 'doing',
  'down', 'during', 'each', 'few', 'for', 'from', 'further', 'had', 'has',
  'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself',
  'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just',
  'me', 'more', 'most', 'my', 'myself', 'no', 'nor', 'not', 'now', 'of', 'off',
  'on', 'once', 'only', 'or', 'other', 'our', 'ours', 'ourselves', 'out', 'over',
  'own', 'please', 'same', 'she', 'should', 'so', 'some', 'such', 'tell', 'than',
  'that', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there',
  'these', 'they', 'this', 'those', 'through', 'to', 'too', 'under', 'until',
  'up', 'very', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'while',
  'who', 'whom', 'why', 'will', 'with', 'would', 'you', 'your', 'yours',
  'yourself', 'yourselves',
]);

interface PersistedAnalytics {
  total_questions: number;
  answered_questions: number;
  unanswered_questions: number;
  total_similarity_sum: number;
  confidence_breakdown: {
    high: number;
    medium: number;
    low: number;
    none: number;
  };
  language_counts: Record<SupportedLanguage, number>;
  question_counts: Record<string, FrequentQuestionStat>;
  recent_activity: RecentQueryEvent[];
}

function createEmptyAnalytics(): PersistedAnalytics {
  return {
    total_questions: 0,
    answered_questions: 0,
    unanswered_questions: 0,
    total_similarity_sum: 0,
    confidence_breakdown: { high: 0, medium: 0, low: 0, none: 0 },
    language_counts: { en: 0, te: 0, hi: 0 },
    question_counts: {},
    recent_activity: [],
  };
}

export function classifyConfidence(
  similarity: number,
  threshold: number,
  matched: boolean
): ConfidenceLevel {
  if (!matched || similarity < threshold) return 'none';
  if (similarity >= Math.max(0.65, threshold + 0.35)) return 'high';
  if (similarity >= Math.max(0.4, threshold + 0.15)) return 'medium';
  return 'low';
}

function normalizeToken(token: string): string {
  if (token.length <= 3) return token;

  const irregulars: Record<string, string> = {
    studying: 'studi',
    studies: 'studi',
    studied: 'studi',
    study: 'studi',
    learning: 'learn',
    learned: 'learn',
    calculating: 'calcul',
    calculated: 'calcul',
    calculation: 'calcul',
    calculate: 'calcul',
    computing: 'comput',
    computers: 'comput',
    computer: 'comput',
    programming: 'program',
    programs: 'program',
    algorithms: 'algorithm',
    applications: 'applic',
    application: 'applic',
    applying: 'appli',
    apply: 'appli',
    scholarships: 'scholarship',
    internships: 'internship',
    students: 'student',
    questions: 'question',
    chatbots: 'chatbot',
    networks: 'network',
    languages: 'languag',
    language: 'languag',
    intelligence: 'intellig',
    artificial: 'artifici',
    processing: 'process',
    similarity: 'similar',
    preparing: 'prepar',
    prepare: 'prepar',
    preparation: 'prepar',
    managing: 'manag',
    manage: 'manag',
    management: 'manag',
    differences: 'differ',
    difference: 'differ',
    different: 'differ',
    improving: 'improv',
    improve: 'improv',
    habits: 'habit',
    exams: 'exam',
    classes: 'class',
    assignments: 'assign',
    projects: 'project',
    plants: 'plant',
    zones: 'zone',
    lists: 'list',
    tuples: 'tupl',
    tuple: 'tupl',
    resumes: 'resum',
    resume: 'resum',
    cybersecurity: 'cybersecur',
    overfitting: 'overfit',
    preventing: 'prevent',
    working: 'work',
    works: 'work',
  };

  if (irregulars[token]) return irregulars[token];

  let word = token;
  if (word.endsWith('ies') && word.length > 4) {
    word = `${word.slice(0, -3)}i`;
  } else if (word.endsWith('ing') && word.length > 5) {
    word = word.slice(0, -3);
  } else if (word.endsWith('tion') && word.length > 6) {
    word = word.slice(0, -4);
  } else if (word.endsWith('ed') && word.length > 4) {
    word = word.slice(0, -2);
  } else if (word.endsWith('es') && word.length > 4) {
    word = word.slice(0, -2);
  } else if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) {
    word = word.slice(0, -1);
  }

  return word;
}

export function preprocessText(text: string): { normalizedText: string; tokens: string[] } {
  if (!text) return { normalizedText: '', tokens: [] };

  const cleaned = text
    .toLowerCase()
    .trim()
    .replace(/\btf-idf\b/g, 'tfidf')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return { normalizedText: '', tokens: [] };

  const rawTokens = cleaned.split(' ');
  const tokens: string[] = [];

  for (const token of rawTokens) {
    if (!token) continue;
    if (ENGLISH_STOP_WORDS.has(token)) continue;
    if (token.length === 1 && token !== 'o' && token !== 'c') continue;
    tokens.push(normalizeToken(token));
  }

  return {
    normalizedText: tokens.join(' '),
    tokens,
  };
}

function buildNgrams(tokens: string[]): string[] {
  const features: string[] = [...tokens];
  for (let i = 0; i < tokens.length - 1; i++) {
    features.push(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return features;
}

export class TfidfFaqEngine {
  private readonly faqFilePath: string;
  private readonly categoriesFilePath: string;
  private readonly analyticsFilePath: string;

  private faqs: FaqItem[] = [];
  private categoriesList: string[] = [];
  private analytics: PersistedAnalytics = createEmptyAnalytics();

  private vocabulary = new Map<string, number>();
  private idfVector: number[] = [];
  private faqVectors: Map<number, number>[] = [];

  constructor(faqFilePath: string, categoriesFilePath?: string, analyticsFilePath?: string) {
    this.faqFilePath = faqFilePath;
    const baseDir = path.dirname(faqFilePath);
    this.categoriesFilePath = categoriesFilePath ?? path.join(baseDir, 'categories.json');
    this.analyticsFilePath = analyticsFilePath ?? path.join(baseDir, 'analytics.json');
    this.reload();
  }

  public reload(): void {
    const raw = fs.readFileSync(this.faqFilePath, 'utf-8');
    this.faqs = JSON.parse(raw) as FaqItem[];
    this.loadCategories();
    this.loadAnalytics();
    this.fit();
  }

  private loadCategories(): void {
    const fromFaqs = Array.from(new Set(this.faqs.map((f) => f.category.trim()).filter(Boolean)));
    if (fs.existsSync(this.categoriesFilePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.categoriesFilePath, 'utf-8')) as unknown;
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((c): c is string => typeof c === 'string' && c.trim().length > 0);
          const merged = Array.from(new Set([...valid, ...fromFaqs]));
          this.categoriesList = merged;
          return;
        }
      } catch {
        // Fall through to FAQ-derived categories
      }
    }
    this.categoriesList = fromFaqs;
    this.saveCategories();
  }

  private saveCategories(): void {
    fs.writeFileSync(
      this.categoriesFilePath,
      `${JSON.stringify(this.categoriesList, null, 2)}\n`,
      'utf-8'
    );
  }

  private saveFaqs(): void {
    fs.writeFileSync(this.faqFilePath, `${JSON.stringify(this.faqs, null, 2)}\n`, 'utf-8');
  }

  private loadAnalytics(): void {
    if (fs.existsSync(this.analyticsFilePath)) {
      try {
        const parsed = JSON.parse(
          fs.readFileSync(this.analyticsFilePath, 'utf-8')
        ) as Partial<PersistedAnalytics>;
        const empty = createEmptyAnalytics();
        this.analytics = {
          ...empty,
          ...parsed,
          confidence_breakdown: {
            ...empty.confidence_breakdown,
            ...(parsed.confidence_breakdown ?? {}),
          },
          language_counts: {
            ...empty.language_counts,
            ...(parsed.language_counts ?? {}),
          },
          question_counts: parsed.question_counts ?? {},
          recent_activity: Array.isArray(parsed.recent_activity) ? parsed.recent_activity : [],
        };
        return;
      } catch {
        // Fall back to empty analytics
      }
    }
    this.analytics = createEmptyAnalytics();
  }

  private saveAnalytics(): void {
    fs.writeFileSync(
      this.analyticsFilePath,
      `${JSON.stringify(this.analytics, null, 2)}\n`,
      'utf-8'
    );
  }

  private fit(): void {
    this.vocabulary.clear();
    const docFeatures: string[][] = this.faqs.map((faq) => {
      const { tokens } = preprocessText(faq.question);
      return buildNgrams(tokens);
    });

    const docCount = docFeatures.length;
    const documentFreq = new Map<string, number>();

    for (const features of docFeatures) {
      const uniqueTerms = new Set(features);
      for (const term of uniqueTerms) {
        if (!this.vocabulary.has(term)) {
          this.vocabulary.set(term, this.vocabulary.size);
        }
        documentFreq.set(term, (documentFreq.get(term) ?? 0) + 1);
      }
    }

    this.idfVector = new Array(this.vocabulary.size).fill(1);
    for (const [term, index] of this.vocabulary.entries()) {
      const df = documentFreq.get(term) ?? 0;
      this.idfVector[index] = Math.log((1 + docCount) / (1 + df)) + 1;
    }

    this.faqVectors = docFeatures.map((features) => this.vectorizeFeatures(features));
  }

  private vectorizeFeatures(features: string[]): Map<number, number> {
    const termCounts = new Map<number, number>();
    for (const term of features) {
      const idx = this.vocabulary.get(term);
      if (idx !== undefined) {
        termCounts.set(idx, (termCounts.get(idx) ?? 0) + 1);
      }
    }

    const tfidf = new Map<number, number>();
    let normSquared = 0;

    for (const [idx, tf] of termCounts.entries()) {
      const weight = tf * this.idfVector[idx];
      tfidf.set(idx, weight);
      normSquared += weight * weight;
    }

    const norm = Math.sqrt(normSquared);
    if (norm > 0) {
      for (const [idx, weight] of tfidf.entries()) {
        tfidf.set(idx, weight / norm);
      }
    }

    return tfidf;
  }

  private cosineSimilarity(vecA: Map<number, number>, vecB: Map<number, number>): number {
    if (vecA.size === 0 || vecB.size === 0) return 0;
    let dot = 0;
    const [smaller, larger] = vecA.size <= vecB.size ? [vecA, vecB] : [vecB, vecA];
    for (const [idx, valA] of smaller.entries()) {
      const valB = larger.get(idx);
      if (valB !== undefined) {
        dot += valA * valB;
      }
    }
    return dot;
  }

  public getFaqs(category?: string): FaqItem[] {
    if (!category || category.toLowerCase() === 'all') {
      return this.faqs;
    }
    const lower = category.toLowerCase();
    return this.faqs.filter((item) => item.category.toLowerCase() === lower);
  }

  public getCategories(): CategoryCount[] {
    const counts = new Map<string, number>();
    for (const name of this.categoriesList) {
      counts.set(name, 0);
    }
    for (const faq of this.faqs) {
      counts.set(faq.category, (counts.get(faq.category) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }

  public addCategory(nameRaw: string): CategoryCount[] {
    const name = nameRaw.trim();
    if (!name || name.length > 60) {
      throw new Error('Category name must be between 1 and 60 characters.');
    }
    if (this.categoriesList.some((c) => c.toLowerCase() === name.toLowerCase())) {
      throw new Error(`Category "${name}" already exists.`);
    }
    this.categoriesList.push(name);
    this.saveCategories();
    return this.getCategories();
  }

  public renameCategory(oldNameRaw: string, newNameRaw: string): CategoryCount[] {
    const oldName = oldNameRaw.trim();
    const newName = newNameRaw.trim();
    if (!newName || newName.length > 60) {
      throw new Error('New category name must be between 1 and 60 characters.');
    }
    const idx = this.categoriesList.findIndex((c) => c.toLowerCase() === oldName.toLowerCase());
    if (idx === -1) {
      throw new Error(`Category "${oldName}" was not found.`);
    }
    if (
      this.categoriesList.some(
        (c, i) => i !== idx && c.toLowerCase() === newName.toLowerCase()
      )
    ) {
      throw new Error(`Category "${newName}" already exists.`);
    }

    const exactOld = this.categoriesList[idx];
    this.categoriesList[idx] = newName;
    for (const faq of this.faqs) {
      if (faq.category.toLowerCase() === exactOld.toLowerCase()) {
        faq.category = newName;
      }
    }
    this.saveCategories();
    this.saveFaqs();
    this.fit();
    return this.getCategories();
  }

  public deleteCategory(nameRaw: string, reassignTo?: string): CategoryCount[] {
    const name = nameRaw.trim();
    const idx = this.categoriesList.findIndex((c) => c.toLowerCase() === name.toLowerCase());
    if (idx === -1) {
      throw new Error(`Category "${name}" was not found.`);
    }

    const affected = this.faqs.filter((f) => f.category.toLowerCase() === name.toLowerCase());
    if (affected.length > 0) {
      const target = reassignTo?.trim();
      if (!target || target.toLowerCase() === name.toLowerCase()) {
        throw new Error(
          `Category "${name}" still has ${affected.length} FAQ(s). Select another category to reassign them first.`
        );
      }
      if (!this.categoriesList.some((c) => c.toLowerCase() === target.toLowerCase())) {
        throw new Error(`Reassignment category "${target}" does not exist.`);
      }
      for (const faq of affected) {
        faq.category = target;
      }
      this.saveFaqs();
    }

    this.categoriesList.splice(idx, 1);
    this.saveCategories();
    this.fit();
    return this.getCategories();
  }

  public addFaq(category: string, question: string, answer: string): FaqItem {
    const cleanCategory = category.trim();
    const cleanQuestion = question.trim();
    const cleanAnswer = answer.trim();

    if (!this.categoriesList.some((c) => c.toLowerCase() === cleanCategory.toLowerCase())) {
      this.categoriesList.push(cleanCategory);
      this.saveCategories();
    }

    const nextId = this.faqs.reduce((maxId, item) => Math.max(maxId, item.id), 0) + 1;
    const newFaq: FaqItem = {
      id: nextId,
      category: cleanCategory,
      question: cleanQuestion,
      answer: cleanAnswer,
    };
    this.faqs.push(newFaq);
    this.saveFaqs();
    this.fit();
    return newFaq;
  }

  public updateFaq(
    id: number,
    updates: { category: string; question: string; answer: string }
  ): FaqItem {
    const faq = this.faqs.find((item) => item.id === id);
    if (!faq) {
      throw new Error(`FAQ #${id} not found.`);
    }
    const cleanCategory = updates.category.trim();
    if (!this.categoriesList.some((c) => c.toLowerCase() === cleanCategory.toLowerCase())) {
      this.categoriesList.push(cleanCategory);
      this.saveCategories();
    }
    faq.category = cleanCategory;
    faq.question = updates.question.trim();
    faq.answer = updates.answer.trim();
    this.saveFaqs();
    this.fit();
    return faq;
  }

  public deleteFaq(id: number): boolean {
    const idx = this.faqs.findIndex((item) => item.id === id);
    if (idx === -1) return false;
    this.faqs.splice(idx, 1);
    this.saveFaqs();
    this.fit();
    return true;
  }

  public match(
    englishQuery: string,
    options?: {
      threshold?: number;
      originalQuestion?: string;
      language?: SupportedLanguage;
    }
  ): ChatResponse {
    const threshold = options?.threshold ?? DEFAULT_THRESHOLD;
    const language: SupportedLanguage = options?.language ?? 'en';
    const displayQuestion = (options?.originalQuestion ?? englishQuery).trim();

    const { tokens } = preprocessText(englishQuery);
    const timestamp = new Date().toISOString();

    let bestIndex = -1;
    let bestScore = 0;

    const scoredIndices: Array<{ index: number; score: number }> = [];
    if (tokens.length > 0 && this.faqs.length > 0) {
      const queryVector = this.vectorizeFeatures(buildNgrams(tokens));
      for (let i = 0; i < this.faqVectors.length; i++) {
        const score = this.cosineSimilarity(queryVector, this.faqVectors[i]);
        scoredIndices.push({ index: i, score });
        if (score > bestScore) {
          bestScore = score;
          bestIndex = i;
        }
      }
    }

    const matched = bestIndex !== -1 && bestScore >= threshold;
    const roundedScore = Number(bestScore.toFixed(4));
    const confidenceLevel = classifyConfidence(bestScore, threshold, matched);
    const bestFaq = matched ? this.faqs[bestIndex] : null;

    // Derive up to 3 related follow-up questions from the actual FAQ dataset
    const relatedSet = new Set<string>();
    const sortedSecondary = scoredIndices
      .filter((entry) => entry.index !== bestIndex && entry.score > 0.05)
      .sort((a, b) => b.score - a.score);

    for (const entry of sortedSecondary) {
      if (relatedSet.size >= 3) break;
      relatedSet.add(this.faqs[entry.index].question);
    }

    if (bestFaq && relatedSet.size < 3) {
      for (const faq of this.faqs) {
        if (relatedSet.size >= 3) break;
        if (faq.id !== bestFaq.id && faq.category === bestFaq.category) {
          relatedSet.add(faq.question);
        }
      }
    }

    if (relatedSet.size < 3) {
      for (const faq of this.faqs) {
        if (relatedSet.size >= 3) break;
        if (!bestFaq || faq.id !== bestFaq.id) {
          relatedSet.add(faq.question);
        }
      }
    }

    this.recordAnalytics({
      displayQuestion,
      matchedFaqQuestion: bestFaq?.question ?? null,
      matched,
      similarity: roundedScore,
      confidenceLevel,
      category: bestFaq?.category ?? null,
      language,
      timestamp,
    });

    return {
      answer: bestFaq ? bestFaq.answer : FALLBACK_MESSAGE,
      english_answer: bestFaq ? bestFaq.answer : FALLBACK_MESSAGE,
      matched,
      faq_id: bestFaq?.id,
      matched_question: bestFaq?.question ?? null,
      category: bestFaq?.category ?? null,
      similarity: roundedScore,
      confidence_level: confidenceLevel,
      threshold,
      language,
      personality: 'friendly',
      translated_query: language !== 'en' ? englishQuery : null,
      processed_tokens: tokens,
      related_questions: Array.from(relatedSet),
      conversation_id: '',
      message_id: '',
      timestamp,
    };
  }

  public suggestRelated(query: string, limit = 3): Array<{ id: number; category: string; question: string; similarity: number }> {
    const clean = query.trim();
    if (!clean || this.faqs.length === 0) return [];

    const { tokens } = preprocessText(clean);
    if (tokens.length === 0) return [];

    const queryVector = this.vectorizeFeatures(buildNgrams(tokens));
    const scored = this.faqVectors
      .map((vec, index) => ({
        faq: this.faqs[index],
        score: this.cosineSimilarity(queryVector, vec),
      }))
      .filter((entry) => entry.score > 0.06)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return scored.map((entry) => ({
      id: entry.faq.id,
      category: entry.faq.category,
      question: entry.faq.question,
      similarity: Number(entry.score.toFixed(4)),
    }));
  }

  private recordAnalytics(event: {
    displayQuestion: string;
    matchedFaqQuestion: string | null;
    matched: boolean;
    similarity: number;
    confidenceLevel: ConfidenceLevel;
    category: string | null;
    language: SupportedLanguage;
    timestamp: string;
  }): void {
    this.analytics.total_questions += 1;
    this.analytics.language_counts[event.language] =
      (this.analytics.language_counts[event.language] ?? 0) + 1;
    this.analytics.confidence_breakdown[event.confidenceLevel] += 1;

    if (event.matched) {
      this.analytics.answered_questions += 1;
      this.analytics.total_similarity_sum += event.similarity;
    } else {
      this.analytics.unanswered_questions += 1;
    }

    // Group frequent questions by matched canonical FAQ when answered, or normalized user prompt when unanswered
    const canonicalLabel = event.matchedFaqQuestion ?? event.displayQuestion;
    const key = canonicalLabel.toLowerCase().trim();
    if (key) {
      const existing = this.analytics.question_counts[key];
      if (existing) {
        existing.count += 1;
        existing.last_asked = event.timestamp;
        existing.matched = event.matched;
        existing.category = event.category;
      } else {
        this.analytics.question_counts[key] = {
          question: canonicalLabel,
          count: 1,
          matched: event.matched,
          category: event.category,
          last_asked: event.timestamp,
        };
      }
    }

    this.analytics.recent_activity.unshift({
      question: event.displayQuestion,
      matched: event.matched,
      similarity: event.similarity,
      confidence_level: event.confidenceLevel,
      category: event.category,
      language: event.language,
      timestamp: event.timestamp,
    });
    if (this.analytics.recent_activity.length > 25) {
      this.analytics.recent_activity = this.analytics.recent_activity.slice(0, 25);
    }

    this.saveAnalytics();
  }

  public getAnalytics(): AnalyticsSummary {
    const total = this.analytics.total_questions;
    const answered = this.analytics.answered_questions;
    const frequentQuestions = Object.values(this.analytics.question_counts)
      .sort((a, b) => b.count - a.count || b.last_asked.localeCompare(a.last_asked))
      .slice(0, 10);

    return {
      total_faqs: this.faqs.length,
      total_questions: total,
      answered_questions: answered,
      unanswered_questions: this.analytics.unanswered_questions,
      success_rate: total > 0 ? Number(((answered / total) * 100).toFixed(1)) : 0,
      average_similarity:
        answered > 0
          ? Number((this.analytics.total_similarity_sum / answered).toFixed(4))
          : 0,
      confidence_breakdown: { ...this.analytics.confidence_breakdown },
      language_counts: { ...this.analytics.language_counts },
      frequent_questions: frequentQuestions,
      recent_activity: this.analytics.recent_activity.slice(0, 15),
      categories: this.getCategories(),
    };
  }

  public resetAnalytics(): AnalyticsSummary {
    this.analytics = createEmptyAnalytics();
    this.saveAnalytics();
    return this.getAnalytics();
  }
}

export function createDefaultFaqEngine(): TfidfFaqEngine {
  const faqPath = path.resolve(process.cwd(), 'backend', 'faqs.json');
  return new TfidfFaqEngine(faqPath);
}
