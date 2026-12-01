# AI Interview Platform

> **Tagline**: *"AI-powered interviews. Smarter hiring. Better candidates."*

An end-to-end, production-grade recruitment and interview platform built for **Administrators**, **Recruiters**, and **Candidates**. Developed as an MCA 4th Semester Major Project.

---

## 🌟 Key Features

1. **Role-Based Access Control**:
   - **ADMIN**: Manage organizations, recruiters, candidate account status, AI setup guidance, and system-wide analytics.
   - **RECRUITER**: Job requisition creation, AI resume matching, candidate scorecards, side-by-side candidate comparison, AI Recruiter Bot assistant.
   - **CANDIDATE**: Profile management, PDF/DOCX resume skill parser, job application, self-service practice mode, live proctored AI interview terminal, performance analytics.
2. **AI Question Generation & Evaluation**:
   - Generates interview questions using the candidate resume and job description where available.
   - Evaluates recorded answer transcripts using a defined rubric. A numeric score is withheld when a valid evaluation is unavailable.
3. **Adaptive Difficulty Engine**:
   - Dynamically shifts question difficulty between `EASY`, `MEDIUM`, `HARD`, and `EXPERT` based on answer evaluation scores.
4. **Camera Proctoring**:
   - Webcam face-presence monitoring and browser tab-switch alerts during interviews. Proctoring alerts are available for review and are not added to the candidate's performance score.
5. **Interactive AI Recruiter Bot**:
   - Context-aware recruiter chat assistant (`/recruiter/recruiter-bot`) offering candidate scorecards, skill gap analysis, and screening question recommendations.

---

## 🛠️ Technology Stack

- **Frontend**: Next.js 15 (App Router), React 18, TypeScript, Tailwind CSS, Lucide React, Recharts
- **Backend & REST API**: Next.js API Routes, Next.js Middleware
- **Database & ORM**: SQLite, Prisma ORM with relational data models
- **Authentication**: JWT session tokens with HTTP-only cookies, `bcryptjs` password hashing
- **AI Integration**: OpenAI-compatible chat-completions endpoint, configurable for providers such as OpenAI or Groq

---

## 🔐 Pre-Configured Demo Credentials

| Role | Email | Password | Dashboard Route |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin@interviewai.local` | `Admin@123456` | `/admin/dashboard` |
| **RECRUITER** | `recruiter@interviewai.local` | `Recruiter@123456` | `/recruiter/dashboard` |
| **CANDIDATE** | `candidate@interviewai.local` | `Candidate@123456` | `/candidate/dashboard` |

---

## 🚀 Local Setup & Installation

### 1. Prerequisites
- **Node.js**: v18.x or higher
- **npm**: v9.x or higher

### 2. Installation
Clone or navigate to the project root directory and run:

```bash
npm install
```

### 3. Environment Setup
Copy `.env.example` to `.env`:

```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="replace-with-a-private-random-secret-at-least-32-characters-long"
AI_API_KEY="" # Optional: Provide OpenAI / Gemini key for live LLM completions
AI_BASE_URL="https://api.openai.com/v1"
AI_MODEL="gpt-4o-mini"
JUDGE0_API_URL="https://ce.judge0.com" # Multi-language code runner; use a private endpoint for deployment
JUDGE0_API_KEY="" # Optional runner auth token
JUDGE0_RAPIDAPI_KEY="" # Optional, for Judge0 through RapidAPI
JUDGE0_RAPIDAPI_HOST="" # Optional, for Judge0 through RapidAPI
SMTP_HOST="" # Optional: Configure SMTP to email interview invitations
SMTP_PORT="587"
SMTP_USER=""
SMTP_PASS=""
SMTP_FROM=""
```

Replace the sample `JWT_SECRET` with a unique private random value of at least 32 characters before running the app. Keep API and SMTP credentials only in `.env` and out of source control.

The interview screen includes an optional coding sandbox. It gets supported languages from the configured Judge0-compatible runner and runs standard-input/output test cases with CPU, wall-time, memory, and network limits. Candidate code and test inputs are sent to that runner; use a private runner endpoint if your deployment requires code to stay within your infrastructure.

### 4. Database Setup & Seeding
Clean duplicate demo records and move old resume files into private storage before syncing the updated schema:

```bash
npm run db:dedupe
npm run secure:resumes
npm run prisma:push
npm run prisma:generate
npm run prisma:seed
```

The data cleanup keeps the highest-scoring answer when old demo runs recorded more than one answer for the same question. It saves a database backup in temporary storage before it changes records. Resume files are served through an authenticated route; new uploads are stored under `private/resumes`.

### 5. Run the Application

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Candidate and recruiter accounts can be created from the registration page. Administrator accounts are created by the platform administrator or the demo seed; public registration cannot create an administrator.

Add SMTP credentials if you want invitations delivered by email. When SMTP is not configured, the invitation is added to the candidate's dashboard. AI settings are read from `AI_API_KEY`, `AI_BASE_URL`, and `AI_MODEL` in the server-side `.env` file; restart the development server after changing them. If an AI answer evaluation cannot be completed, the app marks the evaluation unavailable instead of inventing a score. The Admin Settings page provides these setup instructions; it does not store the API key.

### 6. Optional Verification

```bash
npm test
```

### 7. Start Production Server

```bash
npm run build
npm run start
```

---

## 📡 REST API Summary

- `POST /api/auth/login` - Authenticate user & return JWT token + role redirect URL
- `POST /api/auth/register` - Create a candidate or recruiter account
- `GET /api/admin/analytics` - System metrics & platform usage stats
- `POST /api/jobs` - Requisition posting with JD skill extraction
- `POST /api/interviews` - Schedule real or practice interview session
- `POST /api/interviews/[id]/answer` - Submit answer response, calculate AI scores & adjust adaptive difficulty
- `POST /api/recruiter-bot/chat` - Interactive AI recruiter assistant chat endpoint
- `POST /api/resumes/upload` - Resume file upload & skill parser

---

## 📸 Platform Screenshots

### Recruiter Hiring & Assessment Workspace
![Recruiter Dashboard](docs/screenshots/recruiter-dashboard.png)

### Candidate Hiring Funnel & Evaluations
![Recruiter Hiring Funnel & Evaluations](docs/screenshots/recruiter-hiring-funnel.png)

### Side-by-Side Candidate Comparison
![Side-by-Side Candidate Comparison](docs/screenshots/recruiter-compare-candidates.png)

### Candidate Portal Dashboard & Interview Invitations
![Candidate Dashboard](docs/screenshots/candidate-dashboard.png)

### Live Voice AI Interview Terminal & Camera Proctoring
![Live Voice AI Interview Terminal](docs/screenshots/live-voice-interview-terminal.png)
