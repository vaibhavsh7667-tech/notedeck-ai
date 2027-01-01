import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  MAX_SAVED_STUDY_PACKS,
  SavedStudyPack,
} from '../lib/studyPackStorage';

interface MyLibraryViewProps {
  packs: SavedStudyPack[];
  activePackId: string | null;
  importError: string | null;
  importSuccess: string | null;
  storageWarning: string | null;
  onDismissImportFeedback: () => void;
  onImportJsonFile: (file: File) => void;
  onOpenPack: (packId: string) => void;
  onDeletePack: (packId: string) => void;
  onGoToGenerator: () => void;
}

function formatSavedDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return 'Saved locally';
  }
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatPackTitle(fileName: string | null): string {
  if (!fileName) {
    return 'Untitled Study Pack';
  }
  return fileName.replace(/\.(pdf|txt|md)$/i, '');
}

export function MyLibraryView({
  packs,
  activePackId,
  importError,
  importSuccess,
  storageWarning,
  onDismissImportFeedback,
  onImportJsonFile,
  onOpenPack,
  onDeletePack,
  onGoToGenerator,
}: MyLibraryViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPacks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return packs;
    }
    return packs.filter((pack) => {
      const title = formatPackTitle(pack.result.meta.fileName).toLowerCase();
      const difficulty = pack.result.meta.difficulty.toLowerCase();
      const overview = (pack.result.studyPack.overview ?? '').toLowerCase();
      const summaryJoined = pack.result.studyPack.summary.join(' ').toLowerCase();
      return (
        title.includes(query) ||
        difficulty.includes(query) ||
        overview.includes(query) ||
        summaryJoined.includes(query)
      );
    });
  }, [packs, searchQuery]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onImportJsonFile(file);
    }
    event.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            My Library
          </h1>
          <p className="text-sm text-slate-600 tabular-nums">
            {packs.length} / {MAX_SAVED_STUDY_PACKS} study packs stored locally in your browser. Reopen past packs without re-running generation or import a NoteDeck JSON export.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={handleFileChange}
            aria-label="Import Study Pack JSON file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Upload className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Import Study Pack (.json)</span>
          </button>
        </div>
      </div>

      {storageWarning && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="leading-relaxed">{storageWarning}</p>
        </div>
      )}

      {importError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />
            <div className="space-y-0.5 min-w-0">
              <p className="font-semibold">Import failed</p>
              <p className="text-rose-800 break-words">{importError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissImportFeedback}
            aria-label="Dismiss import error"
            className="p-1 text-rose-600 hover:text-rose-900 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {importSuccess && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
            <p className="leading-relaxed break-words">{importSuccess}</p>
          </div>
          <button
            type="button"
            onClick={onDismissImportFeedback}
            aria-label="Dismiss import confirmation"
            className="p-1 text-emerald-600 hover:text-emerald-900 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {packs.length > 0 && (
        <div className="relative max-w-md">
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by title, difficulty, or topic..."
            aria-label="Search saved study packs"
            className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus:border-blue-600"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear library search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {packs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <div className="mx-auto h-11 w-11 rounded-xl bg-slate-100 flex items-center justify-center">
            <FolderOpen className="h-5 w-5 text-slate-500" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-base font-semibold text-slate-900">
              No saved study packs yet
            </h2>
            <p className="text-sm text-slate-500">
              Generate a pack from a PDF or pasted notes, or import a previously exported NoteDeck <span className="font-mono text-xs text-slate-700">.json</span> file.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onGoToGenerator}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Go to Generator</span>
            </button>
          </div>
        </div>
      ) : filteredPacks.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">
            No study packs match &ldquo;{searchQuery}&rdquo;
          </p>
          <p className="text-xs text-slate-500">
            Try a different title keyword, difficulty level, or clear your search filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPacks.map((pack) => {
            const isActive = pack.id === activePackId;
            const title = formatPackTitle(pack.result.meta.fileName);
            const mcqCount = pack.result.studyPack.mcqs?.length ?? 0;
            const flashcardCount = pack.result.studyPack.flashcards?.length ?? 0;
            const formulaCount = pack.result.studyPack.formulas?.length ?? 0;
            const examQaCount = pack.result.studyPack.examQuestions?.length ?? 0;
            const hasQuizScore =
              typeof pack.latestQuizAccuracy === 'number' &&
              Number.isFinite(pack.latestQuizAccuracy);

            return (
              <article
                key={pack.id}
                className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isActive ? 'border-blue-500 ring-1 ring-blue-500/20' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="space-y-3 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900 leading-snug break-words min-w-0">
                      {title}
                    </h2>
                    {isActive && (
                      <span className="shrink-0 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md whitespace-nowrap">
                        Active
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-500 tabular-nums">
                    {formatSavedDate(pack.savedAt)} &middot; {pack.result.meta.difficulty}
                  </p>

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <dt className="text-slate-500">MCQs</dt>
                      <dd className="font-semibold text-slate-900 tabular-nums">{mcqCount}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Flashcards</dt>
                      <dd className="font-semibold text-slate-900 tabular-nums">{flashcardCount}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Formulas</dt>
                      <dd className="font-semibold text-slate-900 tabular-nums">{formulaCount}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Exam Q&amp;A</dt>
                      <dd className="font-semibold text-slate-900 tabular-nums">{examQaCount}</dd>
                    </div>
                  </dl>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <span className="text-slate-500">Latest quiz accuracy</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        hasQuizScore
                          ? pack.latestQuizAccuracy! >= 70
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {hasQuizScore ? `${pack.latestQuizAccuracy}%` : 'Not attempted'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenPack(pack.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <span>Open Pack</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePack(pack.id)}
                    aria-label={`Delete ${title}`}
                    className="inline-flex items-center justify-center p-2 text-slate-500 bg-white border border-slate-200 rounded-lg hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
