import { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight } from 'lucide-react';
import {
  GenerateStudyPackPayload,
  MAX_PDF_SIZE_BYTES,
  MIN_EXTRACTED_CHAR_COUNT,
} from '../types/studyPack';
import { formatFileSize } from '../lib/pdfValidation';
import { PayloadPreviewPanel } from './PayloadPreviewPanel';

interface ApiContractViewProps {
  preparedPayload: GenerateStudyPackPayload | null;
  isPayloadStale: boolean;
  onReturnToBuilder: () => void;
}

const REQUEST_SCHEMA_SNIPPET = `POST /api/generate
Content-Type: application/json

interface GenerateStudyPackRequest {
  fileName?: string;
  fileSizeBytes?: number;       // Max 10,485,760 bytes (10 MB)
  pageCount?: number;           // >= 1
  characterCount?: number;
  wordCount?: number;
  extractedText: string;        // 100 - 140,000 chars (sampled to 25,000 chars for AI)
  config: {
    difficulty: 'Easy' | 'Medium' | 'Hard';
    mcqCount: 5 | 10 | 15;
    flashcardCount: 5 | 10;
    summaryMode?: 'quick' | 'detailed'; // default: 'quick'
  };
}

// Validated structured response
interface GenerateStudyPackResponse {
  studyPack: {
    overview: string;           // 2 to 3 crisp high-level sentences
    summary: string[];          // quick: 5–8 bullets | detailed: 8–12 bullets
    importantPoints: {
      title: string;
      detail: string;
      category: 'Definition' | 'Key Rule' | 'Exam Tip' | 'Fact';
    }[];                        // 3 to 8 high-priority items
    formulas: {
      name: string;
      expression: string;
      variables: string;
      usage: string;
    }[];                        // [] when no formulas exist in notes
    examQuestions: {
      question: string;
      marks: '2 Marks' | '5 Marks';
      modelAnswer: string;
      keyPoints: string[];
    }[];                        // 3 to 5 subjective viva/exam Q&A items
    flashcards: { question: string; answer: string }[];
    mcqs: {
      question: string;
      options: [string, string, string, string];
      correctIndex: 0 | 1 | 2 | 3;
      explanation: string;
    }[];
  };
  meta: {
    model: string;
    difficulty: 'Easy' | 'Medium' | 'Hard';
    summaryMode: 'quick' | 'detailed';
    textProcessing: { truncated: boolean; originalCharCount: number; processedCharCount: number };
  };
  warnings: string[];
}`;

export function ApiContractView({
  preparedPayload,
  isPayloadStale,
  onReturnToBuilder,
}: ApiContractViewProps) {
  const [inspectOpen, setInspectOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          API Payload Specification
        </h1>
        <p className="text-sm text-slate-500">
          Request and validated response contract for{' '}
          <span className="font-mono text-slate-800">POST /api/generate</span>.
        </p>
      </div>

      <section
        aria-label="Validation guardrails"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Validation Guardrails
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Accepted Format</p>
            <p className="mt-1.5 text-sm font-semibold text-slate-900 font-mono">
              .pdf (%PDF- header)
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Validates MIME type, file extension, and magic header bytes.
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Maximum File Size</p>
            <p className="mt-1.5 text-sm font-semibold text-slate-900 font-mono tabular-nums">
              {formatFileSize(MAX_PDF_SIZE_BYTES)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Larger files are rejected before worker parsing or API submission.
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">
              Text Bounds
            </p>
            <p className="mt-1.5 text-sm font-semibold text-slate-900 font-mono tabular-nums">
              {MIN_EXTRACTED_CHAR_COUNT} – 25,000 chars
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Notes over 25,000 chars are safely chunked with a warning flag.
            </p>
          </div>
        </div>
      </section>

      <section
        aria-label="Request TypeScript schema"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Endpoint Contract
          </h2>
        </div>
        <div className="p-5 bg-slate-950 text-slate-100 overflow-x-auto">
          <pre className="text-xs leading-relaxed font-mono">
            <code>{REQUEST_SCHEMA_SNIPPET}</code>
          </pre>
        </div>
      </section>

      {preparedPayload ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setInspectOpen((prev) => !prev)}
            aria-expanded={inspectOpen}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {inspectOpen ? (
              <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
            )}
            <span>Inspect Request</span>
          </button>

          {inspectOpen && (
            <PayloadPreviewPanel payload={preparedPayload} isStale={isPayloadStale} />
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900">
              No live payload prepared yet
            </h2>
            <p className="text-xs text-slate-500">
              Upload a PDF or paste study notes and click &ldquo;Generate Study Pack&rdquo; in the Generator to inspect the live payload here.
            </p>
          </div>
          <button
            type="button"
            onClick={onReturnToBuilder}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Open Generator</span>
          </button>
        </div>
      )}
    </div>
  );
}
