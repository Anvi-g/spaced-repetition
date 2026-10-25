# 🎓 Study Matrix — Spaced Repetition & Exam Priority Planner

Study Matrix is a modern full-stack study management platform engineered to maximize student exam performance. By combining **SuperMemo (SM-2) Spaced Repetition scheduling**, **dynamic priority scoring (weightage / difficulty)**, and **in-app GeeksforGeeks computer science resources**, it ensures students focus their time and cognitive energy on the highest-yield topics when memory retention needs it most.

---

## ✨ Features

- **🔐 Robust User Authentication**:
  - Secure user registration and login backed by MongoDB and Mongoose.
  - Passwords salted and hashed with **bcryptjs** via Mongoose pre-save middleware.
  - Client-side route guards and persistent sessions.

- **📊 Intelligent Priority Score Engine**:
  - Computes a dynamic Priority Score ($\text{Priority} = \frac{\text{Marks}}{\text{Difficulty}}$) to automatically rank topics by study return-on-investment.
  - Automatically recalculates priority when marks or difficulty are updated.

- **⏱️ SuperMemo (SM-2) Spaced Repetition**:
  - Full schema support for spaced repetition intervals, repetitions, review levels ($0 \to 6$), and dynamic ease factor calculation ($EF \ge 1.3$).
  - Tracks review history with timestamps, user confidence ratings ($1 \to 5$), and calculated review intervals.
  - Indexed `nextReviewDate` for fast querying of pending daily revision queues.

- **📅 Exam Syllabus & Weightage Management**:
  - Preloaded syllabus templates for standard university exam formats (`ST1`, `ST2`, `FA`, `ETE`).
  - Supports adding custom study topics with customizable marks and difficulty ratings.

- **📚 GeeksforGeeks Direct Integration**:
  - Slide-out drawer with concept extracts and direct reference links to GeeksforGeeks computer science articles (DBMS, Operating Systems, Data Structures, etc.).

- **✉️ Shareable Study Summaries**:
  - Generates email summaries of prioritized topics with one-click native `mailto:` client export.

- **🎨 Modern Glassmorphic Dark UI**:
  - Sleek dark aesthetic utilizing Tailwind CSS, backdrop blurs, glow effects, and interactive animations.

---

## 🛠️ Technology Stack

### **Frontend**
- **Core**: HTML5, Vanilla JavaScript (ES6+ modular architecture)
- **Styling**: Tailwind CSS (via CDN)
- **Icons & Components**: Phosphor/Lucide styling & custom SVG assets

### **Backend**
- **Runtime**: Node.js (v18+)
- **Framework**: Express.js
- **Database & ODM**: MongoDB Atlas / local MongoDB with Mongoose
- **Security & Utilities**: `bcryptjs`, `dotenv`, `cors`, `jsonwebtoken`
- **Development**: `nodemon`

---

## 📂 Project Structure

```text
├── index.html              # Main dashboard: Study matrix planner, queues & stats
├── login.html              # User login interface
├── signup.html             # User registration interface
├── js/
│   ├── app.js              # Client dashboard logic, countdowns & GfG integration
│   └── auth.js             # Client session management & route guards
├── server/
│   ├── config/
│   │   └── db.js           # Mongoose MongoDB connection handler
│   ├── controllers/
│   │   ├── authController.js   # Auth handlers (register, login, getMe)
│   │   └── topicController.js  # Topic CRUD & SM-2 review processing
│   ├── middleware/
│   │   └── authMiddleware.js   # JWT protection & verification middleware
│   ├── models/
│   │   ├── User.js         # User model with bcrypt password hashing
│   │   └── StudyTopic.js   # StudyTopic model with SM-2 parameters & priority hook
│   ├── routes/
│   │   ├── authRoutes.js   # Authentication route definitions
│   │   └── topicRoutes.js  # Study topic & spaced repetition routes
│   ├── utils/
│   │   └── spacedRepetition.js # SuperMemo SM-2 interval & ease factor algorithm
│   ├── .env.example        # Template for required environment variables
│   ├── package.json        # Backend dependencies and scripts
│   └── server.js           # Express application entry point & health check route
├── .gitignore              # Excludes node_modules, .env, and sensitive files
└── README.md               # Project documentation
```

---

## 📡 API Endpoints

### Authentication (`/api/auth`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register user (`name`, `email`, `password`) & returns JWT token |
| `POST` | `/api/auth/login` | Public | Authenticate user with credentials & returns JWT token |
| `GET` | `/api/auth/me` | Private | Retrieve logged-in user profile (`Bearer <token>`) |

### Study Topics & Spaced Repetition (`/api/topics`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/topics` | Private | Get all topics for student sorted by Priority Score |
| `GET` | `/api/topics/today` | Private | Get pending reviews due today (`nextReviewDate <= endOfToday`) |
| `POST` | `/api/topics` | Private | Create a single topic (`name`, `marks`, `difficulty`) |
| `POST` | `/api/topics/bulk` | Private | Bulk import syllabus topics from curriculum template |
| `PUT` | `/api/topics/:id/review` | Private | Process SM-2 review rating ($1 \to 5$), update interval & schedule |
| `PUT` | `/api/topics/:id/difficulty` | Private | Update topic difficulty and recalculate priority score |
| `DELETE` | `/api/topics/:id` | Private | Remove a topic from student's matrix |

### System (`/api`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server uptime and health verification |


---

## ⚙️ Environment Variables

Create a `server/.env` file based on `server/.env.example`:

| Variable | Description | Example |
| :--- | :--- | :--- |
| `PORT` | Backend server port | `5000` |
| `NODE_ENV` | Runtime environment (`development` / `production`) | `development` |
| `MONGO_URI` | MongoDB Atlas or local connection string | `mongodb+srv://<user>:<password>@cluster0.xxx.mongodb.net/study_matrix` |
| `JWT_SECRET` | Secret key used for signing authentication tokens | `your_super_secret_jwt_key` |
| `JWT_EXPIRES_IN` | Token expiration duration | `7d` |
| `OLLAMA_HOST` | Ollama service endpoint for AI integration *(optional)* | `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | Local LLM model identifier | `llama3.2` |

---

## 🚀 Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- [MongoDB](https://www.mongodb.com/) (Local instance or MongoDB Atlas cluster)

### 2. Clone the Repository
```bash
git clone https://github.com/Anvi-g/spaced-repetition.git
cd spaced-repetition
```

### 3. Backend Setup
```bash
# Navigate to the server folder
cd server

# Install dependencies
npm install

# Configure your environment variables
cp .env.example .env
# Edit .env with your MongoDB connection string

# Start development server with hot-reload
npm run dev
```
The server will start at `http://localhost:5000`. You can verify health via:
```bash
curl http://localhost:5000/api/health
```

### 4. Frontend Launch
- Open `login.html` directly in your browser, or serve using any static web server (such as VS Code Live Server or `npx serve .`).
- Register a user and begin scheduling your high-priority study topics!

---

## 🗄️ Database Schemas

### `User`
- **Fields**: `name`, `email` (unique), `password` (hashed with salt via bcrypt pre-save hook), `timestamps`.
- **Methods**: `matchPassword(enteredPassword)` for secure authentication verification.

### `StudyTopic`
- **Fields**:
  - `user`: Reference (`ObjectId`) to `User`.
  - `name`: Name of topic.
  - `marks` & `difficulty`: Weightage and perceived difficulty ($1 \to 5$).
  - `priorityScore`: Auto-computed as $\text{marks} / \text{difficulty}$.
  - **SM-2 Fields**: `reviewLevel`, `repetition`, `interval`, `easeFactor` (min 1.3), `nextReviewDate`, `lastReviewedAt`, `lastConfidenceScore`.
  - `reviewHistory`: Array recording historical reviews (`reviewedAt`, `rating`, `intervalDays`).

---

## 🛡️ License

This project is licensed under the MIT License.