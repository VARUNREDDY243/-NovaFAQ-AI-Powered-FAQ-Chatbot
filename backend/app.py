"""
AI-Powered FAQ Chatbot — Python Flask Backend (CodeAlpha AI Internship Task 2)
Features:
- NLTK preprocessing + Scikit-learn TF-IDF Vectorizer + Cosine Similarity
- Confidence scoring (High / Medium / Low / None) with configurable threshold
- Dynamic related follow-up questions & dataset-backed suggestions
- Multilingual support (English, Telugu, Hindi) using deep-translator
- Persistent SQLite database (backend/chatbot.db) for Chat History, Search, and Feedback
- Persistent FAQ CRUD, Category Management, and real Analytics storage
- Secure scrypt-based Admin Authentication with Bearer session tokens
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
from datetime import datetime, timezone
from functools import wraps
from pathlib import Path
from typing import Any

import nltk
from deep_translator import GoogleTranslator
from flask import Flask, jsonify, request
from flask_cors import CORS
from nltk.corpus import stopwords
from nltk.stem import PorterStemmer, WordNetLemmatizer
from nltk.tokenize import word_tokenize
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

BASE_DIR = Path(__file__).resolve().parent
FAQ_FILE = BASE_DIR / "faqs.json"
CATEGORIES_FILE = BASE_DIR / "categories.json"
ANALYTICS_FILE = BASE_DIR / "analytics.json"
ADMIN_CREDS_FILE = BASE_DIR / "admin_credentials.json"
SQLITE_DB_FILE = BASE_DIR / "chatbot.db"

DEFAULT_THRESHOLD = float(os.getenv("SIMILARITY_THRESHOLD", "0.20"))
SUPPORTED_LANGUAGES = {"en", "te", "hi"}
SESSION_TTL_SECONDS = 8 * 60 * 60
FALLBACK_MESSAGE = (
    "Sorry, I couldn't find a relevant answer. Please try asking another question."
)


def ensure_nltk_resources() -> None:
    resources = [
        ("tokenizers/punkt", "punkt"),
        ("tokenizers/punkt_tab", "punkt_tab"),
        ("corpora/stopwords", "stopwords"),
        ("corpora/wordnet", "wordnet"),
        ("corpora/omw-1.4", "omw-1.4"),
    ]
    for resource_path, package_name in resources:
        try:
            nltk.data.find(resource_path)
        except LookupError:
            try:
                nltk.download(package_name, quiet=True)
            except Exception:
                pass


ensure_nltk_resources()

try:
    STOP_WORDS = set(stopwords.words("english"))
except LookupError:
    STOP_WORDS = {
        "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does",
        "for", "from", "how", "i", "in", "is", "it", "me", "my", "of", "on",
        "or", "should", "that", "the", "their", "there", "they", "this", "to",
        "was", "what", "when", "where", "which", "who", "why", "with", "you",
        "your",
    }

STOP_WORDS.discard("o")
STOP_WORDS.discard("c")

lemmatizer = WordNetLemmatizer()
stemmer = PorterStemmer()


def preprocess_text(text: str) -> tuple[str, list[str]]:
    if not text:
        return "", []

    cleaned = text.lower().strip()
    cleaned = re.sub(r"\btf-idf\b", "tfidf", cleaned)
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()

    try:
        raw_tokens = word_tokenize(cleaned)
    except LookupError:
        raw_tokens = cleaned.split()

    normalized_tokens: list[str] = []
    for token in raw_tokens:
        if token in STOP_WORDS:
            continue
        if len(token) == 1 and token not in {"o", "c"}:
            continue
        try:
            lemma = lemmatizer.lemmatize(token)
        except LookupError:
            lemma = token
        stemmed = stemmer.stem(lemma)
        if stemmed:
            normalized_tokens.append(stemmed)

    return " ".join(normalized_tokens), normalized_tokens


def classify_confidence(similarity: float, threshold: float, matched: bool) -> str:
    if not matched or similarity < threshold:
        return "none"
    if similarity >= max(0.65, threshold + 0.35):
        return "high"
    if similarity >= max(0.40, threshold + 0.15):
        return "medium"
    return "low"


_translation_cache: dict[str, str] = {}


def translate_text(text: str, source_lang: str, target_lang: str) -> str:
    trimmed = text.strip()
    if not trimmed or source_lang == target_lang:
        return trimmed

    cache_key = f"{source_lang}->{target_lang}:{trimmed}"
    if cache_key in _translation_cache:
        return _translation_cache[cache_key]

    translated = GoogleTranslator(source=source_lang, target=target_lang).translate(trimmed)
    if not translated:
        raise RuntimeError(f"Translation service returned an empty result for {target_lang}.")
    if len(_translation_cache) > 500:
        _translation_cache.pop(next(iter(_translation_cache)))
    _translation_cache[cache_key] = translated
    return translated


class ChatbotSqliteStore:
    """Persistent SQLite storage for conversations, messages, search, and user feedback."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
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
                """
            )

    def ensure_conversation(
        self, conversation_id: str | None, first_message: str, language: str
    ) -> str:
        now = datetime.now(timezone.utc).isoformat()
        cleaned = (
            conversation_id
            if conversation_id and re.match(r"^[a-zA-Z0-9_-]{8,64}$", conversation_id)
            else None
        )
        with self._connect() as conn:
            if cleaned:
                row = conn.execute(
                    "SELECT id FROM conversations WHERE id = ?", (cleaned,)
                ).fetchone()
                if row:
                    conn.execute(
                        "UPDATE conversations SET updated_at = ?, language = ? WHERE id = ?",
                        (now, language, cleaned),
                    )
                    return cleaned

            new_id = cleaned or f"conv_{secrets.token_hex(10)}"
            compact = re.sub(r"\s+", " ", first_message.strip())
            title = f"{compact[:69]}..." if len(compact) > 72 else (compact or "New Conversation")
            conn.execute(
                "INSERT INTO conversations (id, title, language, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                (new_id, title, language, now, now),
            )
            return new_id

    def save_message(self, conversation_id: str, msg: dict[str, Any]) -> None:
        now = msg.get("timestamp") or datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO messages (
                    id, conversation_id, sender, text, language,
                    matched, faq_id, matched_question, category, similarity,
                    confidence_level, threshold, translated_query,
                    processed_tokens_json, related_questions_json, timestamp
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    msg["id"],
                    conversation_id,
                    msg["sender"],
                    msg["text"],
                    msg.get("language", "en"),
                    None if msg.get("matched") is None else (1 if msg["matched"] else 0),
                    msg.get("faq_id"),
                    msg.get("matched_question"),
                    msg.get("category"),
                    msg.get("similarity"),
                    msg.get("confidence_level"),
                    msg.get("threshold"),
                    msg.get("translated_query"),
                    json.dumps(msg.get("processed_tokens") or []),
                    json.dumps(msg.get("related_questions") or []),
                    now,
                ),
            )
            conn.execute(
                "UPDATE conversations SET updated_at = ? WHERE id = ?",
                (now, conversation_id),
            )

    def list_conversations(self, search_query: str = "") -> list[dict[str, Any]]:
        q = search_query.strip().lower()
        with self._connect() as conn:
            if q:
                like = f"%{q}%"
                rows = conn.execute(
                    """
                    SELECT c.id, c.title, c.language, c.created_at, c.updated_at,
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
                    LIMIT 100
                    """,
                    (like, like),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT c.id, c.title, c.language, c.created_at, c.updated_at,
                           COUNT(m.id) AS message_count,
                           (SELECT text FROM messages WHERE conversation_id = c.id ORDER BY timestamp DESC LIMIT 1) AS last_message_preview
                    FROM conversations c
                    LEFT JOIN messages m ON m.conversation_id = c.id
                    GROUP BY c.id
                    ORDER BY c.updated_at DESC
                    LIMIT 100
                    """
                ).fetchall()

        return [
            {
                "id": row["id"],
                "title": row["title"],
                "language": row["language"] if row["language"] in SUPPORTED_LANGUAGES else "en",
                "message_count": int(row["message_count"] or 0),
                "last_message_preview": row["last_message_preview"] or "",
                "created_at": row["created_at"],
                "updated_at": row["updated_at"],
            }
            for row in rows
        ]

    def get_conversation(self, conv_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            conv = conn.execute(
                "SELECT id, title, language, created_at, updated_at FROM conversations WHERE id = ?",
                (conv_id,),
            ).fetchone()
            if not conv:
                return None

            rows = conn.execute(
                """
                SELECT m.*, f.rating AS feedback_rating, f.comment AS feedback_comment
                FROM messages m
                LEFT JOIN feedback f ON f.message_id = m.id
                WHERE m.conversation_id = ?
                ORDER BY m.timestamp ASC, m.rowid ASC
                """,
                (conv_id,),
            ).fetchall()

        messages: list[dict[str, Any]] = []
        for row in rows:
            msg: dict[str, Any] = {
                "id": row["id"],
                "sender": row["sender"],
                "text": row["text"],
                "timestamp": row["timestamp"],
                "language": row["language"] if row["language"] in SUPPORTED_LANGUAGES else "en",
                "matched": None if row["matched"] is None else bool(row["matched"]),
                "faqId": row["faq_id"],
                "matchedQuestion": row["matched_question"],
                "category": row["category"],
                "similarity": row["similarity"],
                "confidenceLevel": row["confidence_level"],
                "threshold": row["threshold"],
                "translatedQuery": row["translated_query"],
                "processedTokens": json.loads(row["processed_tokens_json"] or "[]"),
                "relatedQuestions": json.loads(row["related_questions_json"] or "[]"),
            }
            if row["feedback_rating"] in ("like", "dislike"):
                msg["feedback"] = {
                    "rating": row["feedback_rating"],
                    "comment": row["feedback_comment"] or "",
                }
            messages.append(msg)

        return {
            "id": conv["id"],
            "title": conv["title"],
            "language": conv["language"] if conv["language"] in SUPPORTED_LANGUAGES else "en",
            "created_at": conv["created_at"],
            "updated_at": conv["updated_at"],
            "messages": messages,
        }

    def delete_conversation(self, conv_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM conversations WHERE id = ?", (conv_id,))
            return cur.rowcount > 0

    def clear_all_conversations(self) -> int:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM conversations")
            return cur.rowcount

    def save_feedback(
        self,
        message_id: str,
        conversation_id: str | None,
        faq_id: int | None,
        question: str,
        answer: str,
        rating: str,
        comment: str,
    ) -> dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO feedback (message_id, conversation_id, faq_id, question, answer, rating, comment, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(message_id) DO UPDATE SET
                    rating = excluded.rating,
                    comment = excluded.comment,
                    created_at = excluded.created_at
                """,
                (
                    message_id,
                    conversation_id,
                    faq_id,
                    question[:500],
                    answer[:1500],
                    rating,
                    comment[:500],
                    now,
                ),
            )
            row = conn.execute(
                "SELECT * FROM feedback WHERE message_id = ?", (message_id,)
            ).fetchone()
            return dict(row)

    def get_feedback_summary(self) -> dict[str, Any]:
        with self._connect() as conn:
            counts = conn.execute(
                """
                SELECT COUNT(*) AS total,
                       SUM(CASE WHEN rating = 'like' THEN 1 ELSE 0 END) AS positive,
                       SUM(CASE WHEN rating = 'dislike' THEN 1 ELSE 0 END) AS negative
                FROM feedback
                """
            ).fetchone()
            recent = conn.execute(
                "SELECT * FROM feedback ORDER BY created_at DESC LIMIT 20"
            ).fetchall()

        total = int(counts["total"] or 0)
        positive = int(counts["positive"] or 0)
        negative = int(counts["negative"] or 0)
        return {
            "total_feedback": total,
            "positive_count": positive,
            "negative_count": negative,
            "positive_rate": round((positive / total) * 100, 1) if total > 0 else 0.0,
            "recent_feedback": [dict(r) for r in recent],
        }

    def record_unanswered_question(
        self, question: str, language: str, best_similarity: float
    ) -> None:
        clean = re.sub(r"\s+", " ", question.strip())[:500]
        if not clean:
            return
        normalized = clean.lower()
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO unanswered_questions (
                    question, normalized_question, language, best_similarity,
                    occurrences, status, created_at, last_asked_at
                ) VALUES (?, ?, ?, ?, 1, 'open', ?, ?)
                ON CONFLICT(normalized_question) DO UPDATE SET
                    occurrences = unanswered_questions.occurrences + 1,
                    best_similarity = excluded.best_similarity,
                    language = excluded.language,
                    last_asked_at = excluded.last_asked_at,
                    status = CASE WHEN unanswered_questions.status = 'dismissed' THEN 'open' ELSE unanswered_questions.status END
                """,
                (clean, normalized, language, round(float(best_similarity), 4), now, now),
            )

    def list_unanswered_questions(self, status_filter: str = "all") -> list[dict[str, Any]]:
        with self._connect() as conn:
            if status_filter in ("open", "converted", "dismissed"):
                rows = conn.execute(
                    "SELECT * FROM unanswered_questions WHERE status = ? ORDER BY occurrences DESC, last_asked_at DESC LIMIT 200",
                    (status_filter,),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM unanswered_questions ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'converted' THEN 1 ELSE 2 END, occurrences DESC, last_asked_at DESC LIMIT 200"
                ).fetchall()
        return [dict(r) for r in rows]

    def get_unanswered_by_id(self, item_id: int) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM unanswered_questions WHERE id = ?", (item_id,)
            ).fetchone()
        return dict(row) if row else None

    def mark_unanswered_converted(self, item_id: int, faq_id: int) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "UPDATE unanswered_questions SET status = 'converted', converted_faq_id = ? WHERE id = ?",
                (faq_id, item_id),
            )
            return cur.rowcount > 0

    def delete_unanswered_question(self, item_id: int) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM unanswered_questions WHERE id = ?", (item_id,))
            return cur.rowcount > 0

    def increment_faq_hit(self, faq_id: int) -> None:
        if not isinstance(faq_id, int) or faq_id <= 0:
            return
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO faq_hits (faq_id, hit_count, last_requested_at)
                VALUES (?, 1, ?)
                ON CONFLICT(faq_id) DO UPDATE SET
                    hit_count = faq_hits.hit_count + 1,
                    last_requested_at = excluded.last_requested_at
                """,
                (faq_id, now),
            )

    def get_popular_faqs(self, all_faqs: list[dict[str, Any]], limit: int = 10) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT faq_id, hit_count, last_requested_at FROM faq_hits").fetchall()
        hit_map = {
            int(r["faq_id"]): (int(r["hit_count"] or 0), r["last_requested_at"])
            for r in rows
        }
        ranked = []
        for faq in all_faqs:
            count, last_req = hit_map.get(int(faq["id"]), (0, None))
            ranked.append({**faq, "hit_count": count, "last_requested_at": last_req})
        ranked.sort(key=lambda item: (-item["hit_count"], item["id"]))
        return ranked[:limit]

    def reset_faq_hits(self) -> None:
        with self._connect() as conn:
            conn.execute("DELETE FROM faq_hits")

    def create_support_request(self, name: str, email: str, question: str) -> dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO support_requests (name, email, question, status, created_at, updated_at)
                VALUES (?, ?, ?, 'open', ?, ?)
                """,
                (name.strip()[:120], email.strip().lower()[:200], question.strip()[:2000], now, now),
            )
            row = conn.execute(
                "SELECT * FROM support_requests WHERE id = ?", (cur.lastrowid,)
            ).fetchone()
            return dict(row)

    def list_support_requests(self, status_filter: str = "all") -> list[dict[str, Any]]:
        with self._connect() as conn:
            if status_filter in ("open", "resolved"):
                rows = conn.execute(
                    "SELECT * FROM support_requests WHERE status = ? ORDER BY created_at DESC LIMIT 200",
                    (status_filter,),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM support_requests ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, created_at DESC LIMIT 200"
                ).fetchall()
        return [dict(r) for r in rows]

    def update_support_status(self, req_id: int, status: str) -> dict[str, Any] | None:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            cur = conn.execute(
                "UPDATE support_requests SET status = ?, updated_at = ? WHERE id = ?",
                (status, now, req_id),
            )
            if cur.rowcount == 0:
                return None
            row = conn.execute(
                "SELECT * FROM support_requests WHERE id = ?", (req_id,)
            ).fetchone()
            return dict(row) if row else None

    def delete_support_request(self, req_id: int) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM support_requests WHERE id = ?", (req_id,))
            return cur.rowcount > 0


class AdminAuthManager:
    def __init__(self, creds_path: Path) -> None:
        self.creds_path = creds_path
        self.sessions: dict[str, dict[str, Any]] = {}

    def _env_password(self) -> str:
        return os.getenv("ADMIN_PASSWORD", "").strip()

    def _env_username(self) -> str:
        return os.getenv("ADMIN_USERNAME", "admin").strip() or "admin"

    def _hash_password(self, password: str, salt_hex: str) -> str:
        derived = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt_hex.encode("utf-8"),
            n=16384,
            r=8,
            p=1,
            dklen=64,
        )
        return derived.hex()

    def _read_creds(self) -> dict[str, str] | None:
        if not self.creds_path.exists():
            return None
        try:
            data = json.loads(self.creds_path.read_text(encoding="utf-8"))
            if all(isinstance(data.get(k), str) for k in ("username", "salt", "hash")):
                return data
        except Exception:
            pass
        return None

    def is_using_env_password(self) -> bool:
        return len(self._env_password()) > 0

    def is_configured(self) -> bool:
        return self.is_using_env_password() or self._read_creds() is not None

    def setup_first_admin(self, username: str, password: str) -> dict[str, str]:
        if self.is_configured():
            raise PermissionError("Admin account is already configured. Please sign in instead.")

        clean_user = username.strip()
        if len(clean_user) < 3 or len(clean_user) > 40:
            raise ValueError("Admin username must be between 3 and 40 characters.")
        if len(password) < 8:
            raise ValueError("Admin password must be at least 8 characters long.")

        salt = secrets.token_hex(16)
        pw_hash = self._hash_password(password, salt)
        record = {
            "username": clean_user,
            "salt": salt,
            "hash": pw_hash,
            "createdAt": datetime.now(timezone.utc).isoformat(),
        }
        with self.creds_path.open("x", encoding="utf-8") as fh:
            json.dump(record, fh, indent=2)
        try:
            os.chmod(self.creds_path, 0o600)
        except OSError:
            pass

        token = self._create_session(clean_user)
        return {"token": token, "username": clean_user}

    def login(self, username: str, password: str) -> dict[str, str] | None:
        clean_user = username.strip()
        if not clean_user or not password:
            return None

        env_pw = self._env_password()
        if env_pw:
            env_user = self._env_username()
            if hmac.compare_digest(clean_user.lower(), env_user.lower()) and hmac.compare_digest(
                password, env_pw
            ):
                return {"token": self._create_session(env_user), "username": env_user}
            return None

        stored = self._read_creds()
        if not stored:
            return None

        computed = self._hash_password(password, stored["salt"])
        if hmac.compare_digest(clean_user.lower(), stored["username"].lower()) and hmac.compare_digest(
            computed, stored["hash"]
        ):
            return {"token": self._create_session(stored["username"]), "username": stored["username"]}
        return None

    def _create_session(self, username: str) -> str:
        now = time.time()
        expired = [tok for tok, info in self.sessions.items() if info["expires_at"] <= now]
        for tok in expired:
            self.sessions.pop(tok, None)

        token = secrets.token_hex(32)
        self.sessions[token] = {
            "username": username,
            "expires_at": now + SESSION_TTL_SECONDS,
        }
        return token

    def verify_token(self, token: str | None) -> dict[str, Any] | None:
        if not token:
            return None
        session = self.sessions.get(token)
        if not session:
            return None
        if session["expires_at"] <= time.time():
            self.sessions.pop(token, None)
            return None
        return session

    def revoke_token(self, token: str | None) -> None:
        if token:
            self.sessions.pop(token, None)


def extract_bearer_token() -> str | None:
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        return token or None
    return None


class FAQChatbotEngine:
    def __init__(self, faq_path: Path, categories_path: Path, analytics_path: Path) -> None:
        self.faq_path = faq_path
        self.categories_path = categories_path
        self.analytics_path = analytics_path
        self.faqs: list[dict[str, Any]] = []
        self.categories_list: list[str] = []
        self.analytics: dict[str, Any] = self._empty_analytics()
        self.vectorizer = TfidfVectorizer(
            ngram_range=(1, 2),
            smooth_idf=True,
            norm="l2",
            token_pattern=r"(?u)\b\w+\b",
        )
        self.tfidf_matrix = None
        self.reload()

    def _empty_analytics(self) -> dict[str, Any]:
        return {
            "total_questions": 0,
            "answered_questions": 0,
            "unanswered_questions": 0,
            "total_similarity_sum": 0.0,
            "confidence_breakdown": {"high": 0, "medium": 0, "low": 0, "none": 0},
            "language_counts": {"en": 0, "te": 0, "hi": 0},
            "question_counts": {},
            "recent_activity": [],
        }

    def reload(self) -> None:
        with self.faq_path.open("r", encoding="utf-8") as file:
            self.faqs = json.load(file)
        self._load_categories()
        self._load_analytics()
        self._fit()

    def _fit(self) -> None:
        corpus = [preprocess_text(item["question"])[0] for item in self.faqs]
        if corpus:
            self.tfidf_matrix = self.vectorizer.fit_transform(corpus)
        else:
            self.tfidf_matrix = None

    def _save_faqs(self) -> None:
        with self.faq_path.open("w", encoding="utf-8") as file:
            json.dump(self.faqs, file, indent=2, ensure_ascii=False)

    def _load_categories(self) -> None:
        faq_cats = list(dict.fromkeys(item["category"].strip() for item in self.faqs if item.get("category")))
        if self.categories_path.exists():
            try:
                loaded = json.loads(self.categories_path.read_text(encoding="utf-8"))
                if isinstance(loaded, list):
                    valid = [c.strip() for c in loaded if isinstance(c, str) and c.strip()]
                    self.categories_list = list(dict.fromkeys(valid + faq_cats))
                    return
            except Exception:
                pass
        self.categories_list = faq_cats
        self._save_categories()

    def _save_categories(self) -> None:
        with self.categories_path.open("w", encoding="utf-8") as file:
            json.dump(self.categories_list, file, indent=2, ensure_ascii=False)

    def _load_analytics(self) -> None:
        if self.analytics_path.exists():
            try:
                loaded = json.loads(self.analytics_path.read_text(encoding="utf-8"))
                empty = self._empty_analytics()
                empty.update(loaded)
                self.analytics = empty
                return
            except Exception:
                pass
        self.analytics = self._empty_analytics()

    def _save_analytics(self) -> None:
        with self.analytics_path.open("w", encoding="utf-8") as file:
            json.dump(self.analytics, file, indent=2, ensure_ascii=False)

    def get_categories(self) -> list[dict[str, Any]]:
        counts: dict[str, int] = {name: 0 for name in self.categories_list}
        for faq in self.faqs:
            cat = faq.get("category", "General")
            counts[cat] = counts.get(cat, 0) + 1
        return [{"name": name, "count": count} for name, count in counts.items()]

    def add_category(self, name: str) -> list[dict[str, Any]]:
        clean = name.strip()
        if not clean or len(clean) > 60:
            raise ValueError("Category name must be between 1 and 60 characters.")
        if any(c.lower() == clean.lower() for c in self.categories_list):
            raise ValueError(f'Category "{clean}" already exists.')
        self.categories_list.append(clean)
        self._save_categories()
        return self.get_categories()

    def rename_category(self, old_name: str, new_name: str) -> list[dict[str, Any]]:
        clean_new = new_name.strip()
        if not clean_new or len(clean_new) > 60:
            raise ValueError("New category name must be between 1 and 60 characters.")
        idx = next((i for i, c in enumerate(self.categories_list) if c.lower() == old_name.strip().lower()), -1)
        if idx == -1:
            raise ValueError(f'Category "{old_name}" was not found.')
        if any(i != idx and c.lower() == clean_new.lower() for i, c in enumerate(self.categories_list)):
            raise ValueError(f'Category "{clean_new}" already exists.')

        exact_old = self.categories_list[idx]
        self.categories_list[idx] = clean_new
        for faq in self.faqs:
            if faq["category"].lower() == exact_old.lower():
                faq["category"] = clean_new
        self._save_categories()
        self._save_faqs()
        self._fit()
        return self.get_categories()

    def delete_category(self, name: str, reassign_to: str | None = None) -> list[dict[str, Any]]:
        idx = next((i for i, c in enumerate(self.categories_list) if c.lower() == name.strip().lower()), -1)
        if idx == -1:
            raise ValueError(f'Category "{name}" was not found.')
        affected = [f for f in self.faqs if f["category"].lower() == name.strip().lower()]
        if affected:
            target = (reassign_to or "").strip()
            if not target or target.lower() == name.strip().lower():
                raise ValueError(
                    f'Category "{name}" still has {len(affected)} FAQ(s). Select another category to reassign them.'
                )
            if not any(c.lower() == target.lower() for c in self.categories_list):
                raise ValueError(f'Reassignment category "{target}" does not exist.')
            for faq in affected:
                faq["category"] = target
            self._save_faqs()

        self.categories_list.pop(idx)
        self._save_categories()
        self._fit()
        return self.get_categories()

    def add_faq(self, category: str, question: str, answer: str) -> dict[str, Any]:
        clean_cat = category.strip()
        if not any(c.lower() == clean_cat.lower() for c in self.categories_list):
            self.categories_list.append(clean_cat)
            self._save_categories()
        next_id = max((item.get("id", 0) for item in self.faqs), default=0) + 1
        new_faq = {
            "id": next_id,
            "category": clean_cat,
            "question": question.strip(),
            "answer": answer.strip(),
        }
        self.faqs.append(new_faq)
        self._save_faqs()
        self._fit()
        return new_faq

    def update_faq(self, faq_id: int, category: str, question: str, answer: str) -> dict[str, Any]:
        faq = next((item for item in self.faqs if item["id"] == faq_id), None)
        if faq is None:
            raise KeyError(f"FAQ #{faq_id} not found.")
        clean_cat = category.strip()
        if not any(c.lower() == clean_cat.lower() for c in self.categories_list):
            self.categories_list.append(clean_cat)
            self._save_categories()
        faq["category"] = clean_cat
        faq["question"] = question.strip()
        faq["answer"] = answer.strip()
        self._save_faqs()
        self._fit()
        return faq

    def delete_faq(self, faq_id: int) -> bool:
        idx = next((i for i, item in enumerate(self.faqs) if item["id"] == faq_id), -1)
        if idx == -1:
            return False
        self.faqs.pop(idx)
        self._save_faqs()
        self._fit()
        return True

    def match(
        self,
        english_query: str,
        threshold: float = DEFAULT_THRESHOLD,
        original_question: str | None = None,
        language: str = "en",
    ) -> dict[str, Any]:
        processed_query, tokens = preprocess_text(english_query)
        timestamp = datetime.now(timezone.utc).isoformat()
        display_question = (original_question or english_query).strip()

        best_index = -1
        best_score = 0.0
        similarities = []

        if processed_query and self.tfidf_matrix is not None and len(self.faqs) > 0:
            query_vector = self.vectorizer.transform([processed_query])
            similarities = cosine_similarity(query_vector, self.tfidf_matrix).flatten().tolist()
            best_index = int(max(range(len(similarities)), key=lambda i: similarities[i]))
            best_score = float(similarities[best_index])

        matched = best_index != -1 and best_score >= threshold
        rounded_score = round(best_score, 4)
        confidence_level = classify_confidence(best_score, threshold, matched)
        best_faq = self.faqs[best_index] if matched else None

        related: list[str] = []
        if similarities:
            ranked = sorted(
                ((i, s) for i, s in enumerate(similarities) if i != best_index and s > 0.05),
                key=lambda x: -x[1],
            )
            for idx, _ in ranked[:3]:
                q_text = self.faqs[idx]["question"]
                if q_text not in related:
                    related.append(q_text)

        if best_faq and len(related) < 3:
            for item in self.faqs:
                if len(related) >= 3:
                    break
                if item["id"] != best_faq["id"] and item["category"] == best_faq["category"]:
                    if item["question"] not in related:
                        related.append(item["question"])

        if len(related) < 3:
            for item in self.faqs:
                if len(related) >= 3:
                    break
                if (not best_faq or item["id"] != best_faq["id"]) and item["question"] not in related:
                    related.append(item["question"])

        self._record_analytics(
            display_question=display_question,
            matched_faq_question=best_faq["question"] if best_faq else None,
            matched=matched,
            similarity=rounded_score,
            confidence_level=confidence_level,
            category=best_faq["category"] if best_faq else None,
            language=language,
            timestamp=timestamp,
        )

        return {
            "answer": best_faq["answer"] if best_faq else FALLBACK_MESSAGE,
            "english_answer": best_faq["answer"] if best_faq else FALLBACK_MESSAGE,
            "matched": matched,
            "faq_id": best_faq["id"] if best_faq else None,
            "matched_question": best_faq["question"] if best_faq else None,
            "category": best_faq["category"] if best_faq else None,
            "similarity": rounded_score,
            "confidence_level": confidence_level,
            "threshold": threshold,
            "language": language,
            "personality": "friendly",
            "translated_query": english_query if language != "en" else None,
            "processed_tokens": tokens,
            "related_questions": related,
            "conversation_id": "",
            "message_id": "",
            "timestamp": timestamp,
        }

    def suggest_related(self, query: str, limit: int = 3) -> list[dict[str, Any]]:
        clean = query.strip()
        if not clean or self.tfidf_matrix is None or not self.faqs:
            return []
        processed_query, tokens = preprocess_text(clean)
        if not tokens:
            return []
        query_vector = self.vectorizer.transform([processed_query])
        similarities = cosine_similarity(query_vector, self.tfidf_matrix).flatten().tolist()
        ranked = sorted(
            ((i, float(s)) for i, s in enumerate(similarities) if s > 0.06),
            key=lambda x: -x[1],
        )[:limit]
        return [
            {
                "id": self.faqs[i]["id"],
                "category": self.faqs[i]["category"],
                "question": self.faqs[i]["question"],
                "similarity": round(score, 4),
            }
            for i, score in ranked
        ]

    def _record_analytics(
        self,
        display_question: str,
        matched_faq_question: str | None,
        matched: bool,
        similarity: float,
        confidence_level: str,
        category: str | None,
        language: str,
        timestamp: str,
    ) -> None:
        self.analytics["total_questions"] += 1
        self.analytics["language_counts"][language] = (
            self.analytics["language_counts"].get(language, 0) + 1
        )
        self.analytics["confidence_breakdown"][confidence_level] += 1

        if matched:
            self.analytics["answered_questions"] += 1
            self.analytics["total_similarity_sum"] += similarity
        else:
            self.analytics["unanswered_questions"] += 1

        canonical = matched_faq_question or display_question
        key = canonical.lower().strip()
        if key:
            existing = self.analytics["question_counts"].get(key)
            if existing:
                existing["count"] += 1
                existing["last_asked"] = timestamp
                existing["matched"] = matched
                existing["category"] = category
            else:
                self.analytics["question_counts"][key] = {
                    "question": canonical,
                    "count": 1,
                    "matched": matched,
                    "category": category,
                    "last_asked": timestamp,
                }

        self.analytics["recent_activity"].insert(
            0,
            {
                "question": display_question,
                "matched": matched,
                "similarity": similarity,
                "confidence_level": confidence_level,
                "category": category,
                "language": language,
                "timestamp": timestamp,
            },
        )
        self.analytics["recent_activity"] = self.analytics["recent_activity"][:25]
        self._save_analytics()

    def get_analytics(self) -> dict[str, Any]:
        total = self.analytics["total_questions"]
        answered = self.analytics["answered_questions"]
        frequent = sorted(
            self.analytics["question_counts"].values(),
            key=lambda x: (-x["count"], x["last_asked"]),
        )[:10]

        return {
            "total_faqs": len(self.faqs),
            "total_questions": total,
            "answered_questions": answered,
            "unanswered_questions": self.analytics["unanswered_questions"],
            "success_rate": round((answered / total) * 100, 1) if total > 0 else 0.0,
            "average_similarity": (
                round(self.analytics["total_similarity_sum"] / answered, 4) if answered > 0 else 0.0
            ),
            "confidence_breakdown": dict(self.analytics["confidence_breakdown"]),
            "language_counts": dict(self.analytics["language_counts"]),
            "frequent_questions": frequent,
            "recent_activity": self.analytics["recent_activity"][:15],
            "categories": self.get_categories(),
        }

    def reset_analytics(self) -> dict[str, Any]:
        self.analytics = self._empty_analytics()
        self._save_analytics()
        return self.get_analytics()


app = Flask(__name__)
allowed_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if origin.strip()
]
CORS(app, resources={r"/api/*": {"origins": allowed_origins}})

engine = FAQChatbotEngine(FAQ_FILE, CATEGORIES_FILE, ANALYTICS_FILE)
admin_auth = AdminAuthManager(ADMIN_CREDS_FILE)
sqlite_store = ChatbotSqliteStore(SQLITE_DB_FILE)


def require_admin_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        session = admin_auth.verify_token(extract_bearer_token())
        if not session:
            return jsonify({"error": "Admin authentication required. Please sign in."}), 401
        return fn(*args, **kwargs)

    return wrapper


@app.route("/api/health", methods=["GET"])
def health_check():
    return jsonify(
        {
            "status": "online",
            "engine": "Python Flask + NLTK + Scikit-learn TF-IDF",
            "total_faqs": len(engine.faqs),
            "default_threshold": DEFAULT_THRESHOLD,
            "languages": sorted(SUPPORTED_LANGUAGES),
        }
    )


@app.route("/api/admin/status", methods=["GET"])
def admin_status():
    session = admin_auth.verify_token(extract_bearer_token())
    return jsonify(
        {
            "configured": admin_auth.is_configured(),
            "authenticated": bool(session),
            "username": session["username"] if session else None,
            "using_env_password": admin_auth.is_using_env_password(),
        }
    )


@app.route("/api/admin/setup", methods=["POST"])
def admin_setup():
    payload = request.get_json(silent=True) or {}
    username = str(payload.get("username", ""))
    password = str(payload.get("password", ""))
    try:
        result = admin_auth.setup_first_admin(username, password)
        return (
            jsonify(
                {
                    "token": result["token"],
                    "username": result["username"],
                    "configured": True,
                    "authenticated": True,
                }
            ),
            201,
        )
    except PermissionError as exc:
        return jsonify({"error": str(exc)}), 409
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@app.route("/api/admin/login", methods=["POST"])
def admin_login():
    payload = request.get_json(silent=True) or {}
    username = str(payload.get("username", ""))
    password = str(payload.get("password", ""))
    if not admin_auth.is_configured():
        return jsonify({"error": "Admin credentials have not been set up yet."}), 409
    session = admin_auth.login(username, password)
    if not session:
        return jsonify({"error": "Invalid admin username or password."}), 401
    return jsonify(
        {
            "token": session["token"],
            "username": session["username"],
            "authenticated": True,
        }
    )


@app.route("/api/admin/logout", methods=["POST"])
def admin_logout():
    admin_auth.revoke_token(extract_bearer_token())
    return jsonify({"authenticated": False})


@app.route("/api/faqs", methods=["GET"])
def list_faqs():
    category = request.args.get("category", "").strip().lower()
    faqs = engine.faqs
    if category and category != "all":
        faqs = [item for item in faqs if item.get("category", "").lower() == category]
    return jsonify(
        {
            "faqs": faqs,
            "total": len(engine.faqs),
            "categories": engine.get_categories(),
        }
    )


@app.route("/api/faqs/popular", methods=["GET"])
def list_popular_faqs():
    try:
        limit = max(1, min(25, int(request.args.get("limit", "10"))))
    except ValueError:
        limit = 10
    popular_faqs = sqlite_store.get_popular_faqs(engine.faqs, limit=limit)
    return jsonify({"faqs": popular_faqs, "total": len(popular_faqs)})


@app.route("/api/suggestions", methods=["GET"])
def list_suggestions():
    by_category: dict[str, list[str]] = {}
    for faq in engine.faqs:
        cat = faq.get("category", "General")
        by_category.setdefault(cat, [])
        if len(by_category[cat]) < 4:
            by_category[cat].append(faq["question"])
    popular = [
        item["question"]
        for item in sqlite_store.get_popular_faqs(engine.faqs, limit=6)
        if item.get("hit_count", 0) > 0
    ]
    return jsonify(
        {
            "by_category": by_category,
            "popular": popular,
            "categories": engine.get_categories(),
        }
    )


@app.route("/api/suggestions/related", methods=["GET"])
def list_related_suggestions():
    q = request.args.get("q", "").strip()
    return jsonify({"suggestions": engine.suggest_related(q, limit=3)})


@app.route("/api/faqs", methods=["POST"])
@require_admin_auth
def create_faq():
    payload = request.get_json(silent=True) or {}
    category = str(payload.get("category", "")).strip()
    question = str(payload.get("question", "")).strip()
    answer = str(payload.get("answer", "")).strip()
    if not category or not question or not answer:
        return jsonify({"error": "Category, question, and answer are all required."}), 400
    created = engine.add_faq(category=category, question=question, answer=answer)
    return jsonify(
        {"faq": created, "total_faqs": len(engine.faqs), "categories": engine.get_categories()}
    ), 201


@app.route("/api/faqs/<int:faq_id>", methods=["PUT"])
@require_admin_auth
def update_faq(faq_id: int):
    payload = request.get_json(silent=True) or {}
    category = str(payload.get("category", "")).strip()
    question = str(payload.get("question", "")).strip()
    answer = str(payload.get("answer", "")).strip()
    if not category or not question or not answer:
        return jsonify({"error": "Category, question, and answer are all required."}), 400
    try:
        updated = engine.update_faq(faq_id, category, question, answer)
        return jsonify(
            {"faq": updated, "total_faqs": len(engine.faqs), "categories": engine.get_categories()}
        )
    except KeyError as exc:
        return jsonify({"error": str(exc)}), 404


@app.route("/api/faqs/<int:faq_id>", methods=["DELETE"])
@require_admin_auth
def delete_faq(faq_id: int):
    if not engine.delete_faq(faq_id):
        return jsonify({"error": f"FAQ #{faq_id} not found."}), 404
    return jsonify(
        {"deleted_id": faq_id, "total_faqs": len(engine.faqs), "categories": engine.get_categories()}
    )


@app.route("/api/categories", methods=["GET"])
def list_categories():
    return jsonify({"categories": engine.get_categories()})


@app.route("/api/categories", methods=["POST"])
@require_admin_auth
def create_category():
    payload = request.get_json(silent=True) or {}
    name = str(payload.get("name", ""))
    try:
        categories = engine.add_category(name)
        return jsonify({"categories": categories}), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@app.route("/api/categories/<path:cat_name>", methods=["PUT"])
@require_admin_auth
def rename_category(cat_name: str):
    payload = request.get_json(silent=True) or {}
    new_name = str(payload.get("name", ""))
    try:
        categories = engine.rename_category(cat_name, new_name)
        return jsonify({"categories": categories, "faqs": engine.faqs})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@app.route("/api/categories/<path:cat_name>", methods=["DELETE"])
@require_admin_auth
def delete_category(cat_name: str):
    payload = request.get_json(silent=True) or {}
    reassign_to = payload.get("reassignTo")
    try:
        categories = engine.delete_category(cat_name, reassign_to)
        return jsonify({"categories": categories, "faqs": engine.faqs})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


def format_answer_with_personality(
    raw_answer: str, personality: str, matched: bool, category: str | None = None
) -> str:
    clean = raw_answer.strip()
    if not matched:
        if personality == "friendly":
            return f"{clean} You can also try one of the suggested topics or reach out via Contact Support — I'm happy to help!"
        if personality == "simple":
            return f"{clean} Try shorter keywords or submit your question using Contact Support."
        return clean
    if personality == "friendly":
        return f"Great question! Here is what you need to know:\n\n{clean}\n\nLet me know if you'd like to explore any of the related questions below!"
    if personality == "simple":
        sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", clean) if s.strip()]
        if len(sentences) >= 2:
            bullets = "\n".join(f"• {s}" for s in sentences)
            return f"In simple terms:\n{bullets}"
        return f"In simple terms: {clean}"
    prefix = f"Topic — {category}:\n\n" if category else ""
    return f"{prefix}{clean}"


@app.route("/api/chat", methods=["POST"])
def chat():
    payload = request.get_json(silent=True)
    if not payload or not isinstance(payload.get("message"), str):
        return jsonify({"error": "Please provide a valid 'message' field."}), 400

    message = payload["message"].strip()
    if not message:
        return jsonify({"error": "Question cannot be empty."}), 400

    raw_threshold = payload.get("threshold", DEFAULT_THRESHOLD)
    try:
        threshold = max(0.05, min(0.95, float(raw_threshold)))
    except (TypeError, ValueError):
        threshold = DEFAULT_THRESHOLD

    language = str(payload.get("language", "en")).strip().lower()
    if language not in SUPPORTED_LANGUAGES:
        language = "en"

    personality = str(payload.get("personality", "friendly")).strip().lower()
    if personality not in ("friendly", "professional", "simple"):
        personality = "friendly"

    req_conv_id = payload.get("conversation_id")
    if not isinstance(req_conv_id, str):
        req_conv_id = None

    try:
        query_for_matching = (
            translate_text(message, language, "en") if language != "en" else message
        )
        result = engine.match(
            query_for_matching,
            threshold=threshold,
            original_question=message,
            language=language,
        )
        styled_english = format_answer_with_personality(
            result["answer"], personality, result["matched"], result.get("category")
        )
        result["english_answer"] = styled_english
        result["personality"] = personality

        if language != "en":
            result["answer"] = translate_text(styled_english, "en", language)
        else:
            result["answer"] = styled_english

        if result["matched"] and result.get("faq_id"):
            sqlite_store.increment_faq_hit(int(result["faq_id"]))
        else:
            sqlite_store.record_unanswered_question(message, language, result["similarity"])

        conv_id = sqlite_store.ensure_conversation(req_conv_id, message, language)
        user_msg_id = f"usr_{secrets.token_hex(8)}"
        bot_msg_id = f"bot_{secrets.token_hex(8)}"

        sqlite_store.save_message(
            conv_id,
            {
                "id": user_msg_id,
                "sender": "user",
                "text": message,
                "language": language,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )
        sqlite_store.save_message(
            conv_id,
            {
                "id": bot_msg_id,
                "sender": "bot",
                "text": result["answer"],
                "language": language,
                "matched": result["matched"],
                "faq_id": result["faq_id"],
                "matched_question": result["matched_question"],
                "category": result["category"],
                "similarity": result["similarity"],
                "confidence_level": result["confidence_level"],
                "threshold": result["threshold"],
                "translated_query": result["translated_query"],
                "processed_tokens": result["processed_tokens"],
                "related_questions": result["related_questions"],
                "timestamp": result["timestamp"],
            },
        )

        result["conversation_id"] = conv_id
        result["message_id"] = bot_msg_id
        return jsonify(result)
    except Exception as exc:
        return jsonify({"error": f"Multilingual processing failed: {exc}"}), 502


@app.route("/api/unanswered", methods=["GET"])
@require_admin_auth
def list_unanswered():
    status = request.args.get("status", "all").strip().lower()
    items = sqlite_store.list_unanswered_questions(status)
    return jsonify(
        {
            "unanswered": items,
            "total": len(items),
            "open_count": sum(1 for i in items if i["status"] == "open"),
        }
    )


@app.route("/api/unanswered/<int:item_id>/convert", methods=["POST"])
@require_admin_auth
def convert_unanswered(item_id: int):
    existing = sqlite_store.get_unanswered_by_id(item_id)
    if not existing:
        return jsonify({"error": "Unanswered question not found."}), 404
    payload = request.get_json(silent=True) or {}
    category = str(payload.get("category", "")).strip()
    question = str(payload.get("question", "")).strip() or existing["question"]
    answer = str(payload.get("answer", "")).strip()
    if not category or not question or not answer:
        return jsonify({"error": "Category, question, and answer are required to convert."}), 400
    created_faq = engine.add_faq(category=category, question=question, answer=answer)
    sqlite_store.mark_unanswered_converted(item_id, created_faq["id"])
    return jsonify(
        {
            "faq": created_faq,
            "converted_id": item_id,
            "total_faqs": len(engine.faqs),
            "categories": engine.get_categories(),
        }
    ), 201


@app.route("/api/unanswered/<int:item_id>", methods=["DELETE"])
@require_admin_auth
def delete_unanswered(item_id: int):
    if not sqlite_store.delete_unanswered_question(item_id):
        return jsonify({"error": "Unanswered question not found."}), 404
    return jsonify({"deleted_id": item_id})


@app.route("/api/support", methods=["POST"])
def create_support():
    payload = request.get_json(silent=True) or {}
    name = str(payload.get("name", "")).strip()
    email = str(payload.get("email", "")).strip()
    question = str(payload.get("question", "")).strip()
    if len(name) < 2 or len(name) > 120:
        return jsonify({"error": "Please enter your name (2–120 characters)."}), 400
    if not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$", email) or len(email) > 200:
        return jsonify({"error": "Please enter a valid email address."}), 400
    if len(question) < 5 or len(question) > 2000:
        return jsonify({"error": "Please describe your question (at least 5 characters)."}), 400
    saved = sqlite_store.create_support_request(name, email, question)
    return jsonify(
        {
            "request": saved,
            "message": "Your support request has been submitted! Our team will review it shortly.",
        }
    ), 201


@app.route("/api/support", methods=["GET"])
@require_admin_auth
def list_support():
    status = request.args.get("status", "all").strip().lower()
    items = sqlite_store.list_support_requests(status)
    return jsonify(
        {
            "requests": items,
            "total": len(items),
            "open_count": sum(1 for r in items if r["status"] == "open"),
        }
    )


@app.route("/api/support/<int:req_id>", methods=["PUT"])
@require_admin_auth
def update_support(req_id: int):
    payload = request.get_json(silent=True) or {}
    status = str(payload.get("status", "")).strip().lower()
    if status not in ("open", "resolved"):
        return jsonify({"error": "Status must be 'open' or 'resolved'."}), 400
    updated = sqlite_store.update_support_status(req_id, status)
    if not updated:
        return jsonify({"error": "Support request not found."}), 404
    return jsonify({"request": updated})


@app.route("/api/support/<int:req_id>", methods=["DELETE"])
@require_admin_auth
def delete_support(req_id: int):
    if not sqlite_store.delete_support_request(req_id):
        return jsonify({"error": "Support request not found."}), 404
    return jsonify({"deleted_id": req_id})


@app.route("/api/feedback", methods=["POST"])
def submit_feedback():
    payload = request.get_json(silent=True) or {}
    message_id = str(payload.get("message_id", "")).strip()
    rating = str(payload.get("rating", "")).strip().lower()
    if not message_id or rating not in ("like", "dislike"):
        return jsonify({"error": "Valid 'message_id' and rating ('like' or 'dislike') are required."}), 400

    saved = sqlite_store.save_feedback(
        message_id=message_id,
        conversation_id=payload.get("conversation_id"),
        faq_id=payload.get("faq_id") if isinstance(payload.get("faq_id"), int) else None,
        question=str(payload.get("question", "User query")),
        answer=str(payload.get("answer", "")),
        rating=rating,
        comment=str(payload.get("comment", "")),
    )
    return jsonify({"feedback": saved, "message": "Thank you for your feedback!"}), 201


@app.route("/api/feedback/summary", methods=["GET"])
@require_admin_auth
def feedback_summary():
    return jsonify(sqlite_store.get_feedback_summary())


@app.route("/api/history", methods=["GET"])
def list_history():
    q = request.args.get("q", "")
    conversations = sqlite_store.list_conversations(q)
    return jsonify({"conversations": conversations, "total": len(conversations)})


@app.route("/api/history/<conv_id>", methods=["GET"])
def get_history_detail(conv_id: str):
    detail = sqlite_store.get_conversation(conv_id)
    if not detail:
        return jsonify({"error": "Conversation not found."}), 404
    return jsonify(detail)


@app.route("/api/history/<conv_id>", methods=["DELETE"])
def delete_history_item(conv_id: str):
    if not sqlite_store.delete_conversation(conv_id):
        return jsonify({"error": "Conversation not found."}), 404
    return jsonify({"deleted_id": conv_id})


@app.route("/api/history", methods=["DELETE"])
def clear_all_history():
    cleared = sqlite_store.clear_all_conversations()
    return jsonify({"cleared_count": cleared})


@app.route("/api/analytics", methods=["GET"])
def analytics():
    return jsonify(engine.get_analytics())


@app.route("/api/analytics/reset", methods=["POST"])
@require_admin_auth
def reset_analytics():
    sqlite_store.reset_faq_hits()
    return jsonify(engine.reset_analytics())


@app.route("/api/stats", methods=["GET"])
def stats():
    summary = engine.get_analytics()
    return jsonify(
        {
            "total_faqs": summary["total_faqs"],
            "questions_asked": summary["total_questions"],
            "matched_answers": summary["answered_questions"],
            "fallback_answers": summary["unanswered_questions"],
            "average_similarity": summary["average_similarity"],
            "categories": summary["categories"],
        }
    )


@app.errorhandler(500)
def internal_error(_error):
    return jsonify({"error": "An unexpected server error occurred."}), 500


if __name__ == "__main__":
    port = int(os.getenv("FLASK_PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=False)
