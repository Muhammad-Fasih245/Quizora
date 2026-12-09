# Quizora

Quizora is a full-stack online assessment, automated proctoring, and adaptive learning platform built with React, NestJS, PostgreSQL, and a Python FastAPI machine learning microservice.

## Project Structure

```text
Quizora/
├── ai-service/
│   ├── main.py
│   └── requirements.txt
├── backend/
│   ├── src/
│   │   ├── admin/
│   │   ├── ai/
│   │   ├── attempts/
│   │   ├── auth/
│   │   ├── categories/
│   │   ├── common/
│   │   ├── database/
│   │   ├── entities/
│   │   ├── notifications/
│   │   ├── proctoring/
│   │   ├── questions/
│   │   ├── quizzes/
│   │   ├── scripts/
│   │   ├── app.module.ts
│   │   └── main.ts
│   ├── uploads/
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   │   └── settings/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   │   ├── admin/
│   │   │   ├── instructor/
│   │   │   └── student/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── .env.example
│   └── package.json
└── .github/
    └── workflows/
        └── ci.yml
```

## Roles

Quizora enforces Role-Based Access Control (RBAC) across three dedicated portals:

- **Student:** Explores published Practice quizzes and Proctored Exams, views Quiz Guidelines and submission deadlines, completes assessments in a distraction-free quiz workspace, tracks topic mastery via the AI Adaptive Learning Coach, launches 5-question AI adaptive sprints, reviews attempt history, and downloads PDF scorecards once results are released.
- **Instructor:** Operates within up to two Admin-allotted courses. Manages the Question Bank (including diagram uploads), builds and publishes timed Practice or Proctored quizzes with end deadlines, inspects student submissions, calibrates drifted question difficulties in one click, and performs Tier 1 integrity reviews to either approve withheld results or escalate cases to Admin.
- **Admin:** Oversees platform-wide analytics, creates and allots course categories, manages users, roles, and password resets, conducts Tier 2 final adjudication on escalated proctoring cases (releasing verified marks or invalidating attempts for zero marks), audits system activity logs, and monitors Random Forest ML metrics alongside global AI recalibration.

## Capabilities

- **Distraction-Free Assessment Mode:** Active quizzes hide navigation bars and sign-out controls, enforce fullscreen mode on Proctored Exams, randomize unique non-repeating questions per attempt, and auto-submit on timer expiration.
- **Progressive Proctoring & Two-Tier Integrity Review:** Detects tab switches, focus loss, and fullscreen exits with 500ms deduplication, runs a 10-second warning countdown with strikes logged at `0s`, `5s`, and `10s`, flashes the browser tab title, plays a synthesized Web Audio alert chime, and automatically locks and withholds attempts at 3 violations (`FLAGGED_FOR_INSTRUCTOR`) until reviewed by an Instructor or Admin.
- **AI Difficulty Calibration & Adaptive Coach:** Connects NestJS to a FastAPI `RandomForestClassifier` trained on error rate, normalized response time, skip rate, and discrimination index (with a built-in TypeScript mathematical fallback when offline), detects miscalibrated questions, classifies student topics into `Critical Focus`, `Needs Practice`, or `Mastered`, and surfaces live Accuracy, Precision, Recall, F1-Score, Feature Importance, and a 3×3 Confusion Matrix.
- **PDF Scorecards & Workspace Customization:** Generates printable PDF assessment scorecards with summary KPIs and proctoring logs (blocked for withheld results), paired with light/dark theme modes, accent color presets, and role-tailored settings.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Recharts, Lucide Icons, Axios |
| Backend | NestJS 10, TypeORM, PostgreSQL, JWT, bcrypt, PDFKit, class-validator |
| AI Microservice | Python, FastAPI, Uvicorn, scikit-learn (`RandomForestClassifier`), NumPy, Pydantic |
| CI & Tooling | Jest, TypeScript Compiler (`tsc`), GitHub Actions |

## Setup & Running Guide

### 1. Install Dependencies

Install packages across the AI service, backend, and frontend:

```bash
cd ai-service
pip install -r requirements.txt
```

```bash
cd backend
npm install
```

```bash
cd frontend
npm install
```

### 2. Configure the Environment

Create `.env` files from the provided templates:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Update the variables in `backend/.env` and `frontend/.env`:

| File | Key | Description |
| --- | --- | --- |
| `backend/.env` | `DATABASE_URL` | PostgreSQL or Neon connection string |
| `backend/.env` | `DB_SSL` | Set to `false` for local PostgreSQL without SSL |
| `backend/.env` | `DB_SYNCHRONIZE` | Keeps TypeORM schema synced (`true` for dev) |
| `backend/.env` | `JWT_SECRET` | Secret key used for signing authentication tokens |
| `backend/.env` | `FRONTEND_URL` | Frontend origin allowed by CORS (`http://localhost:5173`) |
| `backend/.env` | `AI_SERVICE_URL` | FastAPI microservice URL (`http://localhost:8000`) |
| `frontend/.env` | `VITE_API_URL` | NestJS API base URL (`http://localhost:3000`) |

### 3. Set Up the Database

Make sure your PostgreSQL database is running and `DATABASE_URL` is configured in `backend/.env`, then synchronize and seed sample categories, questions, quizzes, and accounts:

```bash
cd backend
npm run seed
```

#### Seeded Accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@quizora.edu` | `Admin@123` |
| Instructor | `instructor@quizora.edu` | `Instructor@123` |
| Student | `student@quizora.edu` | `Student@123` |

### 4. Run the Project

Start each service in its own terminal window:

1. Start the Python AI Microservice (`http://localhost:8000`):

```bash
cd ai-service
python -m uvicorn main:app --reload --port 8000
```

2. Start the NestJS Backend (`http://localhost:3000`):

```bash
cd backend
npm run start:dev
```

3. Start the React Frontend (`http://localhost:5173`):

```bash
cd frontend
npm run dev
```

### Verification Commands

Run backend builds, unit tests, offline AI evaluation, or the frontend production bundle anytime:

```bash
cd backend
npm run build
npm test
npm run evaluate:ai
```

```bash
cd frontend
npm run build
```
