import { useMemo, useState } from 'react';
import { ArrowLeft, FileText, Search } from 'lucide-react';
import { ExtractedDocument } from '../types/studyPack';
import { formatFileSize, formatNumber } from '../lib/pdfValidation';

interface ExtractedTextViewProps {
  document: ExtractedDocument | null;
  onReturnToBuilder: () => void;
}

export function ExtractedTextView({
  document,
  onReturnToBuilder,
}: ExtractedTextViewProps) {
  const [query, setQuery] = useState('');

  const filteredPages = useMemo(() => {
    if (!document) {
      return [];
    }
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) {
      return document.pages;
    }
    return document.pages.filter((page) =>
      page.text.toLowerCase().includes(normalizedQuery)
    );
  }, [document, query]);

  if (!document) {
    return (
      <section
        aria-label="Extracted text empty state"
        className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 border border-slate-200 text-slate-500 mb-4">
          <FileText className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900">
          No extracted document yet
        </h2>
        <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
          Upload a text-based PDF in the Study Pack Builder to inspect its extracted pages, character counts, and selectable text here.
        </p>
        <button
          type="button"
          onClick={onReturnToBuilder}
          className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Go to Study Pack Builder</span>
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Extracted Document Text
          </h1>
          <p className="text-sm text-slate-500 font-mono tabular-nums">
            {document.fileName} · {formatFileSize(document.fileSizeBytes)} ·{' '}
            {formatNumber(document.pageCount)}{' '}
            {document.pageCount === 1 ? 'page' : 'pages'} ·{' '}
            {formatNumber(document.characterCount)} characters
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <label htmlFor="page-text-search" className="sr-only">
            Search extracted text across pages
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="page-text-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter pages by keyword..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      {filteredPages.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <p className="text-sm font-medium text-slate-900">
            No pages matched "{query.trim()}"
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Try a different term or clear the search input to view all pages.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-4 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Clear filter
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
          {filteredPages.map((page) => (
            <article key={page.pageNumber} className="p-6">
              <div className="flex items-baseline justify-between gap-4 mb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Page {page.pageNumber}
                </h2>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {formatNumber(page.characterCount)} characters
                </span>
              </div>
              {page.text ? (
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line font-mono">
                  {page.text}
                </p>
              ) : (
                <p className="text-xs text-slate-400 italic">
                  No selectable text on this page.
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
