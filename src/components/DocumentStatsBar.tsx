import { AlertCircle, ArrowRight, CloudCheck, CloudOff, FileText, Loader2, RotateCcw } from 'lucide-react';
import { ExtractedDocument, PdfUploadStatus } from '../types/studyPack';
import {
  formatFileSize,
  formatNumber,
  SelectedPageRange,
} from '../lib/pdfValidation';

interface DocumentStatsBarProps {
  document: ExtractedDocument;
  fromPage: number;
  toPage: number;
  selectedRange: SelectedPageRange;
  uploadStatus?: PdfUploadStatus;
  onChangePageRange: (nextFrom: number, nextTo: number) => void;
  onOpenReader: () => void;
}

export function DocumentStatsBar({
  document,
  fromPage,
  toPage,
  selectedRange,
  uploadStatus,
  onChangePageRange,
  onOpenReader,
}: DocumentStatsBarProps) {
  const isRangeNarrowed =
    selectedRange.fromPage !== 1 ||
    selectedRange.toPage !== document.pageCount;

  const excerptSource = selectedRange.isValid
    ? selectedRange.extractedText
    : document.extractedText;

  const previewText =
    excerptSource.length > 420
      ? `${excerptSource.slice(0, 420).trimEnd()}...`
      : excerptSource;

  const handleFromChange = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      onChangePageRange(1, toPage);
      return;
    }
    const clamped = Math.max(1, Math.min(document.pageCount, parsed));
    onChangePageRange(clamped, toPage);
  };

  const handleToChange = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      onChangePageRange(fromPage, document.pageCount);
      return;
    }
    const clamped = Math.max(1, Math.min(document.pageCount, parsed));
    onChangePageRange(fromPage, clamped);
  };

  return (
    <section
      aria-label="Extraction summary"
      data-testid="extraction-summary"
      className="no-print bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5 min-w-0">
          <p className="text-xs font-medium text-slate-500">File Name</p>
          <p
            data-testid="extracted-file-name"
            className="mt-1.5 text-sm font-semibold text-slate-900 truncate"
            title={document.fileName}
          >
            {document.fileName}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {formatFileSize(document.fileSizeBytes)}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Page Count</p>
          <p
            data-testid="extracted-page-count"
            className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums leading-none"
          >
            {formatNumber(document.pageCount)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {isRangeNarrowed && selectedRange.isValid
              ? `Using pp. ${selectedRange.fromPage}–${selectedRange.toPage} (${selectedRange.selectedPageCount})`
              : document.pageCount === 1
                ? 'Readable page'
                : 'Readable pages'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">
            Extracted Characters
          </p>
          <p
            data-testid="extracted-char-count"
            className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums leading-none"
          >
            {formatNumber(selectedRange.characterCount)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {formatNumber(selectedRange.wordCount)} words in selection
          </p>
        </div>
      </div>

      {uploadStatus && uploadStatus.state !== 'idle' && (
        <div
          role={uploadStatus.state === 'error' ? 'alert' : 'status'}
          data-testid="blob-upload-status"
          className={`border-t border-slate-200 px-5 py-2.5 flex items-center gap-2 text-xs ${
            uploadStatus.state === 'uploaded'
              ? 'bg-emerald-50/70 text-emerald-800'
              : uploadStatus.state === 'error'
                ? 'bg-amber-50/80 text-amber-900'
                : 'bg-slate-50/80 text-slate-600'
          }`}
        >
          {uploadStatus.state === 'uploading' && (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600 shrink-0" aria-hidden="true" />
              <span>Uploading PDF to Azure Blob Storage...</span>
            </>
          )}
          {uploadStatus.state === 'uploaded' && (
            <>
              <CloudCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              <span className="truncate" title={`${uploadStatus.containerName}/${uploadStatus.blobName}`}>
                Uploaded to Azure Blob Storage (<span className="font-mono">{uploadStatus.containerName}</span>)
              </span>
            </>
          )}
          {uploadStatus.state === 'unconfigured' && (
            <>
              <CloudOff className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span>Cloud PDF backup not configured on this server — continuing locally.</span>
            </>
          )}
          {uploadStatus.state === 'error' && (
            <>
              <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
              <span>{uploadStatus.message}</span>
            </>
          )}
        </div>
      )}

      {/* Page range selector */}
      <div className="border-t border-slate-200 px-5 py-4 bg-white space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-700">
              Page Range to Include
            </p>
            <p className="text-xs text-slate-500">
              Skip cover pages or indexes to keep generation focused.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="from-page-input"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
            >
              <span>From Page</span>
              <input
                id="from-page-input"
                type="number"
                min={1}
                max={document.pageCount}
                value={fromPage}
                onChange={(event) => handleFromChange(event.target.value)}
                className="w-16 px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600"
              />
            </label>

            <label
              htmlFor="to-page-input"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
            >
              <span>To Page</span>
              <input
                id="to-page-input"
                type="number"
                min={1}
                max={document.pageCount}
                value={toPage}
                onChange={(event) => handleToChange(event.target.value)}
                className="w-16 px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600"
              />
            </label>

            {isRangeNarrowed && (
              <button
                type="button"
                onClick={() => onChangePageRange(1, document.pageCount)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset range</span>
              </button>
            )}
          </div>
        </div>

        {!selectedRange.isValid && selectedRange.validationMessage && (
          <p
            role="alert"
            data-testid="page-range-error"
            className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2"
          >
            {selectedRange.validationMessage}
          </p>
        )}
      </div>

      <div className="border-t border-slate-200 px-5 py-4 bg-slate-50/60">
        <div className="flex items-center justify-between gap-4 mb-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <FileText className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>
              {isRangeNarrowed && selectedRange.isValid
                ? `Selected Range Excerpt (pp. ${selectedRange.fromPage}–${selectedRange.toPage})`
                : 'Extracted Text Excerpt'}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenReader}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            <span>Inspect full text</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line font-mono">
          {previewText}
        </p>
      </div>
    </section>
  );
}
