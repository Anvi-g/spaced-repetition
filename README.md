# 🎓 Study Matrix — Spaced Repetition Priority Planner

Study Matrix is a modern, responsive, and feature-rich study planner designed to help students optimize their exam preparation. By combining **Spaced Repetition scheduling**, **topic weightage tracking (marks)**, and **direct integration with GeeksforGeeks computer science tutorials**, it ensures you focus on high-yield topics when they are most critical.

---

## ✨ Features

- **🔐 User Authentication**: 
  - Complete Login & Sign Up system with client-side verification and route guards.
  - Persistent user sessions using browser `LocalStorage`.

- **📅 Syllabus & Weightage Management**:
  - Preloaded syllabus templates for standard curriculum exams (`ST1`, `ST2`, `FA`, `ETE`).
  - Supports adding custom study topics with custom marks/weightage.

- **⏱️ Spaced Repetition Scheduling**:
  - Interactive queues to track topics from initial review to level 6 (Fully Mastered).
  - Automated next-review reminders with responsive countdown timers.

- **📚 GeeksforGeeks Slide-out Integration**:
  - Get instant concept extracts and links to full articles on GeeksforGeeks for key DBMS and computer science topics directly inside the app.

- **✉️ Shareable Study Plans**:
  - Simulated email templates to generate summary emails of priority topics.
  - Native `mailto:` integration to open desktop or mobile email apps with preformatted text.

- **🎨 Modern Glassmorphic UI**:
  - Dark mode aesthetic utilizing Tailwind CSS, sleek backdrop blurs, animated ambient lights, and micro-interactions.

---

## 🛠️ Technology Stack

- **Core**: HTML5, Vanilla JavaScript (ES6)
- **Styling**: Tailwind CSS (loaded via Play CDN)
- **State & Storage**: Browser `LocalStorage` (Zero external database dependencies, completely serverless)

---

## 📂 Project Structure

```text
├── index.html        # Main dashboard showing the study matrix planner & stats
├── login.html        # User login portal with validation
├── signup.html       # User account creation portal
├── js/
│   ├── app.js        # Core dashboard logic, spaced repetition timers & GeeksforGeeks API
│   └── auth.js       # LocalStorage authentication flow & client-side route guards
├── .gitignore        # Version control exclude patterns
└── README.md         # Project documentation (this file)
```

---

## 🚀 Getting Started

Since the application is purely serverless, you do not need to install any heavy backends.

1. **Clone the Repository**:
   ```bash
   git clone https://github.com/Anvi-g/spaced-repetition.git
   cd spaced-repetition
   ```

2. **Run Locally**:
   - Double-click `login.html` to open it directly in your browser.
   - Alternatively, serve it locally using any static server:
     ```bash
     # Using Python
     python3 -m http.server 8000
     
     # Using Node.js (npx)
     npx serve .
     ```
   - Open `http://localhost:8000` (or the respective port) in your web browser.

3. **Usage**:
   - Register a new account on the **Sign Up** page.
   - Log in using your credentials.
   - Select an exam type (e.g. `FA` or `ETE`), check the topics you want to prioritize, and import them.
   - Click on topics to view tutorial details, update review status, or email a summary of your priority topics to yourself.