# FocusFlow — Smart Study Planner

A realistic, deadline-aware study planner built with **React**, **JavaScript**, **Firebase (Auth + Cloud Firestore)**, and optional **Gemini API** coaching.

## Key Features
- **Subjects & Topics** — Manage courses, color tags, exam dates, estimated hours, difficulty (1–5), confidence (1–5), and completion status.
- **Smart Timetable Engine** — Automatically distributes study blocks across your daily available hours (`Mon–Sun`), prioritizes upcoming exams, interleaves subjects to prevent fatigue, and flags tight schedules past exam dates.
- **Auto-Rearrange on Missed Sessions** — Mark any session as **Missed** (or let FocusFlow auto-detect past-due blocks) to automatically rearrange the remaining schedule, view a clear before/after diff banner, inspect the adjustment log, and **Undo** anytime.
- **Attention Radar** — Transparent 0–100 risk score per topic based on exam proximity, low confidence, difficulty, missed sessions, and remaining hours — with one-click `+45m Review`, `Focus Now`, and `Confidence +1`.
- **Built-in Focus Timer** — Pomodoro / Deep Work timer tied directly to scheduled study blocks.
- **Local-First + Firebase Cloud Sync** — Runs immediately in Local Mode (`localStorage`) with realistic sample data. Add your Firebase credentials via `.env` or **Settings → Firebase Auth & Cloud Firestore** to sync across devices.
- **Optional Gemini AI Coach** — Add a Gemini API key in `.env` or **Settings → Gemini API** for AI syllabus-to-topic breakdown, active-recall tips, and personalized missed-session recovery plans. Falls back cleanly to smart local templates when no key is set.

## Getting Started
```bash
npm install
npm run dev
```

## Scripts
- `npm run dev` — Start Vite dev server
- `npm run build` — Build production bundle
- `npm run test:scheduler` — Run unit tests for the smart scheduling & auto-rearrange engine

## Optional Environment Variables
Copy `.env.example` to `.env` if you prefer environment-based configuration:
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`
- `VITE_GEMINI_API_KEY`
