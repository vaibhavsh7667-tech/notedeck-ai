import { useState } from 'react';
import { AlertTriangle, Download, Printer } from 'lucide-react';
import { GeneratedStudyPackResponse } from '../types/studyPack';
import { formatNumber } from '../lib/pdfValidation';
import {
  buildExportFilename,
  formatFlashcardsAsAnkiCsv,
  formatStudyPackAsJson,
  formatStudyPackAsMarkdown,
} from '../lib/studyPackExport';
import { KeySummaryTab } from './study/KeySummaryTab';
import { FlashcardsTab } from './study/FlashcardsTab';
import { TimedQuizTab } from './study/TimedQuizTab';
import { ExamQaTab } from './study/ExamQaTab';

type StudyPackTab = 'summary' | 'flashcards' | 'quiz' | 'exam-qa';

interface StudyPackResultsProps {
  result: GeneratedStudyPackResponse;
  isStale: boolean;
  masteredCardIndices: number[];
  onToggleMasteredCard: (cardIndex: number) => void;
  revisedSummaryIndices: number[];
  onToggleRevisedSummary: (pointIndex: number) => void;
  onQuizComplete?: (accuracyPercent: number) => void;
}

function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function StudyPackResults({
  result,
  isStale,
  masteredCardIndices,
  onToggleMasteredCard,
  revisedSummaryIndices,
  onToggleRevisedSummary,
  onQuizComplete,
}: StudyPackResultsProps) {
  const { studyPack, meta, warnings } = result;
  const [activeTab, setActiveTab] = useState<StudyPackTab>('summary');

  const handleExportMarkdown = () => {
    const markdown = formatStudyPackAsMarkdown(result);
    const filename = buildExportFilename(meta.fileName, 'md');
    triggerFileDownload(markdown, filename, 'text/markdown;charset=utf-8');
  };

  const handleExportJson = () => {
    const json = formatStudyPackAsJson(result);
    const filename = buildExportFilename(meta.fileName, 'json');
    triggerFileDownload(json, filename, 'application/json;charset=utf-8');
  };

  const handleExportAnkiCsv = () => {
    const csv = formatFlashcardsAsAnkiCsv(studyPack.flashcards);
    const filename = buildExportFilename(meta.fileName, 'csv');
    triggerFileDownload(csv, filename, 'text/csv;charset=utf-8');
  };

  const handlePrintStudySheet = () => {
    window.print();
  };

  const documentTitle = meta.fileName
    ? meta.fileName.replace(/\.(pdf|txt|md)$/i, '')
    : 'Generated Study Pack';
  const generatedDate = meta.generatedAt.slice(0, 10);

  const showWarningBanner =
    meta.textProcessing.truncated || warnings.length > 0;
  const masteredCount = masteredCardIndices.length;

  return (
    <section
      aria-label="Generated study pack"
      data-testid="generated-study-pack"
      className="space-y-4"
    >
      {showWarningBanner && (
        <div
          role="status"
          data-testid="truncation-warning"
          className="no-print rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 flex items-start gap-3 text-amber-950"
        >
          <AlertTriangle
            className="h-5 w-5 text-amber-600 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1 text-sm">
            <p className="font-semibold">
              Long document trimmed into representative chunks
            </p>
            {warnings.length > 0 ? (
              warnings.map((warning) => (
                <p key={warning} className="text-amber-900 leading-relaxed">
                  {warning}
                </p>
              ))
            ) : (
              <p className="text-amber-900 leading-relaxed">
                Your notes exceeded {formatNumber(meta.textProcessing.maxAllowedChars)} characters, so {formatNumber(meta.textProcessing.processedCharCount)} of {formatNumber(meta.textProcessing.originalCharCount)} characters were sampled across the document.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="no-print bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Header with Export controls */}
        <div className="px-6 py-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h2 className="text-base font-semibold text-slate-900 truncate">
              {documentTitle}
            </h2>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              {meta.difficulty} · {(studyPack.summary ?? []).length} summary ·{' '}
              {masteredCount}/{(studyPack.flashcards ?? []).length} mastered ·{' '}
              {(studyPack.mcqs ?? []).length} MCQs ·{' '}
              {(studyPack.examQuestions ?? []).length} Exam Q&amp;A
              {meta.textProcessing.truncated
                ? ` · ${formatNumber(meta.textProcessing.processedCharCount)}/${formatNumber(
                    meta.textProcessing.originalCharCount
                  )} chars`
                : ''}
              {isStale ? ' · Outdated' : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Export .md</span>
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Export .json</span>
            </button>

            <button
              type="button"
              onClick={handleExportAnkiCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Export Anki (.csv)</span>
            </button>

            <button
              type="button"
              onClick={handlePrintStudySheet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Printer className="h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
              <span>Print / Save Study Sheet as PDF</span>
            </button>
          </div>
        </div>

        {/* 4-Tab Navigation Bar */}
        <div className="px-6 py-3 bg-slate-50/50 border-b border-slate-200 overflow-x-auto">
          <div
            role="tablist"
            aria-label="Study workspace tabs"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {(
              [
                { id: 'summary', label: 'Key Summary' },
                {
                  id: 'flashcards',
                  label: `Flashcards (${(studyPack.flashcards ?? []).length})`,
                },
                {
                  id: 'quiz',
                  label: `Timed MCQ Quiz (${(studyPack.mcqs ?? []).length})`,
                },
                {
                  id: 'exam-qa',
                  label: `Exam Q&A (${(studyPack.examQuestions ?? []).length})`,
                },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    selected
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Tab Content */}
        {activeTab === 'summary' && (
          <KeySummaryTab
            result={result}
            revisedIndices={revisedSummaryIndices}
            onToggleRevised={onToggleRevisedSummary}
          />
        )}
        {activeTab === 'flashcards' && (
          <FlashcardsTab
            cards={studyPack.flashcards ?? []}
            masteredIndices={masteredCardIndices}
            onToggleMastered={onToggleMasteredCard}
          />
        )}
        {activeTab === 'quiz' && (
          <TimedQuizTab
            mcqs={studyPack.mcqs ?? []}
            onQuizComplete={onQuizComplete}
          />
        )}
        {activeTab === 'exam-qa' && (
          <ExamQaTab questions={studyPack.examQuestions ?? []} />
        )}
      </div>

      {/* Print-only clean Study Sheet (Overview + Summary + Highlights + Formulas + Flashcards) */}
      <article
        aria-label="Printable study sheet"
        data-testid="printable-study-sheet"
        className="hidden print-only space-y-6 text-slate-900"
      >
        <header className="border-b border-slate-300 pb-3">
          <h1 className="text-xl font-bold text-slate-900">{documentTitle}</h1>
          <p className="mt-1 text-xs text-slate-600 font-mono">
            Study Sheet · {meta.difficulty} ·{' '}
            {meta.summaryMode === 'detailed' ? 'Detailed Notes' : 'Quick Revision'}{' '}
            · Generated {generatedDate} · {(studyPack.summary ?? []).length} key
            points
            {(studyPack.importantPoints ?? []).length > 0
              ? ` · ${(studyPack.importantPoints ?? []).length} highlights`
              : ''}
            {(studyPack.formulas ?? []).length > 0
              ? ` · ${(studyPack.formulas ?? []).length} formulas`
              : ''}
            {(studyPack.examQuestions ?? []).length > 0
              ? ` · ${(studyPack.examQuestions ?? []).length} exam Q&A`
              : ''}{' '}
            · {(studyPack.flashcards ?? []).length} flashcards
          </p>
          {showWarningBanner && warnings.length > 0 && (
            <p className="mt-2 text-xs text-slate-700 italic">
              Note: {warnings.join(' ')}
            </p>
          )}
        </header>

        {(studyPack.overview ?? '').trim() && (
          <section className="print-break-inside-avoid space-y-1.5 border border-slate-300 rounded-md p-3 bg-slate-50">
            <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">
              Overview
            </h2>
            <p className="text-sm text-slate-800 leading-relaxed">
              {studyPack.overview}
            </p>
          </section>
        )}

        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-slate-900 border-b border-slate-200 pb-1">
            Key Summary
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm leading-relaxed text-slate-800">
            {(studyPack.summary ?? []).map((point, index) => (
              <li key={index} className="print-break-inside-avoid">
                {point}
              </li>
            ))}
          </ul>
        </section>

        {(studyPack.importantPoints ?? []).length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-slate-900 border-b border-slate-200 pb-1">
              Important Highlights &amp; Definitions
            </h2>
            <div className="space-y-2">
              {(studyPack.importantPoints ?? []).map((item, index) => (
                <div
                  key={index}
                  className="print-break-inside-avoid border border-slate-300 rounded-md p-2.5 space-y-0.5"
                >
                  <p className="text-sm font-semibold text-slate-900">
                    [{item.category}] {item.title}
                  </p>
                  <p className="text-xs text-slate-800 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {(studyPack.formulas ?? []).length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-slate-900 border-b border-slate-200 pb-1">
              Formula Sheet
            </h2>
            <div className="space-y-2.5">
              {(studyPack.formulas ?? []).map((formula, index) => (
                <div
                  key={index}
                  className="print-break-inside-avoid border border-slate-300 rounded-md p-3 space-y-1"
                >
                  <p className="text-sm font-semibold text-slate-900">
                    {formula.name}
                  </p>
                  <p className="font-mono text-sm text-slate-950 bg-slate-100 border border-slate-200 rounded px-2.5 py-1.5">
                    {formula.expression}
                  </p>
                  <p className="text-xs text-slate-800">
                    <strong>Variables:</strong> {formula.variables}
                  </p>
                  <p className="text-xs text-slate-800">
                    <strong>Usage:</strong> {formula.usage}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {(studyPack.examQuestions ?? []).length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-base font-semibold text-slate-900 border-b border-slate-200 pb-1">
              Viva &amp; Exam Q&amp;A
            </h2>
            <div className="space-y-2.5">
              {(studyPack.examQuestions ?? []).map((item, index) => (
                <div
                  key={index}
                  className="print-break-inside-avoid border border-slate-300 rounded-md p-3 space-y-1.5"
                >
                  <p className="text-xs font-mono text-slate-600">
                    Q{index + 1} · {item.marks}
                  </p>
                  <p className="text-sm font-semibold text-slate-900">
                    {item.question}
                  </p>
                  <p className="text-xs text-slate-800 leading-relaxed">
                    <strong>Model Answer:</strong> {item.modelAnswer}
                  </p>
                  {item.keyPoints.length > 0 && (
                    <ul className="list-disc pl-5 text-xs text-slate-800 space-y-0.5">
                      {item.keyPoints.map((point, pIndex) => (
                        <li key={pIndex}>{point}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900 border-b border-slate-200 pb-1">
            Flashcards
          </h2>
          <div className="space-y-2.5">
            {(studyPack.flashcards ?? []).map((card, index) => (
              <div
                key={index}
                className="print-break-inside-avoid border border-slate-300 rounded-md p-3 space-y-1"
              >
                <p className="text-xs font-mono text-slate-500">
                  Card {index + 1}
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  Q: {card.question}
                </p>
                <p className="text-sm text-slate-800 leading-relaxed">
                  A: {card.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      </article>
    </section>
  );
}
