# NovaFAQ — AI-Powered FAQ Chatbot (CodeAlpha AI Internship Task 2)

An intelligent, full-stack FAQ chatbot that answers questions using **NLP text preprocessing**, **TF-IDF vectorization**, and **Cosine Similarity**, upgraded with **Smart FAQ Categories**, **Live Smart FAQ Suggestions**, **Selectable Chatbot Personality**, **Unanswered Question Tracker**, **Top 10 FAQ Popularity Ranking**, **Contact Support**, **Dedicated FAQ Search Page**, **Smooth Typing & Message Animations**, **Secure Admin Dashboard**, **Multilingual Support (English, Telugu, Hindi)**, **Voice Input**, **Confidence Scoring**, **Live Analytics**, **Response Feedback**, **Persistent SQLite Chat History & Search**, **Dark & Light Themes**, and **TXT / PDF Chat Export**.

---

## Complete Feature Suite

1. **NLP + TF-IDF + Cosine Similarity Engine**:
   - Cleans, lowercases, strips punctuation, tokenizes, removes English stop words, and stems/lemmatizes input text (NLTK + Scikit-learn in Python Flask, with an equivalent built-in TypeScript TF-IDF engine in `server.ts`).
   - Matches queries against 36+ curated FAQs across Education, College, Technology, Artificial Intelligence, Programming, and General Knowledge.
2. **Smart FAQ Categories**:
   - Interactive category cards with dedicated icons for Education, College, Technology, Artificial Intelligence, Programming, and General Knowledge (plus custom categories).
   - Users browse FAQs by category on both the Overview Dashboard and the dedicated FAQ Search page; admins can create, rename, and delete categories permanently.
3. **Smart FAQ Suggestions & Quick Replies**:
   - Live TF-IDF analysis while typing in the chatbot input suggests up to 3 clickable related FAQ questions from `backend/faqs.json`.
   - Every chatbot answer also includes up to 3 related follow-up FAQ suggestions computed with TF-IDF similarity.
4. **Chatbot Personality**:
   - Selectable **Friendly**, **Professional**, and **Simple** response styles available right in the chatbot composer toolbar and in **Settings** (saved in `localStorage`).
   - Adapts tone and framing while preserving the exact factual meaning of every FAQ dataset answer.
5. **Unanswered Question Tracker**:
   - Automatically logs questions scoring below the similarity threshold into SQLite (`unanswered_questions`) with timestamps, occurrence counts, and best similarity scores.
   - Admins review unanswered questions in **Manage FAQs → Admin Dashboard → Unanswered** and can convert any entry directly into a permanent FAQ (updating `backend/faqs.json` and rebuilding the TF-IDF index) or delete it.
6. **FAQ Popularity Ranking (Top 10)**:
   - Records real request counts per matched FAQ in SQLite (`faq_hits`).
   - Displays live **Top 10 Frequently Asked Questions** rankings on the **FAQ Search** page, **Analytics Dashboard**, and **Overview Dashboard**.
7. **Contact Support**:
   - Dedicated **Contact Support** page in the sidebar (also linked directly from unmatched chatbot answers with the user's question prefilled).
   - Validated Name, Email, and Question form saved persistently in SQLite (`support_requests`) with confirmation ticket ID.
   - Admins view, mark Resolved/Reopen, and delete support tickets in **Manage FAQs → Admin Dashboard → Support**.
8. **Dedicated FAQ Search Page**:
   - Dedicated **FAQ Search** view in the sidebar combining a real-time keyword search bar, Smart Category icon cards, matching Q&A results with one-click Ask in Chatbot, and the Top 10 Popular FAQs leaderboard.
9. **Chatbot Typing & Message Animations**:
   - Smooth animated bouncing typing indicator (`TypingIndicator`), subtle spring/fade-up message bubble appearance animations (`motion/react`), and a live `Sending…` spinner state on the Send button.
10. **Response Feedback System**:
    - Like and Dislike buttons below every chatbot response with optional comment box and thank-you confirmation stored in SQLite (`backend/chatbot.db`).
11. **Persistent Chat History & Keyword Search**:
    - Conversations and messages persist in SQLite with a dedicated **Chat History** page supporting keyword search, reopening past chats, deleting single chats, and Clear All History with confirmation.
12. **Dark Mode & Light Mode + TXT / PDF Chat Export**:
    - Dark Mode (deep navy/purple/electric-blue) and Light Mode (white/soft-grey/purple) saved in `localStorage`, plus formatted TXT and PDF (`jsPDF`) conversation exports.
13. **Secure Admin Panel, Multilingual (EN/TE/HI), Voice Input & Confidence Scores**:
    - `scrypt` password hashing with in-memory Bearer token authentication, server-side translation (`@google/genai` in Node / `deep-translator` in Flask), Web Speech API voice capture (`en-US`, `te-IN`, `hi-IN`), and exact cosine similarity percentages.

---

## Project Structure

```text
├── backend/
│   ├── app.py                # Python Flask REST API (NLTK, Scikit-learn, SQLite, deep-translator, Admin Auth)
│   ├── faqs.json             # Persistent FAQ dataset (36+ entries)
│   ├── categories.json       # Persistent category registry (auto-created)
│   ├── analytics.json        # Real backend usage analytics (auto-created)
│   ├── chatbot.db            # SQLite DB: conversations, messages, feedback, unanswered_questions, faq_hits, support_requests
│   └── requirements.txt      # Python dependencies
├── src/
│   ├── components/
│   │   ├── AdminPanel.tsx
│   │   ├── AnalyticsDashboard.tsx
│   │   ├── ChatHistoryView.tsx
│   │   ├── ChatMessageBubble.tsx
│   │   ├── ContactSupportView.tsx
│   │   ├── FaqKnowledgeBase.tsx
│   │   ├── FaqSearchView.tsx
│   │   ├── OverviewDashboard.tsx
│   │   ├── RightInfoPanel.tsx
│   │   ├── SettingsView.tsx
│   │   ├── SidebarDashboard.tsx
│   │   ├── TypingIndicator.tsx
│   │   └── WelcomeScreen.tsx
│   ├── hooks/
│   │   ├── useSpeechRecognition.ts
│   │   └── useTheme.ts
│   ├── nlp/
│   │   ├── adminAuth.ts
│   │   ├── personality.ts
│   │   ├── sqliteStore.ts
│   │   ├── tfidfEngine.ts
│   │   └── translator.ts
│   ├── services/
│   │   └── chatApi.ts
│   ├── types/
│   │   └── chat.ts
│   ├── utils/
│   │   ├── categoryIcons.ts
│   │   ├── exportChat.ts
│   │   └── languages.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── server.ts                 # Express server + Vite middleware (proxies to Flask when FLASK_API_URL is set)
├── .env.example
├── package.json
└── README.md
```

---

## Setup & Execution

### Option 1: Run with Python Flask Backend + React Frontend

1. **Install Python dependencies**:
   ```bash
   cd backend
   python3 -m venv venv
   source venv/bin/activate   # Windows: venv\Scripts\activate
   pip install -r requirements.txt
   ```

2. **(Optional) Configure Admin Password via environment variables**:
   ```bash
   export ADMIN_USERNAME="admin"
   export ADMIN_PASSWORD="your-strong-password"
   ```
   *(If `ADMIN_PASSWORD` is left blank, open **Manage FAQs → Admin Dashboard** to create your hashed admin account once via the built-in setup form.)*

3. **Start the Python Flask backend** (`http://127.0.0.1:5000`):
   ```bash
   python app.py
   ```

4. **Start the React frontend connected to Flask** (in a second terminal from the project root):
   ```bash
   npm install
   FLASK_API_URL=http://127.0.0.1:5000 npm run dev
   ```
   Open `http://localhost:3000`.

### Option 2: Standalone Full-Stack Start (Node + React)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Make sure `GEMINI_API_KEY` is set in your server environment (or AI Studio **Settings > Secrets**) for Telugu and Hindi translation.

---

## API Endpoints

| Method | Endpoint | Auth | Description |
| ------ | -------- | ---- | ----------- |
| `GET` | `/api/health` | Public | Backend health, active engine, FAQ count, supported personalities |
| `POST` | `/api/chat` | Public | Multilingual NLP + TF-IDF matching with personality styling, hit tracking, unanswered logging & related suggestions |
| `GET` | `/api/suggestions` | Public | Dataset-backed suggested questions grouped by category + popular questions |
| `GET` | `/api/suggestions/related?q=` | Public | Live TF-IDF similarity lookup returning 3 related FAQ suggestions for any draft query |
| `GET` | `/api/faqs` | Public | List FAQs (optional `?category=` filter) |
| `GET` | `/api/faqs/popular?limit=10` | Public | Top 10 frequently asked FAQs ranked by actual SQLite request counts |
| `GET` | `/api/categories` | Public | List categories with FAQ counts |
| `GET` | `/api/analytics` | Public | Real backend analytics summary, confidence tiers, frequent questions |
| `POST` | `/api/feedback` | Public | Submit Like/Dislike rating + optional comment for a bot response |
| `GET` | `/api/feedback/summary` | Admin | Total positive/negative feedback counts, helpfulness rate, recent comments |
| `GET` | `/api/unanswered` | Admin | List tracked unanswered questions with timestamps, counts & similarity scores |
| `POST` | `/api/unanswered/:id/convert` | Admin | Convert an unanswered question into a new permanent FAQ and rebuild TF-IDF |
| `DELETE` | `/api/unanswered/:id` | Admin | Delete an unanswered question tracker entry |
| `POST` | `/api/support` | Public | Submit a validated Contact Support request (name, email, question) |
| `GET` | `/api/support` | Admin | List submitted support requests |
| `PUT` | `/api/support/:id` | Admin | Mark a support ticket as `open` or `resolved` |
| `DELETE` | `/api/support/:id` | Admin | Delete a support request |
| `GET` | `/api/history` | Public | List saved conversations (supports `?q=<keyword>` search) |
| `GET` | `/api/history/:id` | Public | Fetch full conversation messages and feedback ratings |
| `DELETE` | `/api/history/:id` | Public | Delete a single saved conversation |
| `DELETE` | `/api/history` | Public | Clear all saved chat history |
| `GET` | `/api/admin/status` | Public | Check whether admin credentials exist and current session status |
| `POST` | `/api/admin/setup` | One-time | Create initial hashed admin credentials when unconfigured |
| `POST` | `/api/admin/login` | Public | Authenticate admin and receive Bearer token |
| `POST` | `/api/admin/logout` | Bearer | Revoke active admin Bearer session |
| `POST` | `/api/faqs` | Admin | Add a new FAQ and re-index TF-IDF |
| `PUT` | `/api/faqs/:id` | Admin | Edit an existing FAQ and re-index TF-IDF |
| `DELETE` | `/api/faqs/:id` | Admin | Delete an FAQ and re-index TF-IDF |
| `POST` | `/api/categories` | Admin | Create a new category |
| `PUT` | `/api/categories/:name` | Admin | Rename a category and update linked FAQs |
| `DELETE` | `/api/categories/:name` | Admin | Delete a category (with optional FAQ reassignment) |
| `POST` | `/api/analytics/reset` | Admin | Reset recorded backend analytics and FAQ popularity hits |
