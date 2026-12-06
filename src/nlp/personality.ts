import type { ChatbotPersonality } from '../types/chat.ts';

export const DEFAULT_PERSONALITY: ChatbotPersonality = 'friendly';

export function isValidPersonality(value: unknown): value is ChatbotPersonality {
  return value === 'friendly' || value === 'professional' || value === 'simple';
}

/**
 * Shapes the presentation tone of an FAQ answer while preserving
 * the exact factual content and meaning without alteration.
 */
export function formatAnswerWithPersonality(
  rawAnswer: string,
  personality: ChatbotPersonality,
  options: {
    matched: boolean;
    category?: string | null;
  }
): string {
  const cleanAnswer = rawAnswer.trim();

  if (!options.matched) {
    if (personality === 'friendly') {
      return `${cleanAnswer} You can also try one of the suggested topics or reach out via Contact Support — I'm happy to help!`;
    }
    if (personality === 'simple') {
      return `${cleanAnswer} Try shorter keywords or submit your question using Contact Support.`;
    }
    return cleanAnswer;
  }

  if (personality === 'friendly') {
    return `Great question! Here is what you need to know:\n\n${cleanAnswer}\n\nLet me know if you'd like to explore any of the related questions below!`;
  }

  if (personality === 'simple') {
    // Split multi-sentence answers into crisp, easy-to-read bullet lines without changing meaning
    const sentences = cleanAnswer
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (sentences.length >= 2) {
      const bullets = sentences.map((s) => `• ${s}`).join('\n');
      return `In simple terms:\n${bullets}`;
    }
    return `In simple terms: ${cleanAnswer}`;
  }

  // 'professional'
  const prefix = options.category ? `Topic — ${options.category}:\n\n` : '';
  return `${prefix}${cleanAnswer}`;
}
