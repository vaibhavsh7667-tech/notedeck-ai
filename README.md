# NoteDeck

Study Notes to Quiz & Flashcards web app built with React, Vite, Tailwind CSS, Express, TypeScript, and the `@google/genai` SDK.

## Features

- **Source Input (`Upload PDF` & `Paste Text`)**
  - Client-side PDF text extraction using `pdfjs-dist` (accepts `.pdf` up to 10 MB, rejects non-PDF/corrupted files and scanned image-only PDFs under 100 extracted characters).
  - Page range selection (`From Page` / `To Page`) to skip covers, indexes, or unrelated pages.
  - Direct `Paste Text` mode (minimum 100 characters) with two 1-click sample notes: **Physics & Formulas** and **Computer Networks**.
- **Configurable Study Pack Generation**
  - Difficulty (`Easy`, `Medium`, `Hard`), Summary Style (`Quick Revision` or `Detailed Notes`), MCQ count (`5`, `10`, `15`), and Flashcard count (`5`, `10`).
  - Single-call schema-validated generation via `POST /api/generate` returning `overview`, `summary`, `importantPoints`, `formulas` (returns `[]` when notes contain no explicit formulas), `examQuestions`, `flashcards`, and `mcqs`.
- **4-Tab Study Workspace**
  - **Key Summary**: Searchable overview, categorized highlights (`Definition`, `Key Rule`, `Exam Tip`, `Fact`), formula sheet with copy button, persisted "Mark as Revised" checklist, and Copy as Markdown.
  - **Flashcards**: Interactive flip cards with Previous/Next buttons, keyboard shortcuts (`←` / `→`, `Space` / `↑` / `↓`), and persisted "Mark as Mastered" progress counter.
  - **Timed MCQ Quiz**: One-at-a-time or full quiz view, live timer, accuracy/time analytics, explanations for missed questions, and **Retry Wrong Questions Only** without calling the API again.
  - **Exam Q&A**: Expandable 2-mark and 5-mark subjective viva/exam prompts with model answers and scoring key points.
- **Multi-View Navigation & Local Library**
  - Sticky responsive top navigation (`Generator`, `My Library`, `How It Works`) with `Alt+1`, `Alt+2`, `Alt+3` shortcuts; switching views preserves the active study session.
  - **My Library**: Stores up to 15 study packs locally in `localStorage` with search, item counts, latest quiz accuracy %, delete controls, quota error handling, and strict Zod-validated `.json` import.
  - **Exports**: Download as `.md`, `.json`, Anki `.csv` flashcards, or print-ready PDF study sheet via `window.print()`.

## Architecture

- **Frontend (`src/`)**: React 19 + Vite + TypeScript + Tailwind CSS v4. Handles PDF parsing (`pdfjs-dist`), input validation, local persistence (`localStorage`), exports, and interactive study views. Never accesses `GEMINI_API_KEY`.
- **Backend (`server.ts`, `server/`)**: Express server exposing `POST /api/generate`.
  - Validates requests and model outputs with `zod` (`server/schemas.ts`).
  - Safely samples notes exceeding 25,000 characters and returns truncation warnings.
  - Wraps submitted notes in `<source_notes>` delimiters to guard against prompt injection (`server/generateStudyPack.ts`).
  - Enforces a 150 KB JSON body limit (HTTP `413`) and an in-memory per-IP rate limit of 10 requests per 15 minutes (HTTP `429` with `Retry-After`) (`server/rateLimit.ts`).
  - In production (`NODE_ENV=production`), serves the compiled frontend from `dist/` and falls back to `dist/index.html` for non-`/api` routes (unknown `/api/*` routes return JSON `404`).

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes (server-side) | API key used exclusively by `server/generateStudyPack.ts` for `@google/genai` requests. |
| `PORT` | No | Port the Express server listens on (defaults to `8080`). |
| `NODE_ENV` | Production | Set to `production` to serve built assets from `dist/`. |

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file from `.env.example` and add your Gemini API key:
   ```bash
   cp .env.example .env
   ```
3. Start the development server (Express + Vite middleware):
   ```bash
   npm run dev
   ```
   Open `http://localhost:8080`.

### Scripts

- `npm run dev` — Run the full-stack app in development mode (`tsx server.ts`).
- `npm run build` — Build the Vite frontend into `dist/`.
- `npm start` — Run the production server (`NODE_ENV=production tsx server.ts`), serving `dist/` and `/api/generate`.
- `npm run lint` — Type-check with `tsc --noEmit`.

## Deploying on Render

1. Push the repository to GitHub (`.env`, `.env.local`, `node_modules`, and `dist` are excluded by `.gitignore`).
2. Create a new **Web Service** on Render connected to your repository.
3. Configure the service settings:
   - **Build Command**: `npm install --include=dev && npm run build`
   - **Start Command**: `npm start`
   - **Node Version**: Node 20+ (uses `tsx` from `dependencies` to run `server.ts`).
4. Add environment variable **`GEMINI_API_KEY`** in Render's Environment settings. Render automatically supplies `PORT`, and the server binds to `0.0.0.0`.
