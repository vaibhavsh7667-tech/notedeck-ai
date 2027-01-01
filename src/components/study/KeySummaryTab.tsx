import { useState } from 'react';
import {
  Check,
  Copy,
  Search,
  Sigma,
  X,
} from 'lucide-react';
import {
  GeneratedStudyPackResponse,
  ImportantPointCategory,
} from '../../types/studyPack';
import {
  filterSummarySections,
  formatSummaryAsMarkdown,
} from '../../lib/studyPackExport';

interface KeySummaryTabProps {
  result: GeneratedStudyPackResponse;
  revisedIndices: number[];
  onToggleRevised: (pointIndex: number) => void;
}

const CATEGORY_STYLES: Record<ImportantPointCategory, string> = {
  Definition: 'bg-blue-50 text-blue-700 border-blue-200',
  'Key Rule': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Exam Tip': 'bg-amber-50 text-amber-800 border-amber-200',
  Fact: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

async function copyTextToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  }
}

export function KeySummaryTab({
  result,
  revisedIndices,
  onToggleRevised,
}: KeySummaryTabProps) {
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [copiedFormulaIndex, setCopiedFormulaIndex] = useState<number | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState('');

  const overview = (result.studyPack.overview ?? '').trim();
  const totalSummaryPoints = (result.studyPack.summary ?? []).length;
  const totalImportantPoints = (result.studyPack.importantPoints ?? []).length;
  const totalFormulas = (result.studyPack.formulas ?? []).length;
  const revisedSet = new Set(revisedIndices);
  const revisedCount = revisedIndices.filter(
    (idx) => idx >= 0 && idx < totalSummaryPoints
  ).length;

  const filtered = filterSummarySections(result.studyPack, searchQuery);
  const isFiltering = filtered.query.length > 0;
  const revisedPercent =
    totalSummaryPoints > 0
      ? Math.round((revisedCount / totalSummaryPoints) * 100)
      : 0;

  const handleCopyMarkdown = async () => {
    const markdown = formatSummaryAsMarkdown(result);
    await copyTextToClipboard(markdown);
    setCopiedMarkdown(true);
    window.setTimeout(() => setCopiedMarkdown(false), 2000);
  };

  const handleCopyFormula = async (expression: string, index: number) => {
    await copyTextToClipboard(expression);
    setCopiedFormulaIndex(index);
    window.setTimeout(() => {
      setCopiedFormulaIndex((prev) => (prev === index ? null : prev));
    }, 1800);
  };

  return (
    <div role="tabpanel" aria-label="Key Summary" className="p-6 space-y-7">
      {/* Header + Search + Copy as Markdown */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Structured Revision Notes
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {result.meta.summaryMode === 'detailed'
                ? 'Detailed Notes'
                : 'Quick Revision'}{' '}
              · {totalSummaryPoints} points · {totalImportantPoints} highlights ·{' '}
              {totalFormulas} {totalFormulas === 1 ? 'formula' : 'formulas'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {copiedMarkdown ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>Copied Markdown</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>Copy as Markdown</span>
              </>
            )}
          </button>
        </div>

        {/* Real-time search input */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search summary points, definitions, or formulas..."
            aria-label="Filter summary, highlights, and formulas"
            data-testid="summary-search-input"
            className="w-full pl-9 pr-9 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50/70 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear summary search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Section A: Overview Banner */}
      {overview && (
        <section
          aria-label="Document overview"
          data-testid="summary-overview"
          className="rounded-xl border border-blue-200 bg-blue-50/60 px-5 py-4 space-y-1.5"
        >
          <p className="text-xs font-semibold text-blue-800 uppercase tracking-wide">
            Overview
          </p>
          <p className="text-sm text-slate-800 leading-relaxed">{overview}</p>
        </section>
      )}

      {isFiltering && filtered.totalMatches === 0 && (
        <div
          data-testid="summary-no-matches"
          className="rounded-lg border border-slate-200 bg-slate-50 px-5 py-6 text-center text-sm text-slate-600"
        >
          No summary points, highlights, or formulas match &ldquo;{searchQuery.trim()}&rdquo;.
        </div>
      )}

      {/* Section B: Key Summary Points with Mark as Revised checkboxes */}
      {(!isFiltering || filtered.summaryItems.length > 0) && (
        <section aria-label="Key summary points" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-900">
              Key Summary Points
            </h4>
            <div className="flex items-center gap-3">
              <span
                data-testid="revised-progress-counter"
                className="text-xs font-mono tabular-nums text-slate-600"
              >
                {revisedCount}/{totalSummaryPoints} revised
              </span>
              <div
                aria-hidden="true"
                className="hidden sm:block w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden"
              >
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{ width: `${revisedPercent}%` }}
                />
              </div>
            </div>
          </div>

          <ol className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden bg-white">
            {filtered.summaryItems.map(({ index, text }) => {
              const isRevised = revisedSet.has(index);
              const checkboxId = `summary-revised-${index}`;
              return (
                <li
                  key={index}
                  className={`px-4 py-3.5 flex items-start gap-3 text-sm leading-relaxed transition-colors ${
                    isRevised ? 'bg-emerald-50/40' : 'bg-white'
                  }`}
                >
                  <label
                    htmlFor={checkboxId}
                    className="mt-0.5 flex items-center cursor-pointer shrink-0"
                    title={isRevised ? 'Mark as unrevised' : 'Mark as revised'}
                  >
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={isRevised}
                      onChange={() => onToggleRevised(index)}
                      aria-label={`Mark summary point ${index + 1} as revised`}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 cursor-pointer"
                    />
                  </label>
                  <span
                    aria-hidden="true"
                    className="mt-0.5 text-xs font-mono tabular-nums font-medium text-slate-400 shrink-0 w-5 text-right"
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span
                    className={
                      isRevised
                        ? 'text-slate-500 line-through decoration-slate-300'
                        : 'text-slate-800'
                    }
                  >
                    {text}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* Section C: Important Highlights & Definitions */}
      {totalImportantPoints > 0 &&
        (!isFiltering || filtered.importantPoints.length > 0) && (
          <section
            aria-label="Important highlights and definitions"
            data-testid="important-points-section"
            className="space-y-3"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h4 className="text-sm font-semibold text-slate-900">
                Important Highlights &amp; Definitions
              </h4>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {filtered.importantPoints.length}{' '}
                {filtered.importantPoints.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.importantPoints.map((item) => (
                <article
                  key={item.index}
                  className="rounded-lg border border-slate-200 bg-white p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h5 className="text-sm font-semibold text-slate-900 leading-snug">
                      {item.title}
                    </h5>
                    <span
                      className={`shrink-0 px-2 py-0.5 text-[11px] font-medium border rounded-md whitespace-nowrap ${
                        CATEGORY_STYLES[item.category] ??
                        'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {item.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {item.detail}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

      {/* Section D: Formula Sheet */}
      {(!isFiltering || filtered.formulas.length > 0 || totalFormulas === 0) && (
        <section
          aria-label="Formula sheet"
          data-testid="formula-sheet-section"
          className="space-y-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-900">
              Formula Sheet
            </h4>
            {totalFormulas > 0 && (
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {filtered.formulas.length}{' '}
                {filtered.formulas.length === 1 ? 'formula' : 'formulas'}
              </span>
            )}
          </div>

          {totalFormulas === 0 ? (
            <div
              data-testid="no-formulas-note"
              className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-4 flex items-center gap-2.5 text-xs text-slate-500"
            >
              <Sigma className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              <span>No formulas detected in these notes</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filtered.formulas.map((formula) => {
                const isCopied = copiedFormulaIndex === formula.index;
                return (
                  <article
                    key={formula.index}
                    className="rounded-lg border border-slate-200 bg-white overflow-hidden"
                  >
                    <div className="px-4 py-3 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-3">
                      <h5 className="text-sm font-semibold text-slate-900">
                        {formula.name}
                      </h5>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyFormula(formula.expression, formula.index)
                        }
                        aria-label={`Copy formula ${formula.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        {isCopied ? (
                          <>
                            <Check
                              className="h-3.5 w-3.5 text-emerald-600"
                              aria-hidden="true"
                            />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy
                              className="h-3.5 w-3.5 text-slate-500"
                              aria-hidden="true"
                            />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="p-4 space-y-3">
                      <pre className="rounded-md bg-slate-950 text-slate-50 px-4 py-3 text-sm font-mono overflow-x-auto leading-relaxed">
                        <code>{formula.expression}</code>
                      </pre>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs leading-relaxed">
                        <div>
                          <p className="font-semibold text-slate-700 mb-0.5">
                            Variables
                          </p>
                          <p className="text-slate-600">{formula.variables}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-slate-700 mb-0.5">
                            Usage
                          </p>
                          <p className="text-slate-600">{formula.usage}</p>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
