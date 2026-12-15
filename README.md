# 🎓 Study Matrix — Spaced Repetition & Exam Priority Planner

<div align="center">

[![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite_8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Ollama](https://img.shields.io/badge/Ollama-Local_AI-black?style=for-the-badge&logo=ollama&logoColor=white)](https://ollama.ai/)
[![Resend](https://img.shields.io/badge/Resend-Email_Reminders-000000?style=for-the-badge)](https://resend.com/)
[![JWT](https://img.shields.io/badge/JWT-black?style=for-the-badge&logo=jsonwebtokens)](https://jwt.io/)
[![Multer](https://img.shields.io/badge/Multer-Multipart_Uploads-FF6B6B?style=for-the-badge)](https://github.com/expressjs/multer)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)

<p align="center">
  <b>A full-stack spaced repetition revision engine combining the SuperMemo (SM-2) algorithm, automated PDF syllabus ingestion (Course Handouts), local AI tutoring (Ollama), Resend study reminder emails, RBAC admin telemetry, and a frosted-glass React frontend.</b>
</p>

</div>

---

## 🏛️ System Architecture

```mermaid
graph TD
    Client["React 19 Frontend (:3000)<br/>(Vite 8, Tailwind v4, Lucide React, React Router v7)"]

    subgraph ExpressServer["Node.js Express Backend (:5000)"]
        Middleware["Middlewares (CORS, Cookie Parser, JSON Body Parser, Multer)"]
        AuthMiddleware["JWT Authentication & RBAC Guard (protect, authorize)"]

        subgraph Controllers["API Controllers"]
            AuthController["Auth Controller (/api/auth)"]
            TopicController["Topic Controller (/api/topics)"]
            SyllabusController["Syllabus Controller (/api/syllabus)"]
            TutorController["AI Tutor Controller (/api/tutor)"]
            ReminderController["Reminder Controller (/api/reminders)"]
            AdminController["Admin Controller (/api/admin)"]
        end

        subgraph Engines["Core Logic & Engines"]
            SM2Engine["SuperMemo SM-2 Engine<br/>(Ease Factor, Intervals, Streak Queue)"]
            PdfParser["PDF Parsing Engine (pdf-parse)<br/>(Course Handouts, Modules, Lecture Plans)"]
            LocalTutor["Local AI Tutor Service<br/>(Ollama + In-Memory Cache + GFG/MDN Fallback)"]
            BcryptEngine["Bcrypt Salt Hashing"]
        end
    end

    subgraph Database["MongoDB Database (:27017)"]
        UsersCollection[("users Collection")]
        TopicsCollection[("studytopics Collection")]
    end

    subgraph ExternalServices["Local AI & Email Services"]
        OllamaEngine["Ollama Service (:11434, default qwen2.5:3b)"]
        ResendAPI["Resend Email API (api.resend.com)"]
    end

    Client -->|"HTTP Proxy (/api) & Multipart Uploads"| Middleware
    Middleware --> AuthMiddleware
    AuthMiddleware --> Controllers

    AuthController --> BcryptEngine
    AuthController --> UsersCollection

    TopicController --> SM2Engine
    TopicController --> TopicsCollection

    SyllabusController --> PdfParser
    SyllabusController --> TopicsCollection

    TutorController --> LocalTutor
    TutorController --> SM2Engine
    TutorController --> TopicsCollection

    ReminderController --> ResendAPI
    AdminController --> UsersCollection
    AdminController --> TopicsCollection
    AdminController --> OllamaEngine

    LocalTutor --> OllamaEngine
```

---

## 🔄 Syllabus Ingestion & Spaced Repetition Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Student
    participant UI as React Dashboard (:3000)
    participant API as Express API (/api/syllabus)
    participant Parser as PDF Ingestion Engine
    participant DB as MongoDB (StudyTopic)
    participant Tutor as Local AI Tutor (Ollama)
    participant SM2 as SM-2 Repetition Engine

    Student->>UI: Upload Course Handout (CHO) PDF
    UI->>API: Multipart POST /api/syllabus/upload-pdf (preview) or /upload-and-import
    API->>Parser: Parse Buffer & Extract Modules + Lecture Plan
    Parser-->>API: Array of Topics with Marks & Suggested Difficulty
    API->>DB: Batch Insert Topics with Priority Score (Marks / Difficulty)
    DB-->>UI: 201 Created (Topics populated into student queue)

    loop Daily Active-Recall Revision
        Student->>UI: View Due Today Topics (nextReviewDate <= Today)
        Student->>UI: Open Local AI Tutor Drawer or Active-Recall Review Modal
        UI->>API: Request Lesson (/api/tutor/explain) or Quiz (/api/tutor/quiz-question)
        API->>Tutor: Generate Concept Blueprint, Exam Traps & 4-Question MCQ Battery
        Tutor-->>UI: Structured Lesson + Doubt Q&A + Active-Recall Quiz
        Student->>UI: Complete MCQ / Flip Card or Submit Written Recall
        UI->>API: Process Review (/api/topics/:id/review or /api/tutor/grade-quiz)
        API->>SM2: Compute New Ease Factor (EF') & Next Interval (Days)
        SM2->>DB: Update repetition, interval, easeFactor, and nextReviewDate
        DB-->>UI: Live Dashboard Updated & Next Review Scheduled
    end
```

---

## ✨ Core Features

- **🕯️ Study Sanctuary Glassmorphic UI**:
  - Warm parchment-and-rosewood frosted glass aesthetic (`#FAF7F2`, `#B46A72`, `#2D3A47`, `#A8B58A`) with `SanctuaryBackground` ambient cinemagraph particles and `audioStudySynth.js` Web Audio API focus chimes.
  - Responsive navbar with mobile-friendly quick actions and error-retry fallback banner if topic fetching fails.

- **📚 Course Handout (CHO) Accountability Deck & Sequence Mode**:
  - Groups imported topics by course handout (`choBreakdown`) with syllabus coverage %, mastered counts, due-today counters, and one-click course filtering or bulk deletion.
  - Switch between **Grid View** and per-subject **Sequence Mode** (`Prev` / `Next` stepper per course) with search + clear button and status pills (`All`, `Due`, `Mastered`, `New`).

- **☑️ Interactive PDF Ingestion Checklist & Weak Area Prioritization**:
  - Upload CHO PDFs to extract modules and lecture plans (`pdf-parse`) into an editable checklist before importing.
  - Flag individual **Weak Areas** (`1.5x` priority multiplier, minimum difficulty 4) either during import or directly via `PUT /api/topics/:id/weak`.

- **🎯 Multi-Question Active-Recall MCQ & 3D Flip Cards**:
  - `ReviewModal` generates a 4-question MCQ battery via local Ollama AI (`POST /api/tutor/quiz-question`) with a 20s recall timer, hints, distractor traps, and automated composite SM-2 scoring, plus a **Flip Card** self-rating mode.
  - `LocalTutorDrawer` provides structured **Concept** lessons (with curated GeeksforGeeks/MDN fallback when Ollama is offline), interactive **Doubt / Q&A**, and written **Recall Quiz** auto-grading (`POST /api/tutor/grade-quiz`).

- **⏱️ SuperMemo (SM-2) Spaced Repetition**:
  - Dynamic Ease Factor formula:
    $$EF' = EF + (0.1 - (5 - q) \times (0.08 + (5 - q) \times 0.02))$$
    *(with hard floor at $1.3$)*
  - Intervals progress from 1 day → 3 days → $\text{round}(\text{interval} \times EF')$, resetting streaks on ratings below 3, and logging `reviewHistory` entries.

- **📊 Priority Score Engine**:
  - Ranks topics by exam ROI:
    $$\text{Priority Score} = \frac{\text{Marks (Weightage)}}{\text{Difficulty}} \times (\text{1.5 if Weak Area})$$

- **📅 Academic Calendar Milestones & Resend Email Reminders**:
  - Interactive mini calendar and configurable countdowns for **FA / Quiz**, **Midsem**, and **Compre** milestones (persisted per user in cookies).
  - Study reminder preview modal with direct **Resend API** email delivery (`POST /api/reminders/send`, strictly restricted to the logged-in user's email) alongside an **"Open Mail App"** (`mailto:`) fallback.

- **🛡️ Role-Based Admin Console (`AdminModal`)**:
  - Restricted to `role: 'admin'` accounts: displays user counts, topic/review telemetry, average SM-2 ease factor, live Ollama model inventory, and student ↔ admin role management.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, Lucide React, React Router v7, Axios |
| **Backend** | Node.js (v18+), Express.js 4 |
| **Local AI Inference** | Ollama (`qwen2.5:3b` default, configurable via `OLLAMA_MODEL`) with GeeksforGeeks & MDN fallback |
| **Email Delivery** | Resend REST API (`POST /api/reminders/send`) |
| **Database & ODM** | MongoDB (Local or Atlas Cluster), Mongoose 8 |
| **File Uploads & Parsing** | `multer` (Memory storage), `pdf-parse` |
| **Security & Utilities** | `bcryptjs`, `jsonwebtoken` (JWT), `cookie-parser`, `dotenv`, `cors` |
| **Development & Tooling** | `nodemon` (Backend hot-reload), Vite HMR, `oxlint` (Frontend linter) |

---

## 📂 Project Structure

```text
├── client/                         # React 19 + Vite 8 Frontend
│   ├── public/                     # Static assets (study sanctuary artwork)
│   ├── src/
│   │   ├── api/
│   │   │   └── client.js           # Axios instance with JWT interceptors & 401 handler
│   │   ├── context/
│   │   │   └── AuthContext.jsx     # Auth state, cookie persistence, login/register/logout
│   │   ├── components/
│   │   │   ├── Navbar.jsx          # Top bar with Admin Console, Add Topic, Import CHO & Logout
│   │   │   ├── TopicCard.jsx       # Priority card with difficulty selector & SM-2 status
│   │   │   ├── ReviewModal.jsx     # 4-question Active Recall MCQ battery & Flip Card modal
│   │   │   ├── HandoutUploader.jsx # PDF dropzone & checklist importer
│   │   │   ├── LocalTutorDrawer.jsx# Ollama concept lesson, Doubt Q&A & written Recall Quiz
│   │   │   ├── AddTopicModal.jsx   # Single topic creation dialog
│   │   │   ├── AdminModal.jsx      # Restricted Admin telemetry & user role console
│   │   │   └── SanctuaryBackground.jsx # Animated ambient canvas background
│   │   ├── pages/
│   │   │   ├── Login.jsx           # Student/admin sign-in page
│   │   │   ├── Signup.jsx          # Student registration page
│   │   │   └── Dashboard.jsx       # Main planner, stats, calendar, email modal & topic deck
│   │   ├── utils/
│   │   │   ├── audioStudySynth.js  # Web Audio API focus chimes & soundscapes
│   │   │   └── cookieStorage.js    # Cookie helpers for session & calendar preferences
│   │   ├── App.jsx                 # React Router v7 & ProtectedRoute / PublicRoute guards
│   │   ├── index.css               # Tailwind v4 glassmorphic theme & styles
│   │   └── main.jsx                # React root entry point
│   ├── vite.config.js              # Vite config (port 3000, /api proxy to :5000)
│   └── package.json                # Frontend dependencies & scripts (dev, build, lint, preview)
│
├── server/                         # Node.js + Express Backend
│   ├── config/
│   │   └── db.js                   # Mongoose MongoDB connection handler
│   ├── controllers/
│   │   ├── authController.js       # Auth handlers (register, login, getMe, logout)
│   │   ├── syllabusController.js   # PDF handout upload, preview & auto-import handlers
│   │   ├── topicController.js      # Topic CRUD, bulk actions, weak-area toggle & SM-2 review
│   │   ├── tutorController.js      # Ollama status, lesson explain, doubt Q&A & quiz grading
│   │   ├── reminderController.js   # Resend API study reminder email controller
│   │   └── adminController.js      # Admin telemetry stats, user roster & role updates
│   ├── middleware/
│   │   ├── authMiddleware.js       # JWT protect & role-based authorize middlewares
│   │   └── uploadMiddleware.js     # Multer in-memory PDF upload configuration
│   ├── models/
│   │   ├── User.js                 # User schema with bcrypt password hashing & role
│   │   └── StudyTopic.js           # StudyTopic schema with SM-2 fields & priorityScore hook
│   ├── routes/
│   │   ├── authRoutes.js           # /api/auth routes
│   │   ├── syllabusRoutes.js       # /api/syllabus routes
│   │   ├── topicRoutes.js          # /api/topics routes
│   │   ├── tutorRoutes.js          # /api/tutor routes
│   │   ├── reminderRoutes.js       # /api/reminders routes
│   │   └── adminRoutes.js          # /api/admin routes
│   ├── scripts/
│   │   ├── ingestCHO.js            # CLI utility for parsing & importing PDF handouts
│   │   └── createAdmin.js          # CLI utility to create or promote an admin account
│   ├── services/
│   │   └── localTutorService.js    # Ollama client, JSON recovery, caches & GFG fallback
│   ├── utils/
│   │   ├── spacedRepetition.js     # SuperMemo SM-2 interval & ease factor algorithm
│   │   └── syllabusParser.js       # Heuristic PDF text cleaner & CHO parser
│   ├── .env.example                # Template for environment variables
│   ├── package.json                # Backend dependencies & scripts
│   └── server.js                   # Express application entry point
│
├── .gitignore
└── README.md
```

---

## 📡 API Endpoints

### 1. Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register user (`name`, `email`, `password`) & return JWT token + cookie |
| `POST` | `/api/auth/login` | Public | Authenticate user with credentials & return JWT token + cookie |
| `GET` | `/api/auth/me` | Private | Retrieve logged-in user profile (`Bearer <token>` or cookie) |
| `POST` | `/api/auth/logout` | Public | Clear `token` and `user` cookies |

### 2. Study Topics & Spaced Repetition (`/api/topics`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/topics` | Private | Get all topics for student sorted by `priorityScore` (supports `?course=`) |
| `GET` | `/api/topics/today` | Private | Get pending reviews due today (`nextReviewDate <= endOfDay`) |
| `POST` | `/api/topics` | Private | Create a single topic (`name`, `marks`, `difficulty`, `course`, `module`) |
| `POST` | `/api/topics/bulk` | Private | Bulk import syllabus topics from checklist |
| `PUT` | `/api/topics/:id/review` | Private | Process SM-2 review rating ($1 \to 5$), update interval & schedule |
| `PUT` | `/api/topics/:id/difficulty` | Private | Update topic difficulty and recalculate priority score |
| `PUT` | `/api/topics/:id/weak` | Private | Toggle `isWeakArea` flag and boost priority |
| `DELETE` | `/api/topics/:id` | Private | Remove a single topic |
| `DELETE` | `/api/topics/bulk` | Private | Bulk delete topics by `topicIds` array |
| `DELETE` | `/api/topics/course/:courseName` | Private | Delete all topics belonging to a course handout |

### 3. Local AI Tutor (`/api/tutor`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tutor/status` | Private | Check Ollama reachability, active model, and installed models |
| `POST` | `/api/tutor/explain` | Private | Generate structured lesson (concept, code blueprint, traps, quiz question) |
| `POST` | `/api/tutor/ask` | Private | Ask a follow-up question (alias: `POST /api/tutor/doubt`) |
| `POST` | `/api/tutor/quiz-question` | Private | Generate 4-question active-recall MCQ battery via Ollama (`503` if offline/missing model) |
| `POST` | `/api/tutor/grade-quiz` | Private | Grade written recall answer ($1 \to 5$) and update SM-2 schedule |

### 4. Syllabus PDF Ingestion (`/api/syllabus`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/syllabus/upload-pdf` | Private | Upload PDF handout (`handout` multipart field) & preview extracted checklist |
| `POST` | `/api/syllabus/upload-and-import` | Private | Upload PDF, parse topics & auto-insert directly into MongoDB |

### 5. Study Reminders (`/api/reminders`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/reminders/send` | Private | Send reminder email via Resend API strictly to the logged-in `req.user.email` |

### 6. Admin & RBAC Telemetry (`/api/admin`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/stats` | Restricted (`admin`) | System metrics, user counts, learning stats, and Ollama AI health |
| `GET` | `/api/admin/users` | Restricted (`admin`) | List all registered users with topic counts and review activity |
| `PATCH` | `/api/admin/users/:id/role` | Restricted (`admin`) | Promote or demote user role (`student` $\leftrightarrow$ `admin`) |

### 7. Health Check (`/api/health`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server uptime and health verification |

---

## 💻 Installation & Quick Start

### 1. Prerequisites
- **Node.js**: v18+ installed (uses native `fetch` in backend services)
- **MongoDB**: Running locally at `mongodb://127.0.0.1:27017` or a MongoDB Atlas URI
- **(Optional) Ollama**: Required for live AI lessons, doubt Q&A, grading, and the MCQ quiz battery (`ollama serve` + `ollama pull qwen2.5:3b`)
- **(Optional) Resend API Key**: Required for in-app reminder emails (`RESEND_API_KEY`)

---

### 2. Setup Backend Server

```bash
cd server
npm install

# Setup environment variables
cp .env.example .env

# Start Express server from inside server/ (runs on http://localhost:5000)
npm run dev
```

---

### 3. Setup React Frontend

In a new terminal window:

```bash
cd client
npm install

# Start Vite dev server (runs on http://localhost:3000)
npm run dev

# Optional: lint & production build checks
npm run lint
npm run build
```

Open **http://localhost:3000** in your browser.

---

## ⚡ CLI Tools

### Course Handout (CHO) Ingestion
Ingest university course handout PDFs directly from the terminal:

```bash
cd server

# Syntax:
npm run ingest-cho <path-to-pdf> [user-email]

# Example:
npm run ingest-cho "/home/anvi/uni_books/cho/CHO_System_Design.pdf" gogia.413ana@gmail.com
```

### Create or Promote Admin User
Create a new administrator account or promote an existing user to `admin`:

```bash
cd server

# Syntax:
npm run create-admin -- [email] [password] [name]

# Example:
npm run create-admin -- admin@studymatrix.com admin123456 "System Administrator"
```

---

## ⚙️ Environment Variables

Configure your `server/.env` file (see `server/.env.example`):

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `PORT` | Backend server port | `5000` |
| `NODE_ENV` | Application environment | `development` |
| `MONGO_URI` | MongoDB connection URI | `mongodb://127.0.0.1:27017/study_matrix` |
| `JWT_SECRET` | Secret key for signing JSON Web Tokens | `your_super_secret_jwt_key` |
| `JWT_EXPIRES_IN` | Token duration | `7d` |
| `OLLAMA_HOST` | Local Ollama host *(optional for AI)* | `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | Local LLM model identifier | `qwen2.5:3b` *(or `llama3.2`)* |
| `RESEND_API_KEY` | Resend API key for reminder emails *(optional)* | `re_your_resend_api_key` |
| `RESEND_FROM_EMAIL` | Sender address for Resend reminders | `Study Matrix <onboarding@resend.dev>` |

---

## 🛡️ License

Distributed under the **MIT License**. See `LICENSE` for more information.
