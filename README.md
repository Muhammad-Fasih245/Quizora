# Quizora: Smart Quiz, Automated Proctoring & Adaptive Learning Platform

Quizora is a full-stack EdTech SaaS monorepo featuring an ACID-compliant NestJS + TypeORM + PostgreSQL backend, automated browser proctoring, calibrated AI difficulty classification & weak-topic quiz recommendations, official PDF scorecards, and a modern React + Tailwind + Recharts frontend.

## Monorepo Structure

```text
Quizora/
├── backend/                 # NestJS (TypeScript) + TypeORM + PostgreSQL
│   ├── src/
│   │   ├── admin/           # User role management & system audit logs
│   │   ├── ai/              # Softmax difficulty model, drift report, recommendations, evaluate-ai.ts
│   │   ├── attempts/        # Transactional grading, analytics & PDF scorecard service
│   │   ├── auth/            # JWT + bcrypt AuthModule, JwtAuthGuard, RolesGuard
│   │   ├── categories/      # Subject category CRUD
│   │   ├── common/          # Enums, decorators, guards, global HttpExceptionFilter
│   │   ├── database/        # DataSource config & seed scripts
│   │   ├── entities/        # 8 Third Normal Form (3NF) TypeORM entities
│   │   ├── notifications/   # User activity notifications feed
│   │   ├── proctoring/      # Violation logging & auto-flagging (>= 3 violations)
│   │   ├── questions/       # MCQ bank CRUD + Multer diagram image upload
│   │   └── quizzes/         # Quiz builder & analytics
│   ├── uploads/             # Uploaded question diagrams served at /uploads/*
│   └── .env.example
├── frontend/                # React (Vite + TypeScript) + Tailwind CSS + Recharts
│   ├── src/
│   │   ├── api/             # Axios client with JWT interceptor
│   │   ├── components/      # AppLayout, ProtectedRoute, CategoryManager, StatusBadges
│   │   ├── context/         # AuthContext & ToastContext
│   │   ├── hooks/           # useProctoring hook (visibilitychange, blur, fullscreen)
│   │   └── pages/           # Student, Instructor, and Admin role portals
│   └── .env.example
└── .github/workflows/ci.yml # GitHub Actions CI for /backend and /frontend
```

## Quick Start

### 1. Configure Environment Variables

Copy `.env.example` to `.env` in both `/backend` and `/frontend`:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Set `DATABASE_URL` in `backend/.env` to your PostgreSQL (e.g., Neon) connection string. SSL (`{ rejectUnauthorized: false }`) is enabled automatically unless `DB_SSL=false`.

### 2. Install Dependencies, Seed Database & Evaluate AI

```bash
cd backend
npm install
npm run seed
npm run evaluate:ai
npm run start:dev
```

### 3. Start Frontend Dev Server

```bash
cd frontend
npm install
npm run dev
```

## Demo Accounts (Seeded)

| Role       | Email                    | Password         |
| ---------- | ------------------------ | ---------------- |
| Admin      | `admin@quizora.edu`      | `Admin@123`      |
| Instructor | `instructor@quizora.edu` | `Instructor@123` |
| Student    | `student@quizora.edu`    | `Student@123`    |
