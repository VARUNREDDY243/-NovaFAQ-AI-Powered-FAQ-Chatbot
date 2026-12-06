import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  LifeBuoy,
  ShieldAlert,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import type { ChatMessage, ConfidenceLevel, FeedbackRating } from '../types/chat';
import { LANGUAGE_OPTIONS } from '../utils/languages';

interface ChatMessageBubbleProps {
  message: ChatMessage;
  userQuestion?: string;
  onSelectFollowUp?: (question: string) => void;
  onContactSupport?: (question?: string) => void;
  onSubmitFeedback?: (
    message: ChatMessage,
    rating: FeedbackRating,
    comment: string
  ) => Promise<void>;
}

function formatTime(isoString: string): string {
  try {
    return new Date(isoString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function getConfidenceMeta(level: ConfidenceLevel | undefined, matched: boolean | undefined) {
  if (!matched || level === 'none') {
    return {
      label: 'Below Threshold',
      textClass: 'text-rose-600 dark:text-rose-300',
      barClass: 'bg-rose-500 dark:bg-rose-400',
      Icon: ShieldAlert,
    };
  }
  if (level === 'high') {
    return {
      label: 'High Confidence',
      textClass: 'text-emerald-600 dark:text-emerald-300',
      barClass: 'bg-gradient-to-r from-emerald-500 to-teal-400',
      Icon: ShieldCheck,
    };
  }
  if (level === 'medium') {
    return {
      label: 'Medium Confidence',
      textClass: 'text-sky-600 dark:text-sky-300',
      barClass: 'bg-gradient-to-r from-indigo-500 to-sky-400',
      Icon: CheckCircle2,
    };
  }
  return {
    label: 'Low Confidence',
    textClass: 'text-amber-600 dark:text-amber-300',
    barClass: 'bg-amber-500 dark:bg-amber-400',
    Icon: AlertTriangle,
  };
}

export function ChatMessageBubble({
  message,
  userQuestion,
  onSelectFollowUp,
  onContactSupport,
  onSubmitFeedback,
}: ChatMessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [showNlpDetails, setShowNlpDetails] = useState(false);
  const [activeRating, setActiveRating] = useState<FeedbackRating | null>(
    message.feedback?.rating ?? null
  );
  const [commentText, setCommentText] = useState(message.feedback?.comment ?? '');
  const [showCommentBox, setShowCommentBox] = useState(false);
  const [isSavingFeedback, setIsSavingFeedback] = useState(false);
  const [feedbackThanks, setFeedbackThanks] = useState(Boolean(message.feedback));
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const handleRateClick = async (rating: FeedbackRating) => {
    if (!onSubmitFeedback) return;
    setFeedbackError(null);
    setActiveRating(rating);
    setShowCommentBox(true);
    setIsSavingFeedback(true);
    try {
      await onSubmitFeedback(message, rating, commentText);
      setFeedbackThanks(true);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Unable to save feedback.');
    } finally {
      setIsSavingFeedback(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitFeedback || !activeRating) return;
    setFeedbackError(null);
    setIsSavingFeedback(true);
    try {
      await onSubmitFeedback(message, activeRating, commentText);
      setFeedbackThanks(true);
      setShowCommentBox(false);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Unable to save feedback comment.');
    } finally {
      setIsSavingFeedback(false);
    }
  };

  if (message.sender === 'user') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-end"
      >
        <div className="max-w-[86%] sm:max-w-[74%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 border border-indigo-300/25 px-4 py-3 text-sm sm:text-[15px] leading-relaxed text-white shadow-[0_8px_24px_-6px_rgba(79,70,229,0.45)]">
          {message.text}
        </div>
        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400/80 font-mono tabular-nums">
          <span>You</span>
          {message.language && message.language !== 'en' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-sans text-indigo-600 dark:text-indigo-300">
                {LANGUAGE_OPTIONS[message.language].nativeLabel}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{formatTime(message.timestamp)}</span>
        </div>
      </motion.div>
    );
  }

  const similarityPct =
    typeof message.similarity === 'number' ? Math.round(message.similarity * 100) : null;
  const hasNlpMetadata = !message.isWelcome && similarityPct !== null;
  const confidence = getConfidenceMeta(message.confidenceLevel, message.matched);
  const ConfidenceIcon = confidence.Icon;
  const followUps = !message.isWelcome ? message.relatedQuestions ?? [] : [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="flex items-start gap-3 max-w-[95%] sm:max-w-[86%]"
    >
      <div
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/15 via-indigo-600/15 to-blue-500/15 dark:from-violet-600/35 dark:via-indigo-600/30 dark:to-blue-500/35 border border-indigo-500/25 dark:border-indigo-400/35 text-indigo-600 dark:text-indigo-200"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8M8 14h5" />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8Z"
          />
        </svg>
      </div>

      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="glass-card rounded-2xl rounded-tl-sm px-4 py-3.5 text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-100">
          <p className="whitespace-pre-wrap">{message.text}</p>

          {/* Matching Confidence Score Strip */}
          {hasNlpMetadata && (
            <div className="mt-3.5 pt-3 border-t border-indigo-500/12 dark:border-indigo-400/15 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <ConfidenceIcon className={`h-3.5 w-3.5 shrink-0 ${confidence.textClass}`} />
                <span className={`font-medium ${confidence.textClass}`}>{confidence.label}</span>
                <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono text-slate-700 dark:text-slate-200 tabular-nums">
                  {similarityPct}% match
                </span>
              </div>

              <div className="flex items-center gap-2 min-w-[110px] flex-1 max-w-[170px]">
                <div
                  className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800/90 overflow-hidden"
                  aria-label={`Cosine similarity ${similarityPct} percent`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${confidence.barClass}`}
                    style={{
                      width: `${Math.min(100, Math.max(similarityPct > 0 ? 4 : 0, similarityPct))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Expandable NLP Pipeline Inspection */}
          {hasNlpMetadata && showNlpDetails && (
            <div className="mt-3 pt-3 border-t border-indigo-500/10 dark:border-indigo-400/12 space-y-2 text-xs">
              {message.translatedQuery && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Translated Query (EN): </span>
                  <span className="text-slate-800 dark:text-slate-200">{message.translatedQuery}</span>
                </div>
              )}
              {message.matchedQuestion && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Matched FAQ: </span>
                  <span className="text-slate-800 dark:text-slate-200">{message.matchedQuestion}</span>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  <span className="text-slate-500 dark:text-slate-400">Cosine Score: </span>
                  <span className="font-mono text-indigo-600 dark:text-indigo-300 tabular-nums">
                    {message.similarity?.toFixed(4)}
                  </span>
                </span>
                {typeof message.threshold === 'number' && (
                  <span>
                    <span className="text-slate-500 dark:text-slate-400">Threshold: </span>
                    <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {Math.round(message.threshold * 100)}%
                    </span>
                  </span>
                )}
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">NLP Tokens: </span>
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  {message.processedTokens && message.processedTokens.length > 0
                    ? message.processedTokens.join(', ')
                    : 'none'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Unboxed Metadata + Feedback Like/Dislike + Copy Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">AI Assistant</span>
            {message.category && (
              <>
                <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
                <span className="text-indigo-600 dark:text-indigo-300">{message.category}</span>
              </>
            )}
            {message.personality && !message.isWelcome && (
              <>
                <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
                <span className="capitalize text-violet-600 dark:text-violet-300">
                  {message.personality}
                </span>
              </>
            )}
            {message.language && message.language !== 'en' && (
              <>
                <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
                <span className="text-blue-600 dark:text-blue-300">
                  {LANGUAGE_OPTIONS[message.language].nativeLabel}
                </span>
              </>
            )}
            <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-500">
              {formatTime(message.timestamp)}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Like / Dislike Feedback Controls */}
            {!message.isWelcome && onSubmitFeedback && (
              <div className="flex items-center gap-1" role="group" aria-label="Rate this answer">
                <button
                  type="button"
                  disabled={isSavingFeedback}
                  onClick={() => void handleRateClick('like')}
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                    activeRating === 'like'
                      ? 'text-emerald-600 dark:text-emerald-300 bg-emerald-500/12'
                      : 'text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-300'
                  }`}
                  aria-label="Mark answer as helpful"
                  title="Helpful answer"
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isSavingFeedback}
                  onClick={() => void handleRateClick('dislike')}
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                    activeRating === 'dislike'
                      ? 'text-rose-600 dark:text-rose-300 bg-rose-500/12'
                      : 'text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300'
                  }`}
                  aria-label="Mark answer as not helpful"
                  title="Not helpful"
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {hasNlpMetadata && (
              <button
                type="button"
                onClick={() => setShowNlpDetails((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-blue-300 transition-colors focus-visible:outline-2 focus-visible:outline-indigo-500 whitespace-nowrap"
              >
                {showNlpDetails ? (
                  <>
                    Hide NLP
                    <ChevronUp className="h-3 w-3" />
                  </>
                ) : (
                  <>
                    Inspect NLP
                    <ChevronDown className="h-3 w-3" />
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-indigo-500 whitespace-nowrap"
              aria-label="Copy answer to clipboard"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-500 dark:text-emerald-400" />
                  <span className="text-emerald-600 dark:text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Feedback Thank-You & Optional Comment Form */}
        {!message.isWelcome && (feedbackThanks || showCommentBox || feedbackError) && (
          <div className="space-y-2">
            {feedbackThanks && (
              <div className="flex items-center justify-between gap-2 text-xs text-emerald-600 dark:text-emerald-300">
                <span>
                  Thank you for your feedback!{' '}
                  {activeRating === 'like' ? 'Glad this answer helped.' : 'We will use this to improve.'}
                </span>
                {!showCommentBox && (
                  <button
                    type="button"
                    onClick={() => setShowCommentBox(true)}
                    className="text-[11px] font-medium text-indigo-600 dark:text-indigo-300 hover:underline whitespace-nowrap"
                  >
                    {commentText ? 'Edit comment' : 'Add comment'}
                  </button>
                )}
              </div>
            )}

            {showCommentBox && (
              <form
                onSubmit={handleCommentSubmit}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-xl border border-indigo-500/20 bg-white/80 dark:bg-[#0B1228]/80 p-2"
              >
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  maxLength={500}
                  placeholder="Optional comment: tell us what worked or what was missing..."
                  className="flex-1 bg-transparent px-2 py-1 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="submit"
                    disabled={isSavingFeedback}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                  >
                    {isSavingFeedback ? 'Saving...' : 'Submit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCommentBox(false)}
                    className="rounded-lg px-2 py-1.5 text-[11px] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                  >
                    Close
                  </button>
                </div>
              </form>
            )}

            {feedbackError && (
              <p className="text-xs text-rose-600 dark:text-rose-300">{feedbackError}</p>
            )}
          </div>
        )}

        {/* Unmatched Escalation CTA -> Contact Support */}
        {!message.isWelcome && message.matched === false && onContactSupport && (
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => onContactSupport(userQuestion)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 dark:border-blue-400/30 bg-indigo-50/80 dark:bg-indigo-950/40 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-200 hover:border-indigo-500/60 dark:hover:border-blue-400/60 hover:text-indigo-900 dark:hover:text-white transition-colors"
            >
              <LifeBuoy className="h-3.5 w-3.5" />
              Still need help? Send this question to Contact Support
            </button>
          </div>
        )}

        {/* Related Follow-Up Questions */}
        {followUps.length > 0 && onSelectFollowUp && (
          <div className="pt-1 space-y-1.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Smart related FAQ suggestions
            </div>
            <div className="flex flex-wrap gap-1.5">
              {followUps.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSelectFollowUp(q)}
                  className="group inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/20 dark:border-indigo-400/20 bg-white/85 dark:bg-[#0D1530]/80 px-3 py-1.5 text-left text-xs text-slate-700 dark:text-slate-200 hover:border-indigo-500/50 dark:hover:border-blue-400/55 hover:text-indigo-700 dark:hover:text-white transition-colors"
                >
                  <span>{q}</span>
                  <ArrowUpRight className="h-3 w-3 text-slate-400 group-hover:text-indigo-500 dark:group-hover:text-blue-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
