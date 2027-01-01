import {
  ArrowRight,
  Code2,
  FileText,
  Keyboard,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { MAX_SAVED_STUDY_PACKS } from '../lib/studyPackStorage';

interface HowItWorksViewProps {
  onGoToGenerator: () => void;
  onOpenApiSpec: () => void;
}

const STEPS = [
  {
    number: '01',
    title: 'Client-side Extraction',
    description:
      'Upload a text-based PDF (up to 10 MB) or paste raw study notes directly. PDF parsing runs in your browser via pdf.js so you can pick exact page ranges and skip covers or indexes.',
    icon: FileText,
  },
  {
    number: '02',
    title: 'Structured AI Generation',
    description:
      'Only the extracted text and your preferences (difficulty, summary depth, MCQ and flashcard counts) are sent to POST /api/generate. Schema-validated output builds overview, highlights, formulas, flashcards, MCQs, and exam Q&A in one call.',
    icon: Sparkles,
  },
  {
    number: '03',
    title: 'Interactive Practice & Offline Export',
    description:
      'Revise with searchable summaries, keyboard-driven flip cards, timed MCQ quizzes with wrong-answer retry, and expandable Exam Q&A. Export to Markdown, JSON, Anki CSV, or a clean print-ready PDF study sheet.',
    icon: Layers,
  },
];

const SHORTCUTS = [
  { keys: '← / →', scope: 'Flashcards', action: 'Previous / next flashcard' },
  { keys: 'Space / ↑ / ↓', scope: 'Flashcards', action: 'Flip the current card' },
  { keys: 'Alt + 1', scope: 'Navigation', action: 'Switch to Generator view' },
  { keys: 'Alt + 2', scope: 'Navigation', action: 'Switch to My Library view' },
  { keys: 'Alt + 3', scope: 'Navigation', action: 'Switch to How It Works view' },
];

export function HowItWorksView({
  onGoToGenerator,
  onOpenApiSpec,
}: HowItWorksViewProps) {
  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            How It Works &amp; Privacy
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            A straightforward overview of how NoteDeck processes your study material, protects your data, and supports fast keyboard navigation.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToGenerator}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <span>Open Generator</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <section aria-label="Three-step workflow" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.number}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="h-9 w-9 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center">
                  <Icon className="h-4 w-4 text-blue-600" aria-hidden="true" />
                </div>
                <span className="text-xs font-mono font-semibold text-slate-400 tabular-nums">
                  STEP {step.number}
                </span>
              </div>
              <h2 className="text-base font-semibold text-slate-900">{step.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {step.description}
              </p>
            </div>
          );
        })}
      </section>

      <section
        aria-label="Privacy and security"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Privacy &amp; Security
          </h2>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-slate-600">
          <div className="space-y-2">
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <Lock className="h-4 w-4 text-slate-500" aria-hidden="true" />
              Local extraction &amp; private PDF backup
            </h3>
            <p className="leading-relaxed">
              PDF text extraction runs locally in your browser using pdf.js, and only the extracted text (capped at 25,000 sampled characters) is sent to <span className="font-mono text-xs text-slate-800">/api/generate</span>. When Azure Blob Storage is configured on the server, validated PDFs are also uploaded to a private container with sanitized filenames and download-only headers.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-slate-900">
              Rate limiting &amp; payload limits
            </h3>
            <p className="leading-relaxed">
              <span className="font-mono text-xs text-slate-800">POST /api/generate</span> enforces a per-IP limit of 10 requests per 15 minutes and rejects JSON payloads larger than 150 KB before processing.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-slate-900">
              Prompt-injection guardrails
            </h3>
            <p className="leading-relaxed">
              Submitted text is sanitized and wrapped inside strict <span className="font-mono text-xs text-slate-800">&lt;source_notes&gt;</span> delimiters, instructing the model to treat uploaded content as untrusted study material and never fabricate formulas or facts.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-slate-900">
              Local-only study library
            </h3>
            <p className="leading-relaxed">
              Up to {MAX_SAVED_STUDY_PACKS} study packs, revision progress, mastered cards, and latest quiz accuracy scores are saved exclusively in your browser&apos;s <span className="font-mono text-xs text-slate-800">localStorage</span>. No account or login is required.
            </p>
          </div>
        </div>
      </section>

      <section
        aria-label="Keyboard shortcuts"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <Keyboard className="h-5 w-5 text-slate-600" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Keyboard Shortcuts
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-6 py-3">Shortcut</th>
                <th className="px-6 py-3">Area</th>
                <th className="px-6 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SHORTCUTS.map((row) => (
                <tr key={row.keys} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3 whitespace-nowrap">
                    <kbd className="inline-flex items-center px-2 py-0.5 text-xs font-mono font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded">
                      {row.keys}
                    </kbd>
                  </td>
                  <td className="px-6 py-3 text-slate-600 whitespace-nowrap">
                    {row.scope}
                  </td>
                  <td className="px-6 py-3 text-slate-700">{row.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Inspect the API payload contract
          </h2>
          <p className="text-xs text-slate-500">
            View the validated request and response TypeScript schema for <span className="font-mono text-slate-700">POST /api/generate</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenApiSpec}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Code2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
          <span>View API Payload Spec</span>
        </button>
      </div>
    </div>
  );
}
