# 🎓 Study Matrix — Spaced Repetition & Exam Priority Planner

<div align="center">

[![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite_8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Ollama](https://img.shields.io/badge/Ollama-Local_AI-black?style=for-the-badge&logo=ollama&logoColor=white)](https://ollama.ai/)
[![JWT](https://img.shields.io/badge/JWT-black?style=for-the-badge&logo=jsonwebtokens)](https://jwt.io/)
[![Multer](https://img.shields.io/badge/Multer-Multipart_Uploads-FF6B6B?style=for-the-badge)](https://github.com/expressjs/multer)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)

<p align="center">
  <b>A full-stack spaced repetition revision engine combining the SuperMemo (SM-2) algorithm, automated PDF syllabus ingestion (Course Handouts), local AI tutoring (Ollama / Qwen3 / Gemma3), dynamic priority scoring, and a modern glassmorphic React frontend.</b>
</p>

</div>

---

## 🏛️ System Architecture

```mermaid
graph TD
    Client["React 19 Frontend (:3000 / :3001)<br/>(Vite, Tailwind v4, Lucide React, React Router)"]
    
    subgraph ExpressServer["Node.js Express Backend (:5000)"]
        Middleware["Middlewares (CORS, JSON Body Parser, Multer)"]
        AuthMiddleware["JWT Authentication Guard (protect)"]
        
        subgraph Controllers["API Controllers"]
            AuthController["Auth Controller (/api/auth)"]
            TopicController["Topic Controller (/api/topics)"]
            SyllabusController["Syllabus Controller (/api/syllabus)"]
            TutorController["AI Tutor Controller (/api/tutor)"]
        end
        
        subgraph Engines["Core Logic & Engines"]
            SM2Engine["SuperMemo SM-2 Engine<br/>(Ease Factor, Intervals, Streak Queue)"]
            PdfParser["PDF Parsing Engine (pdf-parse)<br/>(Course Handouts, Modules, Lec Plans)"]
            LocalTutor["Local AI Tutor Service<br/>(Ollama / Qwen3 / Gemma3 / GFG Fallback)"]
            BcryptEngine["Bcrypt Salt Hashing"]
        end
    end
    
    subgraph Database["MongoDB Database (:27017)"]
        UsersCollection[("users Collection")]
        TopicsCollection[("studytopics Collection")]
    end
    
    subgraph LocalAI["Local AI Inference (:11434)"]
        OllamaEngine["Ollama Service (qwen3:8b / gemma3:4b)"]
    end
    
    Client -->|"HTTP Proxy and Multipart Uploads"| Middleware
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
    UI->>API: Multipart POST /api/syllabus/upload-and-import
    API->>Parser: Parse Buffer & Extract Modules + Lecture Plan
    Parser-->>API: Array of Topics with Marks & Suggested Difficulty
    API->>DB: Batch Insert Topics with Priority Score (Marks / Difficulty)
    DB-->>UI: 201 Created (Topics populated into student queue)
    
    loop Daily Active-Recall Revision
        Student->>UI: View Due Today Topics (nextReviewDate <= Today)
        Student->>UI: Open Local AI Tutor Drawer
        UI->>API: Request Lesson (/api/tutor/explain)
        API->>Tutor: Generate Blueprint, Exam Traps & Active-Recall Quiz
        Tutor-->>UI: Structured Lesson + Follow-up Doubt Solving
        Student->>UI: Answer Quiz or Submit Rating (1-5)
        UI->>API: Process Review (/api/topics/:id/review or /api/tutor/grade-quiz)
        API->>SM2: Compute New Ease Factor (EF') & Next Interval (Days)
        SM2->>DB: Update repetition, interval, easeFactor, and nextReviewDate
        DB-->>UI: Live Dashboard Updated & Next Review Scheduled
    end
```

---

## ✨ Core Features

- **🌿 Botanical Glassmorphic Aesthetic**:
  - Calming, organic botanical theme inspired by eucalyptus greens (`#52b788`, `#74c69d`), deep forest obsidian (`#0c1410`), and warm terracotta accents (`#e07a5f`).
  - Fluid glassmorphic cards, smooth ambient lighting, and subtle micro-animations.

- **📚 Course Handout (CHO) Accountability Deck**:
  - Consolidated single-card view grouping all topics imported from a CHO handout.
  - **Sequential Study Player ("Study in Sequence")**:
    - Walks through topics in syllabus order with a progress stepper.
    - Displays concise, high-yield technical concept explanations with code blueprints and exam pitfalls.
    - Embedded interactive **Doubt Solver**: ask doubts about the current topic and get instant, direct answers.
    - Direct **Active-Recall MCQ Test** launch button.
    - Seamless navigation: `◀ Previous Topic` and `Next Topic in Sequence ▶`.
  - **View All Together**:
    - Complete matrix grid of all handout topics with SM-2 retention levels, weightage, and weak area badges.

- **☑️ Interactive Ingestion Checklist & Weak Area Prioritization**:
  - Upload CHO PDFs to instantly generate a full syllabus checklist.
  - Choose exactly which topics to include in your plan.
  - Tag individual **Weak Areas** with one click, boosting their SM-2 scheduling priority by **1.5x**.

- **🎯 Automated Active-Recall MCQ & 3D Flip Cards**:
  - Generates 4-option multiple choice questions with distractors, traps, and hints.
  - Automated SuperMemo SM-2 grading:
    - **Score 5**: Flawless recall on first attempt.
    - **Score 3**: Correct with hint assistance.
    - **Score 1**: Incorrect (resets retention streak to 1 day).
  - Mode toggle between **MCQ Quiz** and **Interactive 3D Flip Card**.

- **⚡ Ultra-Fast Generation Engine**:
  - In-memory response caching for lessons, MCQs, and doubts (delivering instant 0ms responses on repeated views).
  - Optimized LLM token predictions with resilient fallbacks to GeeksforGeeks and MDN.

- **⏱️ SuperMemo (SM-2) Spaced Repetition**:
  - Dynamic Ease Factor formula:
    $$EF' = EF + (0.1 - (5 - q) \times (0.08 + (5 - q) \times 0.02))$$
    *(with hard floor at $1.3$)*
  - Exponential interval scaling for successful reviews; resets streaks for low confidence ($q < 3$).
  - Tracks review history with timestamps, ratings, and interval days for memory analytics.

- **📊 Intelligent Priority Score Engine**:
  - Automatically ranks topics based on study ROI:
    $$\text{Priority Score} = \frac{\text{Marks (Weightage)}}{\text{Difficulty}} \times (\text{1.5 if Weak Area})$$
  - Real-time recalculation upon weightage, difficulty, or weak area toggles.

- **📅 Exam Countdown & FA Study Email Generator**:
  - Configurable countdown timer with interactive date picker.
  - Built-in Formative Assessment (FA) study reminder generator with one-click **"Open Mail App"** integration.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, Lucide React, React Router v7, Axios |
| **Backend** | Node.js (v18+), Express.js |
| **Local AI Inference** | Ollama (`qwen3:8b`, `gemma3:4b`) with curated GeeksforGeeks & MDN fallback library |
| **Database & ODM** | MongoDB (Local or Atlas Cluster), Mongoose 8+ |
| **File Uploads & Parsing**| `multer` (Memory storage), `pdf-parse` |
| **Security & Utilities** | `bcryptjs`, `jsonwebtoken` (JWT), `dotenv`, `cors` |
| **Development** | `nodemon` (Backend hot-reload), Vite HMR (Frontend hot-reload) |

---

## 📂 Project Structure

```text
├── client/                     # Modern React + Vite Frontend
│   ├── public/                 # Static assets
│   ├── src/
│   │   ├── api/
│   │   │   └── client.js       # Axios instance with JWT interceptors
│   │   ├── context/
│   │   │   └── AuthContext.jsx # Global auth provider (user, login, register, logout)
│   │   ├── components/
│   │   │   ├── Navbar.jsx      # Top navigation with user badge & modal triggers
│   │   │   ├── TopicCard.jsx   # Priority card with difficulty selector & SM-2 level
│   │   │   ├── ReviewModal.jsx # SuperMemo SM-2 active recall evaluation dialog
│   │   │   ├── HandoutUploader.jsx # PDF dropzone & checklist importer
│   │   │   ├── LocalTutorDrawer.jsx # Ollama lesson generator, chat & auto-grader
│   │   │   └── AddTopicModal.jsx # Single topic creation dialog
│   │   ├── pages/
│   │   │   ├── Login.jsx       # Student authentication page
│   │   │   ├── Signup.jsx      # Student registration page
│   │   │   └── Dashboard.jsx   # Main study planner, stats & priority matrix
│   │   ├── App.jsx             # React Router v7 & route protection guards
│   │   ├── index.css           # Tailwind v4 glassmorphic theme & typography
│   │   └── main.jsx            # React root entry point
│   ├── vite.config.js          # Vite config with @tailwindcss/vite & /api proxy to :5000
│   └── package.json            # Frontend dependencies
│
├── server/                     # Node.js + Express Backend
│   ├── config/
│   │   └── db.js               # Mongoose MongoDB connection handler
│   ├── controllers/
│   │   ├── authController.js   # Auth handlers (register, login, getMe)
│   │   ├── syllabusController.js # PDF handout upload & auto-import handlers
│   │   ├── topicController.js  # Topic CRUD & SM-2 review processing
│   │   └── tutorController.js  # AI tutor explanation, Q&A & quiz grading
│   ├── middleware/
│   │   ├── authMiddleware.js   # JWT protection & verification middleware
│   │   └── uploadMiddleware.js # Multer configuration for PDF file uploads
│   ├── models/
│   │   ├── User.js             # User model with bcrypt password hashing
│   │   └── StudyTopic.js       # StudyTopic model with SM-2 parameters & priority hook
│   ├── routes/
│   │   ├── authRoutes.js       # Authentication routes (/api/auth)
│   │   ├── syllabusRoutes.js   # PDF upload & parsing routes (/api/syllabus)
│   │   ├── topicRoutes.js      # Topic & spaced repetition routes (/api/topics)
│   │   └── tutorRoutes.js      # Local AI tutor endpoints (/api/tutor)
│   ├── scripts/
│   │   └── ingestCHO.js        # CLI utility for parsing and ingesting PDF handouts
│   ├── services/
│   │   └── localTutorService.js# Ollama integration, prompt engineering & GFG fallback
│   ├── utils/
│   │   ├── spacedRepetition.js # SuperMemo SM-2 interval & ease factor algorithm
│   │   └── syllabusParser.js   # Heuristic PDF text cleaner & CHO parser
│   ├── .env.example            # Template for environment variables
│   ├── package.json            # Backend dependencies and scripts
│   └── server.js               # Express application entry point
│
├── .gitignore                  # Excludes node_modules, .env, and build artifacts
└── README.md                   # Project documentation
```

---

## 📡 API Endpoints

### 1. Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register user (`name`, `email`, `password`) & return JWT token |
| `POST` | `/api/auth/login` | Public | Authenticate user with credentials & return JWT token |
| `GET` | `/api/auth/me` | Private | Retrieve logged-in user profile (`Bearer <token>`) |

### 2. Study Topics & Spaced Repetition (`/api/topics`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/topics` | Private | Get all topics for student sorted by Priority Score |
| `GET` | `/api/topics/today` | Private | Get pending reviews due today (`nextReviewDate <= endOfToday`) |
| `POST` | `/api/topics` | Private | Create a single topic (`name`, `marks`, `difficulty`) |
| `POST` | `/api/topics/bulk` | Private | Bulk import syllabus topics from curriculum checklist |
| `PUT` | `/api/topics/:id/review` | Private | Process SM-2 review rating ($1 \to 5$), update interval & schedule |
| `PUT` | `/api/topics/:id/difficulty` | Private | Update topic difficulty and recalculate priority score |
| `DELETE` | `/api/topics/:id` | Private | Remove a topic from student's queue |

### 3. Local AI Tutor (`/api/tutor`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/tutor/explain` | Private | Generate structured lesson (Core Concept, Blueprint, Exam Traps, Quiz) |
| `POST` | `/api/tutor/ask` | Private | Ask follow-up question to the tutor |
| `POST` | `/api/tutor/grade-quiz` | Private | Grade student quiz response ($1 \to 5$) and automatically update SM-2 schedule |

### 4. Syllabus PDF Ingestion (`/api/syllabus`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/syllabus/upload-pdf` | Private | Upload PDF handout (`multipart/form-data`) & preview extracted checklist |
| `POST` | `/api/syllabus/upload-and-import` | Private | Upload PDF, parse topics & auto-insert directly into MongoDB |

### 5. Admin & RBAC Telemetry (`/api/admin`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/stats` | Restricted (`admin`) | Real-time system metrics, registered student counts, and Ollama AI health |
| `GET` | `/api/admin/users` | Restricted (`admin`) | Directory of all registered users with topic counts and review activity |
| `PATCH` | `/api/admin/users/:id/role` | Restricted (`admin`) | Promote or demote user role (`student` $\leftrightarrow$ `admin`) |

### 6. Health Check (`/api/health`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server uptime and health verification |

---

## 💻 Installation & Quick Start

### 1. Prerequisites
- **Node.js**: v18+ installed
- **MongoDB**: Running locally at `mongodb://127.0.0.1:27017` or a MongoDB Atlas URI
- **(Optional) Ollama**: For local AI tutoring (`ollama run qwen3:8b` or `gemma3:4b`)

---

### 2. Setup Backend Server

```bash
cd server
npm install

# Setup environment variables
cp .env.example .env

# Start Express server (runs on http://localhost:5000)
npm run dev
```

---

### 3. Setup React Frontend

In a new terminal window:

```bash
cd client
npm install

# Start Vite dev server (runs on http://localhost:3000 or http://localhost:3001)
npm run dev
```

Open your browser to the URL displayed in the terminal (e.g. **http://localhost:3000** or **http://localhost:3001**).

---

## ⚡ CLI Tool: Course Handout (CHO) Ingestion

You can ingest university course handout PDFs directly from the terminal without opening the browser:

```bash
cd server

# Syntax:
npm run ingest-cho <path-to-pdf> [user-email]

# Example:
npm run ingest-cho "/home/anvi/uni_books/cho/CHO_System_Design.pdf" gogia.413ana@gmail.com
```

**Output:**
```text
🔌 Connecting to MongoDB at mongodb://127.0.0.1:27017/study_matrix...
📄 Reading and Parsing PDF: "CHO_System_Design.pdf"...
✅ Parsed 8 pages. Found 55 topics.
🎉 Successfully imported 55 new topics into Anvi's study matrix!
🏁 Done.
```

---

## ⚙️ Environment Variables

Configure your `server/.env` file:

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `PORT` | Backend server port | `5000` |
| `NODE_ENV` | Application environment | `development` |
| `MONGO_URI` | MongoDB connection URI | `mongodb://127.0.0.1:27017/study_matrix` |
| `JWT_SECRET` | Secret key for signing JSON Web Tokens | `your_super_secret_jwt_key` |
| `JWT_EXPIRES_IN` | Token duration | `7d` |
| `OLLAMA_HOST` | Local Ollama host *(optional for AI)* | `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | Local LLM model identifier | `qwen3:8b` *(or `gemma3:4b` for faster inference)* |

---

## 🛡️ License

Distributed under the **MIT License**. See `LICENSE` for more information.