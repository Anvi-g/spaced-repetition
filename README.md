# 🎓 Study Matrix — Spaced Repetition & Exam Priority Planner

<div align="center">

[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![JWT](https://img.shields.io/badge/JWT-black?style=for-the-badge&logo=jsonwebtokens)](https://jwt.io/)
[![Multer](https://img.shields.io/badge/Multer-Multipart_Uploads-FF6B6B?style=for-the-badge)](https://github.com/expressjs/multer)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)

<p align="center">
  <b>A smart, full-stack study management platform combining the SuperMemo (SM-2) Spaced Repetition algorithm, automated PDF syllabus extraction, dynamic priority scoring, and computer science tutorial integration.</b>
</p>

</div>

---

## 🏛️ System Architecture

```mermaid
graph TD
    Client["Client (Browser / Dashboard / Live Server)"]
    
    subgraph ExpressServer["Node.js Express Backend (:5000)"]
        Middleware["Middlewares (CORS, JSON Body Parser, Multer)"]
        AuthMiddleware["JWT Authentication Guard (protect)"]
        
        subgraph Controllers["API Controllers"]
            AuthController["Auth Controller (/api/auth)"]
            TopicController["Topic Controller (/api/topics)"]
            SyllabusController["Syllabus Controller (/api/syllabus)"]
        end
        
        subgraph Engines["Core Logic & Engines"]
            SM2Engine["SuperMemo SM-2 Engine<br/>(Ease Factor, Intervals, Queue)"]
            PdfParser["PDF Parsing Engine (pdf-parse)<br/>(Course Handouts, Modules, Lec Plans)"]
            BcryptEngine["Bcrypt Salt Hashing"]
        end
    end
    
    subgraph Database["MongoDB Atlas / Local DB"]
        UsersCollection[("users Collection")]
        TopicsCollection[("studytopics Collection")]
    end
    
    Client -->|HTTP Requests / Multipart Uploads| Middleware
    Middleware --> AuthMiddleware
    AuthMiddleware --> Controllers
    
    AuthController --> BcryptEngine
    AuthController --> UsersCollection
    
    TopicController --> SM2Engine
    TopicController --> TopicsCollection
    
    SyllabusController --> PdfParser
    SyllabusController --> TopicsCollection
    
    PdfParser -->|Extracted Topics & Weightage| TopicsCollection
```

---

## 🔄 Syllabus Ingestion & Spaced Repetition Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Student
    participant API as Express API (/api/syllabus)
    participant Parser as PDF Ingestion Engine
    participant DB as MongoDB (StudyTopic)
    participant SM2 as SM-2 Repetition Engine

    Student->>API: Upload Course Handout PDF (CHO)
    API->>Parser: Parse Buffer & Extract Modules + Lecture Plan
    Parser-->>API: Array of Topics with Marks & Suggested Difficulty
    API->>DB: Batch Insert Topics with Computed Priority Score (Marks / Difficulty)
    DB-->>Student: 201 Created (Topics populated into student dashboard)
    
    loop Daily Study & Revision Cycle
        Student->>DB: Fetch Today's Due Topics (nextReviewDate <= Today)
        Student->>API: Submit Confidence Rating (1 = Hard/Fail, 5 = Perfect)
        API->>SM2: Compute New Ease Factor (EF') & Next Interval (Days)
        SM2->>DB: Update repetition, interval, easeFactor, and nextReviewDate
        DB-->>Student: Updated Next Review Countdown
    end
```

---

## ✨ Core Features

- **🔐 Robust User Authentication**:
  - Secure registration, login, and profile fetching backed by MongoDB and Mongoose.
  - Passwords salted and hashed with **bcryptjs** via Mongoose pre-save hooks.
  - Stateless JWT token authorization (`Bearer <token>`).

- **📄 Automated PDF Course Handout Ingestion (Multer + PDF-Parse)**:
  - Upload university Course Handout (CHO) PDFs or generic technology roadmaps.
  - Automatically identifies course modules, official percentage weightages, and lecture plans.
  - Dual modes: **Preview Checklist** (`/api/syllabus/upload-pdf`) and **One-Step Auto-Import** (`/api/syllabus/upload-and-import`).
  - Includes a CLI bulk ingestion tool (`npm run ingest-cho <path-to-pdf>`).

- **⏱️ SuperMemo (SM-2) Spaced Repetition**:
  - Dynamic Ease Factor formula ($EF' = EF + (0.1 - (5 - q) \cdot (0.08 + (5 - q) \cdot 0.02))$ with hard floor at $1.3$).
  - Exponential interval scaling for successful reviews; resets streaks for low confidence ($q < 3$).
  - Tracks review history with timestamps, ratings, and interval days for memory analytics.
  - Indexed `nextReviewDate` for instant querying of daily review queues.

- **📊 Intelligent Priority Score Engine**:
  - Automatically ranks topics based on study ROI:
    $$\text{Priority Score} = \frac{\text{Marks (Weightage)}}{\text{Difficulty}}$$
  - Automatically recalculates priority whenever weightage or difficulty is updated.

- **📚 GeeksforGeeks Direct Integration**:
  - In-app slide-out drawer providing concept summaries and direct reference links for computer science topics.

- **🎨 Modern Glassmorphic Dark UI**:
  - Tailwind CSS dark aesthetic with backdrop blurs, glowing ambient lighting, and interactive widgets.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | HTML5, Vanilla JavaScript (ES6+), Tailwind CSS (Play CDN), Phosphor / SVG Icons |
| **Backend** | Node.js (v18+), Express.js |
| **Database & ODM** | MongoDB (Local or Atlas Cluster), Mongoose 8+ |
| **File Uploads & Parsing**| `multer` (Memory storage), `pdf-parse` |
| **Security & Utilities** | `bcryptjs`, `jsonwebtoken` (JWT), `dotenv`, `cors` |
| **Development** | `nodemon` (Hot reload) |

---

## 📂 Project Structure

```text
├── index.html                  # Main dashboard: Study matrix planner, queues & stats
├── login.html                  # User login interface
├── signup.html                 # User registration interface
├── js/
│   ├── app.js                  # Client dashboard logic, countdowns & GfG integration
│   └── auth.js                 # Client session management & route guards
├── server/
│   ├── config/
│   │   └── db.js               # Mongoose MongoDB connection handler
│   ├── controllers/
│   │   ├── authController.js   # Auth handlers (register, login, getMe)
│   │   ├── syllabusController.js # PDF handout upload & auto-import handlers
│   │   └── topicController.js  # Topic CRUD & SM-2 review processing
│   ├── middleware/
│   │   ├── authMiddleware.js   # JWT protection & verification middleware
│   │   └── uploadMiddleware.js # Multer configuration for PDF file uploads
│   ├── models/
│   │   ├── User.js             # User model with bcrypt password hashing
│   │   └── StudyTopic.js       # StudyTopic model with SM-2 parameters & priority hook
│   ├── routes/
│   │   ├── authRoutes.js       # Authentication routes (/api/auth)
│   │   ├── syllabusRoutes.js   # PDF upload & parsing routes (/api/syllabus)
│   │   └── topicRoutes.js      # Topic & spaced repetition routes (/api/topics)
│   ├── scripts/
│   │   └── ingestCHO.js        # CLI utility for parsing and ingesting PDF handouts
│   ├── utils/
│   │   ├── spacedRepetition.js # SuperMemo SM-2 interval & ease factor algorithm
│   │   └── syllabusParser.js   # Heuristic PDF text cleaner & CHO parser
│   ├── .env.example            # Template for environment variables
│   ├── package.json            # Backend dependencies and scripts
│   └── server.js               # Express application entry point
├── .gitignore                  # Excludes node_modules, .env, and sensitive files
└── README.md                   # Project documentation
```

---

## 📡 API Endpoints

### 1. Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register user (`name`, `email`, `password`) & returns JWT token |
| `POST` | `/api/auth/login` | Public | Authenticate user with credentials & returns JWT token |
| `GET` | `/api/auth/me` | Private | Retrieve logged-in user profile (`Bearer <token>`) |

### 2. Study Topics & Spaced Repetition (`/api/topics`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/topics` | Private | Get all topics for student sorted by Priority Score |
| `GET` | `/api/topics/today` | Private | Get pending reviews due today (`nextReviewDate <= endOfToday`) |
| `POST` | `/api/topics` | Private | Create a single topic (`name`, `marks`, `difficulty`) |
| `POST` | `/api/topics/bulk` | Private | Bulk import syllabus topics from curriculum template |
| `PUT` | `/api/topics/:id/review` | Private | Process SM-2 review rating ($1 \to 5$), update interval & schedule |
| `PUT` | `/api/topics/:id/difficulty` | Private | Update topic difficulty and recalculate priority score |
| `DELETE` | `/api/topics/:id` | Private | Remove a topic from student's matrix |

### 3. Syllabus PDF Ingestion (`/api/syllabus`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/syllabus/upload-pdf` | Private | Upload PDF handout (`multipart/form-data`) & preview extracted checklist |
| `POST` | `/api/syllabus/upload-and-import` | Private | Upload PDF, parse topics & auto-insert directly into MongoDB |

### 4. Health Check (`/api/health`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server uptime and health verification |

---

## 💻 Multi-Platform Installation & Setup

Choose your operating system below to set up and run Study Matrix:

### 🐧 Linux (Ubuntu / Debian / Fedora / Arch)

1. **Install Node.js & MongoDB**:
   ```bash
   # Ubuntu / Debian
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt-get install -y nodejs mongodb

   # Start MongoDB daemon
   sudo systemctl start mongodb
   sudo systemctl enable mongodb
   ```

2. **Clone the Project**:
   ```bash
   git clone https://github.com/Anvi-g/spaced-repetition.git
   cd spaced-repetition
   ```

3. **Configure & Start Backend**:
   ```bash
   cd server
   npm install
   cp .env.example .env
   # Ensure MONGO_URI in .env is set to mongodb://127.0.0.1:27017/study_matrix
   npm run dev
   ```

4. **Launch Frontend**:
   - Open `login.html` directly in your browser, or run `npx serve ..` from the project root.

---

### 🍎 macOS

1. **Install Node.js & MongoDB via Homebrew**:
   ```bash
   # Install Homebrew if not already installed (https://brew.sh)
   brew install node

   # Tap and install MongoDB Community
   brew tap mongodb/brew
   brew install mongodb-community@7.0

   # Start MongoDB service
   brew services start mongodb-community@7.0
   ```

2. **Clone the Project**:
   ```bash
   git clone https://github.com/Anvi-g/spaced-repetition.git
   cd spaced-repetition
   ```

3. **Configure & Start Backend**:
   ```bash
   cd server
   npm install
   cp .env.example .env
   npm run dev
   ```

4. **Launch Frontend**:
   - Open `login.html` directly in Safari, Chrome, or Firefox.

---

### 🪟 Windows (PowerShell / Command Prompt)

1. **Install Node.js & MongoDB**:
   - Using **winget** in Windows Terminal / PowerShell:
     ```powershell
     winget install OpenJS.NodeJS.LTS
     winget install MongoDB.Server
     ```
   - *Or download official installers:*
     - [Node.js Official Installer](https://nodejs.org/)
     - [MongoDB Community Server MSI](https://www.mongodb.com/try/download/community)

2. **Start MongoDB Service**:
   ```powershell
   # In Administrator PowerShell:
   net start MongoDB
   ```

3. **Clone the Project**:
   ```powershell
   git clone https://github.com/Anvi-g/spaced-repetition.git
   cd spaced-repetition
   ```

4. **Configure & Start Backend**:
   ```powershell
   cd server
   npm install
   copy .env.example .env
   # Edit .env with your favorite editor (Notepad, VS Code)
   npm run dev
   ```

5. **Launch Frontend**:
   - Double click `login.html` to open in your browser, or open in VS Code with the Live Server extension.

---

## ⚡ CLI Tool: Course Handout (CHO) Ingestion

You can ingest university course handout PDFs directly from the terminal without going through the web UI:

```bash
# Syntax:
npm run ingest-cho <path-to-pdf> [user-email]

# Example:
npm run ingest-cho "/path/to/CHO_System_Design.pdf" anvi@study.dev
```

**Output:**
```text
🔌 Connecting to MongoDB at mongodb://127.0.0.1:27017/study_matrix...
📄 Reading and Parsing PDF: "/path/to/CHO_System_Design.pdf"...
✅ Parsed 8 pages. Found 55 topics.
🎉 Successfully imported 55 new topics into Anvi's study matrix!
🏁 Done.
```

---

## ⚙️ Environment Variables

Configure your `server/.env` based on `server/.env.example`:

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `PORT` | Backend server port | `5000` |
| `NODE_ENV` | Application environment | `development` |
| `MONGO_URI` | MongoDB connection URI (local or Atlas) | `mongodb://127.0.0.1:27017/study_matrix` |
| `JWT_SECRET` | Secret key for signing JSON Web Tokens | `your_super_secret_jwt_key` |
| `JWT_EXPIRES_IN` | Token duration | `7d` |
| `OLLAMA_HOST` | Local Ollama host *(optional for local AI)* | `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | Local LLM model identifier | `llama3.2` |

---

## 🛡️ License

Distributed under the **MIT License**. See `LICENSE` for more information.