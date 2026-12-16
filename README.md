# 🎓 Study Matrix — Spaced Repetition & Exam Priority Planner

<div align="center">

[![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite_8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Gemini](https://img.shields.io/badge/Gemini_AI-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Ollama](https://img.shields.io/badge/Ollama-Local_AI-black?style=for-the-badge&logo=ollama&logoColor=white)](https://ollama.ai/)
[![Brevo](https://img.shields.io/badge/Brevo-Email_API-0B996E?style=for-the-badge)](https://www.brevo.com/)
[![Resend](https://img.shields.io/badge/Resend-Email_API-000000?style=for-the-badge)](https://resend.com/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![JWT](https://img.shields.io/badge/JWT-httpOnly_Cookie-black?style=for-the-badge&logo=jsonwebtokens)](https://jwt.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)

<p align="center">
  <b>A full-stack spaced repetition revision engine combining the SuperMemo (SM-2) algorithm, automated PDF syllabus ingestion (Course Handouts), Gemini AI &amp; Ollama tutoring with SSE streaming, Brevo/Resend study reminder emails, RBAC admin telemetry, and a dark-glass React frontend deployable on Vercel + Render.</b>
</p>

</div>

---

## 🏛️ System Architecture

```mermaid
graph TD
    Client["React 19 Frontend (:3000 / Vercel)<br/>(Vite 8, Tailwind v4, Lucide React, React Router v7)"]

    subgraph ExpressServer["Node.js Express Backend (:5000 / Render)"]
        Middleware["Security Headers, CORS, CSRF Origin Check, Rate Limiter, Validation & Multer"]
        AuthMiddleware["httpOnly JWT Cookie & RBAC Guard (protect, authorize)"]

        subgraph Controllers["API Controllers"]
            AuthController["Auth & Calendar Controller (/api/auth)"]
            TopicController["Topic Controller (/api/topics)"]
            SyllabusController["Syllabus Controller (/api/syllabus)"]
            TutorController["AI Tutor Controller (/api/tutor)"]
            ReminderController["Reminder Controller (/api/reminders)"]
            AdminController["Admin Controller (/api/admin)"]
        end

        subgraph Engines["Core Logic & Engines"]
            SM2Engine["SuperMemo SM-2 Engine<br/>(Ease Factor, Intervals, Streak Queue)"]
            PriorityEngine["Priority Engine<br/>(Marks, Difficulty, Weak Boost & Recall Urgency)"]
            PdfParser["PDF Parsing Engine (pdf-parse)<br/>(Course Handouts, Modules, Lecture Plans)"]
            TutorService["AI Tutor Service<br/>(Gemini 3.5 Flash Lite / Ollama + MongoDB & Memory Cache)"]
            ReminderService["Reminder Service<br/>(Brevo / Resend + Hourly Calendar Scheduler)"]
            BcryptEngine["Bcrypt Hashing & Crypto Reset Tokens"]
        end
    end

    subgraph Database["MongoDB Database (Local / Atlas)"]
        UsersCollection[("users Collection<br/>(auth, academicCalendar, reset tokens)")]
        TopicsCollection[("studytopics Collection<br/>(SM-2, priorityScore, cachedLesson, cachedQuiz)")]
    end

    subgraph ExternalServices["AI & Email Services"]
        GeminiAPI["Google Gemini API (gemini-3.5-flash-lite)"]
        OllamaEngine["Local Ollama (:11434, default qwen2.5:3b)"]
        EmailAPI["Brevo / Resend HTTPS Email APIs"]
    end

    Client -->|"Same-Origin /api Proxy & SSE"| Middleware
    Middleware --> AuthMiddleware
    AuthMiddleware --> Controllers

    AuthController --> BcryptEngine
    AuthController --> ReminderService
    AuthController --> UsersCollection

    TopicController --> SM2Engine
    TopicController --> PriorityEngine
    TopicController --> TopicsCollection

    SyllabusController --> PdfParser
    SyllabusController --> PriorityEngine
    SyllabusController --> TopicsCollection

    TutorController --> TutorService
    TutorController --> SM2Engine
    TutorController --> TopicsCollection

    ReminderController --> ReminderService
    ReminderService --> EmailAPI
    ReminderService --> UsersCollection
    ReminderService --> TopicsCollection

    AdminController --> UsersCollection
    AdminController --> TopicsCollection
    AdminController --> GeminiAPI
    AdminController --> OllamaEngine

    TutorService --> GeminiAPI
    TutorService --> OllamaEngine
```

---

## 🔄 Syllabus Ingestion & Spaced Repetition Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Student
    participant UI as React Dashboard
    participant API as Express API
    participant Parser as PDF Ingestion Engine
    participant DB as MongoDB (StudyTopic)
    participant Tutor as AI Tutor (Gemini / Ollama)
    participant SM2 as SM-2 Repetition Engine

    Student->>UI: Upload Course Handout (CHO) PDF
    UI->>API: Multipart POST /api/syllabus/upload-pdf or /upload-and-import
    API->>Parser: Parse Buffer & Extract Modules + Lecture Plan
    Parser-->>API: Array of Topics with Marks & Suggested Difficulty
    API->>DB: Batch Insert Topics with Priority Score
    DB-->>UI: 201 Created (Topics populated into student queue)

    loop Daily Active-Recall Revision
        Student->>UI: Filter Due / Weak Topics (Grid Pagination or Sequence Mode)
        Student->>UI: Open AI Tutor Drawer or Active-Recall Review Modal
        UI->>API: Stream Lesson (/api/tutor/explain-stream) or Quiz (/api/tutor/quiz-question)
        API->>Tutor: Check MongoDB Cache or Query Gemini / Ollama
        Tutor-->>UI: Structured Lesson + Doubt Q&A + 4-Question MCQ Battery
        Student->>UI: Complete MCQ / Flip Card or Submit Written Recall
        UI->>API: Process Review (/api/topics/:id/review or /api/tutor/grade-quiz)
        API->>SM2: Compute New Ease Factor (EF') & Next Interval (Days)
        SM2->>DB: Update repetition, interval, easeFactor, priorityScore & nextReviewDate
        DB-->>UI: Live Dashboard Updated & Next Review Scheduled
    end
```

---

## ✨ Core Features

- **🕯️ Study Sanctuary Dark-Glass UI**:
  - Crisp unblurred dark-translucent cards (`rgba(20, 21, 24, 0.90)`) with rosewood accents (`#B46A72`, `#F0A3AA`) layered over a softly blurred (`blur(7px)`) conservatory background (`SanctuaryBackground.jsx`) with floating golden dust motes and candlelight animations.
  - Non-wrapping responsive navbar and Web Audio API focus chimes (`audioStudySynth.js`).

- **📚 Course Handout (CHO) Accountability, Grid Pagination & Sequence Mode**:
  - Groups imported topics by course handout (`choBreakdown`) with syllabus coverage %, mastered counts, due-today counters, and one-click course filtering or deletion.
  - **Grid View** paginates 8 cards at a time (`Show 8 More`, `Show All`, `Show Less`) to keep scroll height manageable, alongside per-subject **Sequence Mode** (`Prev` / `Next` stepper), full-width search + clear button, and status pills (`All`, `Due`, `Weak`, `Mastered`, `New`).

- **☑️ Interactive PDF Ingestion Checklist & Weak Area Prioritization**:
  - Upload CHO PDFs to extract modules and lecture plans (`pdf-parse`) into an editable checklist before importing.
  - Toggle **Weak Areas** (`1.5x` priority multiplier, minimum difficulty 4) during topic creation, during CHO import, per card (`PUT /api/topics/:id/weak`), or in bulk selection mode (`PUT /api/topics/weak-batch`).

- **🎯 Multi-Question Active-Recall MCQ & Live Streaming AI Tutor**:
  - `ReviewModal` generates a 4-question MCQ battery (`POST /api/tutor/quiz-question`) via **Gemini API** (`gemini-3.5-flash-lite` default) or **Ollama**, with a 20s recall timer, hints, distractor traps, automated composite SM-2 scoring, and a **Flip Card** self-rating mode.
  - `LocalTutorDrawer` streams structured **Concept** lessons over SSE (`POST /api/tutor/explain-stream` with `/api/tutor/explain` fallback and MongoDB `cachedLesson` persistence), interactive **Doubt / Q&A**, and written **Recall Quiz** auto-grading (`POST /api/tutor/grade-quiz`).

- **⏱️ SuperMemo (SM-2) & Priority Score Engine**:
  - Dynamic Ease Factor formula:
    $$EF' = EF + (0.1 - (5 - q) \times (0.08 + (5 - q) \times 0.02))$$
    *(with hard floor at $1.3$)*
  - Intervals progress from 1 day → 3 days → $\text{round}(\text{interval} \times EF')$, resetting streaks on ratings below 3 and logging `reviewHistory`.
  - Priority scoring (`server/utils/priorityEngine.js`):
    $$\text{Priority Score} = \text{Marks} \times (1 + (\text{Difficulty} - 1) \times 0.15) \times (\text{1.5 if Weak Area}) \times \text{Recall Urgency}$$
    where `Recall Urgency` is `1.25` for low recent confidence ($\le 2$), `1.2` when `easeFactor < 2.2`, `1.1` when unreviewed, and `1.0` otherwise.

- **📅 Server-Synced Academic Calendar & Email Reminders (Brevo + Resend)**:
  - Interactive mini calendar and countdowns for **FA / Quiz**, **Midsem**, and **Compre** milestones persisted to MongoDB (`GET/PUT /api/auth/calendar`) with per-user cookie fallback.
  - Manual reminder emails (`POST /api/reminders/send`) and hourly scheduled digest checks (`reminderService.js`) delivered via **Brevo HTTPS API** (works without a custom domain on Render Free tier) or **Resend API**, plus a `mailto:` fallback.

- **🔐 Hardened Authentication, Password Reset & Admin RBAC**:
  - `httpOnly` JWT cookies, declarative request body validation (`validateMiddleware.js`), auth/reminder rate limiting (`rateLimitMiddleware.js`), defensive security headers & origin-checked CSRF protection (`securityMiddleware.js`).
  - Self-service **Forgot Password** (`/forgot-password`) and **Reset Password** (`/reset-password`) flows using SHA-256 hashed 15-minute reset tokens (`POST /api/auth/forgot-password`, `POST /api/auth/reset-password`).
  - Restricted `AdminModal` (`role: 'admin'`) with user/topic telemetry, AI status (`Gemini` / `Ollama`), and `student` ↔ `admin` role management.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, Lucide React, React Router v7, Axios |
| **Backend** | Node.js (v20+), Express.js 4 |
| **AI Inference** | Google Gemini REST API (`gemini-3.5-flash-lite` default) & Local Ollama (`qwen2.5:3b`) with structured CS fallback |
| **Email Delivery** | Brevo Transactional Email REST API (`BREVO_API_KEY`) & Resend REST API (`RESEND_API_KEY`) |
| **Database & ODM** | MongoDB (Local or Atlas Cluster), Mongoose 8 |
| **File Uploads & Parsing** | `multer` (Memory storage), `pdf-parse` |
| **Security & Middleware** | `bcryptjs`, `jsonwebtoken` (JWT `httpOnly` cookies), `cookie-parser`, custom CSRF/rate-limit/validation middlewares |
| **DevOps, Testing & CI** | `node --test` (23 backend unit & integration tests), `oxlint`, Docker + Nginx, GitHub Actions CI, Vercel + Render |

---

## 📂 Project Structure

```text
├── .github/workflows/
│   └── ci.yml                      # GitHub Actions CI (backend tests + frontend lint/build)
├── client/                         # React 19 + Vite 8 Frontend
│   ├── public/                     # Static assets (study sanctuary artwork)
│   ├── src/
│   │   ├── api/
│   │   │   └── client.js           # Axios client (VITE_API_URL / /api) & 401 handler
│   │   ├── context/
│   │   │   └── AuthContext.jsx     # httpOnly cookie session verification, login/register/logout
│   │   ├── components/
│   │   │   ├── Navbar.jsx          # Top bar with Admin Console, Add Topic, Import CHO & Logout
│   │   │   ├── TopicCard.jsx       # Priority card, Weak Area toggle, difficulty selector & SM-2 status
│   │   │   ├── ReviewModal.jsx     # 4-question Active Recall MCQ battery & Flip Card modal
│   │   │   ├── HandoutUploader.jsx # PDF dropzone & checklist importer
│   │   │   ├── LocalTutorDrawer.jsx# SSE streaming lesson, Doubt Q&A & written Recall Quiz
│   │   │   ├── AddTopicModal.jsx   # Single topic creation dialog (with Weak Area option)
│   │   │   ├── AdminModal.jsx      # Restricted Admin telemetry & user role console
│   │   │   └── SanctuaryBackground.jsx # Blurred conservatory artwork & ambient dust motes
│   │   ├── pages/
│   │   │   ├── Login.jsx           # Student/admin sign-in page with Forgot Password link
│   │   │   ├── Signup.jsx          # Student registration page
│   │   │   ├── ForgotPassword.jsx  # Password reset request page
│   │   │   ├── ResetPassword.jsx   # Token-based password reset page
│   │   │   └── Dashboard.jsx       # Main planner, synced calendar, Grid pagination & Sequence Mode
│   │   ├── utils/
│   │   │   ├── audioStudySynth.js  # Web Audio API focus chimes & soundscapes
│   │   │   └── cookieStorage.js    # Cookie helpers for client preferences
│   │   ├── App.jsx                 # React Router v7 & ProtectedRoute / PublicRoute guards
│   │   └── index.css               # Tailwind v4 dark-glass theme & animations
│   ├── Dockerfile                  # Multi-stage Vite -> Nginx container
│   ├── nginx.conf                  # Nginx SPA & /api proxy config
│   ├── vercel.json                 # Vercel /api -> Render rewrite & SPA routing fallback
│   ├── vite.config.js              # Vite config (port 3000, /api proxy to :5000)
│   └── package.json
│
├── server/                         # Node.js + Express Backend
│   ├── config/
│   │   └── db.js                   # Mongoose MongoDB connection handler
│   ├── controllers/
│   │   ├── authController.js       # Auth, synced calendar, forgot/reset password & logout
│   │   ├── syllabusController.js   # PDF handout upload, preview & auto-import handlers
│   │   ├── topicController.js      # Topic CRUD, pagination, weak-batch & SM-2 review
│   │   ├── tutorController.js      # AI status, SSE streaming lessons, doubt Q&A & quiz grading
│   │   ├── reminderController.js   # Brevo/Resend study reminder email controller
│   │   └── adminController.js      # Admin telemetry stats, paginated user roster & role updates
│   ├── middleware/
│   │   ├── authMiddleware.js       # JWT protect & role-based authorize middlewares
│   │   ├── rateLimitMiddleware.js  # In-memory sliding-window rate limiter
│   │   ├── securityMiddleware.js   # Security headers & Origin/Referer CSRF guard
│   │   ├── validateMiddleware.js   # Declarative request body schema validator
│   │   └── uploadMiddleware.js     # Multer in-memory PDF upload configuration
│   ├── models/
│   │   ├── User.js                 # User schema with academicCalendar & reset token fields
│   │   └── StudyTopic.js           # StudyTopic schema with SM-2, priorityScore & AI cache
│   ├── routes/                     # Express route definitions
│   ├── scripts/
│   │   ├── ingestCHO.js            # CLI utility for parsing & importing PDF handouts
│   │   └── createAdmin.js          # CLI utility to create or promote an admin account
│   ├── services/
│   │   ├── localTutorService.js    # Gemini REST/SSE & Ollama client, JSON recovery & caches
│   │   └── reminderService.js      # Brevo/Resend email senders & hourly digest scheduler
│   ├── tests/                      # Backend unit & API integration tests (node --test)
│   ├── utils/
│   │   ├── priorityEngine.js       # Exam weightage, difficulty, weak-area & urgency scorer
│   │   ├── spacedRepetition.js     # SuperMemo SM-2 interval & ease factor algorithm
│   │   └── syllabusParser.js       # Heuristic PDF text cleaner & CHO parser
│   ├── Dockerfile
│   ├── .env.example
│   ├── package.json
│   └── server.js                   # Express application entry point (exports app + startServer)
│
├── docker-compose.yml              # Full-stack MongoDB + Server + Client Nginx compose
├── render.yaml                     # Render Web Service blueprint
├── .dockerignore
├── .gitignore
└── README.md
```

---

## 📡 API Endpoints

### 1. Authentication & Calendar (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register user (`name`, `email`, `password`) & set `httpOnly` JWT cookie |
| `POST` | `/api/auth/login` | Public | Authenticate user & set `httpOnly` JWT cookie |
| `POST` | `/api/auth/forgot-password` | Public | Generate 15-min reset token & send reset link via Brevo/Resend (or dev fallback) |
| `POST` | `/api/auth/reset-password` | Public | Validate token & update user password |
| `GET` | `/api/auth/me` | Private | Retrieve logged-in user profile |
| `GET` | `/api/auth/calendar` | Private | Load saved academic calendar milestone dates |
| `PUT` | `/api/auth/calendar` | Private | Save `fa`, `midsem`, `compre`, `reminderDays`, and `selectedMilestone` |
| `POST` | `/api/auth/logout` | Public | Clear `token` and `user` cookies |

### 2. Study Topics & Spaced Repetition (`/api/topics`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/topics` | Private | Get topics sorted by `priorityScore` (supports `?course=`, `?page=`, `?limit=`) |
| `GET` | `/api/topics/today` | Private | Get pending reviews due today (`nextReviewDate <= endOfDay`) |
| `POST` | `/api/topics` | Private | Create a topic (`name`, `marks`, `difficulty`, `course`, `module`, `isWeakArea`) |
| `POST` | `/api/topics/bulk` | Private | Bulk import syllabus topics from checklist |
| `PUT` | `/api/topics/weak-batch` | Private | Batch-update `isWeakArea` flags via `weakTopicIds` & recalculate priorities |
| `PUT` | `/api/topics/:id/review` | Private | Process SM-2 review rating ($1 \to 5$), update interval & schedule |
| `PUT` | `/api/topics/:id/difficulty` | Private | Update topic difficulty and recalculate `priorityScore` |
| `PUT` | `/api/topics/:id/weak` | Private | Toggle `isWeakArea` flag and boost priority |
| `DELETE` | `/api/topics/:id` | Private | Remove a single topic |
| `DELETE` | `/api/topics/bulk` | Private | Bulk delete topics by `topicIds` array |
| `DELETE` | `/api/topics/course/:courseName` | Private | Delete all topics belonging to a course handout |

### 3. AI Tutor (`/api/tutor`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tutor/status` | Private | Check Gemini API or Ollama availability and active model |
| `POST` | `/api/tutor/explain` | Private | Generate/fetch cached structured lesson (concept, code blueprint, traps, quiz) |
| `POST` | `/api/tutor/explain-stream` | Private | Stream lesson chunks over Server-Sent Events (`text/event-stream`) |
| `POST` | `/api/tutor/ask` | Private | Ask a follow-up question (alias: `POST /api/tutor/doubt`) |
| `POST` | `/api/tutor/quiz-question` | Private | Generate/fetch cached 4-question MCQ battery via Gemini or Ollama |
| `POST` | `/api/tutor/grade-quiz` | Private | Grade written recall answer ($1 \to 5$) and update SM-2 schedule |

### 4. Syllabus PDF Ingestion (`/api/syllabus`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/syllabus/upload-pdf` | Private | Upload PDF handout (`handout` multipart field) & preview extracted checklist |
| `POST` | `/api/syllabus/upload-and-import` | Private | Upload PDF, parse topics & auto-insert directly into MongoDB |

### 5. Study Reminders (`/api/reminders`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/reminders/send` | Private | Send reminder email via Brevo or Resend strictly to `req.user.email` |

### 6. Admin & Health (`/api/admin`, `/api/health`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/stats` | Restricted (`admin`) | System metrics, user counts, learning stats, and Gemini/Ollama AI health |
| `GET` | `/api/admin/users` | Restricted (`admin`) | List users with topic/review counts (supports `?page=`, `?limit=`) |
| `PATCH` | `/api/admin/users/:id/role` | Restricted (`admin`) | Promote or demote user role (`student` $\leftrightarrow$ `admin`) |
| `GET` | `/api/health` | Public | Server uptime and health verification |

---

## 💻 Installation & Quick Start

### 1. Prerequisites
- **Node.js**: v20+ installed
- **MongoDB**: Running locally at `mongodb://127.0.0.1:27017` or a MongoDB Atlas URI
- **(Optional) Gemini API Key or Ollama**: Set `GEMINI_API_KEY` (recommended) or run `ollama serve` + `ollama pull qwen2.5:3b`
- **(Optional) Brevo or Resend API Key**: For in-app reminder emails and password-reset emails

### 2. Run Locally (Server + Client)

```bash
# Terminal 1 — Backend (http://localhost:5000)
cd server
npm install
cp .env.example .env
npm run dev

# Terminal 2 — Frontend (http://localhost:3000)
cd client
npm install
npm run dev
```

### 3. Run Tests & Checks

```bash
# Backend unit & integration tests (requires MongoDB running at MONGO_URI)
npm --prefix server test

# Frontend lint & production build
npm --prefix client run lint
npm --prefix client run build
```

### 4. Run with Docker Compose

```bash
docker compose up --build
```

---

## ☁️ Deploying on Render + Vercel

1. **MongoDB Atlas:** Create a cluster, add a DB user, allow `0.0.0.0/0` in **Network Access**, and copy your SRV URI (`/study_matrix`).
2. **Render (Backend):** Deploy `server/` using [render.yaml](file:///home/anvi/Work/bee_proj/render.yaml) (`Root Directory: server`, `Build: npm install`, `Start: npm start`, `Health Check Path: /api/health`). Set `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` (your Vercel URL), `GEMINI_API_KEY`, and `BREVO_API_KEY` + `BREVO_SENDER_EMAIL` (or `RESEND_API_KEY` + `RESEND_FROM_EMAIL`).
3. **Vercel (Frontend):** Import `client/` (`Framework Preset: Vite`, `Build: npm run build`, `Output: dist`). Update `destination` in [client/vercel.json](file:///home/anvi/Work/bee_proj/client/vercel.json) if your Render URL differs from `https://study-matrix-api.onrender.com`, and leave `VITE_API_URL` unset so `/api/*` proxies same-origin for `httpOnly` cookies.

---

## ⚡ CLI Tools

```bash
cd server

# Ingest a Course Handout PDF from CLI
npm run ingest-cho <path-to-pdf> [user-email]

# Create or promote an admin user
npm run create-admin -- [email] [password] [name]
```

---

## ⚙️ Environment Variables

Configure your `server/.env` file (see [server/.env.example](file:///home/anvi/Work/bee_proj/server/.env.example)):

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `PORT` | Backend server port | `5000` |
| `NODE_ENV` | Application environment | `development` |
| `MONGO_URI` | MongoDB connection URI | `mongodb://127.0.0.1:27017/study_matrix` |
| `JWT_SECRET` | Secret key for signing JWT tokens | `your_super_secret_jwt_key` |
| `JWT_EXPIRES_IN` | Token duration | `7d` |
| `CLIENT_URL` | Allowed frontend origin(s), comma-separated | `http://localhost:3000` |
| `COOKIE_SAMESITE` | Set `none` only if calling Render cross-origin via `VITE_API_URL` | `lax` |
| `GEMINI_API_KEY` | Google Gemini API key *(recommended for cloud AI)* | `AQ....` / `AIza...` |
| `GEMINI_MODEL` | Gemini model ID | `gemini-3.5-flash-lite` |
| `OLLAMA_HOST` | Local Ollama host *(optional fallback)* | `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | Local Ollama model identifier | `qwen2.5:3b` |
| `BREVO_API_KEY` | Brevo transactional email API key *(works without custom domain)* | `xkeysib-...` |
| `BREVO_SENDER_EMAIL` | Verified Brevo sender address | `Study Matrix <you@gmail.com>` |
| `RESEND_API_KEY` | Resend API key *(optional fallback)* | `re_your_resend_api_key` |
| `RESEND_FROM_EMAIL` | Sender address for Resend emails | `Study Matrix <onboarding@resend.dev>` |

---

## 🛡️ License

Distributed under the **MIT License**. See `LICENSE` for more information.
