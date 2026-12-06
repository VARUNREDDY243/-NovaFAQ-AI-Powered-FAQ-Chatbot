import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { SupportedLanguage } from '../types/chat.ts';

const LANGUAGE_NAMES: Record<SupportedLanguage, string> = {
  en: 'English',
  te: 'Telugu',
  hi: 'Hindi',
};

const translationCache = new Map<string, string>();
let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Translation service requires GEMINI_API_KEY to be configured on the server.'
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return value === 'en' || value === 'te' || value === 'hi';
}

/**
 * Translates text cleanly between English, Telugu, and Hindi using server-side Gemini.
 * Preserves technical terms (TF-IDF, AI, GPA, HTTP, Python, etc.) and caches repeated outputs.
 */
export async function translateText(
  text: string,
  sourceLang: SupportedLanguage,
  targetLang: SupportedLanguage
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed || sourceLang === targetLang) {
    return trimmed;
  }

  const cacheKey = `${sourceLang}->${targetLang}:${trimmed}`;
  const cached = translationCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const ai = getGeminiClient();
  const sourceLabel = LANGUAGE_NAMES[sourceLang];
  const targetLabel = LANGUAGE_NAMES[targetLang];

  const prompt =
    targetLang === 'en'
      ? `Translate the following ${sourceLabel} user question into natural, concise English for FAQ search matching. Preserve standard technical acronyms (AI, NLP, TF-IDF, GPA, API, HTTP, HTTPS, IoT, STEM, Python, Flask, Git, Big O). Return ONLY the translated English text with no quotes or explanations.\n\nText: ${trimmed}`
      : `Translate the following ${sourceLabel} FAQ answer into clear, natural ${targetLabel} using native ${targetLabel} script. Keep well-known technical terms readable and accurate. Return ONLY the translated ${targetLabel} text with no quotes, markdown, or extra commentary.\n\nText: ${trimmed}`;

  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      });

      const translated = (response.text ?? '').trim();
      if (!translated) {
        throw new Error(`Translation to ${targetLabel} returned an empty response.`);
      }

      // Bound cache size cleanly
      if (translationCache.size > 500) {
        const firstKey = translationCache.keys().next().value;
        if (firstKey) translationCache.delete(firstKey);
      }
      translationCache.set(cacheKey, translated);
      return translated;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Translation to ${targetLabel} failed.`);
}
