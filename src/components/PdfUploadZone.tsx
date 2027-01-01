import { ChangeEvent, DragEvent, RefObject, useState } from 'react';
import {
  ClipboardPaste,
  FileCheck2,
  FileUp,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ExtractedDocument,
  ExtractionProgress,
  InputMode,
  MIN_EXTRACTED_CHAR_COUNT,
} from '../types/studyPack';
import { countWords, formatFileSize, formatNumber } from '../lib/pdfValidation';
import { SAMPLE_NOTE_PRESETS, SampleNotePreset } from '../lib/sampleNotes';

interface PdfUploadZoneProps {
  fileInputRef: RefObject<HTMLInputElement | null>;
  inputMode: InputMode;
  onChangeInputMode: (mode: InputMode) => void;
  document: ExtractedDocument | null;
  isExtracting: boolean;
  progress: ExtractionProgress | null;
  onFileSelected: (file: File) => void;
  onLoadSamplePdf: () => void;
  pastedTitle: string;
  pastedText: string;
  onChangePastedTitle: (value: string) => void;
  onChangePastedText: (value: string) => void;
  onLoadSampleNote: (preset: SampleNotePreset) => void;
}

export function PdfUploadZone({
  fileInputRef,
  inputMode,
  onChangeInputMode,
  document,
  isExtracting,
  progress,
  onFileSelected,
  onLoadSamplePdf,
  pastedTitle,
  pastedText,
  onChangePastedTitle,
  onChangePastedText,
  onLoadSampleNote,
}: PdfUploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isExtracting) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isExtracting) {
      event.dataTransfer.dropEffect = 'copy';
      if (!isDragging) {
        setIsDragging(true);
      }
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);

    if (isExtracting) {
      return;
    }

    const droppedFile = event.dataTransfer.files?.[0];
    if (droppedFile) {
      onFileSelected(droppedFile);
    }
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      onFileSelected(selectedFile);
    }
    // Reset value so selecting the same filename again still triggers onChange
    event.target.value = '';
  };

  const openFilePicker = () => {
    if (!isExtracting) {
      fileInputRef.current?.click();
    }
  };

  const progressPercent =
    progress && progress.totalPages > 0
      ? Math.round((progress.currentPage / progress.totalPages) * 100)
      : 0;

  const trimmedPasted = pastedText.trim();
  const pastedChars = trimmedPasted.length;
  const pastedWords = countWords(trimmedPasted);
  const pastedValid = pastedChars >= MIN_EXTRACTED_CHAR_COUNT;

  return (
    <section
      aria-label="Source study notes input"
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Source Study Notes
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {inputMode === 'pdf'
              ? 'PDF only · Max 10 MB · Selectable text extracted locally in your browser'
              : `Paste lecture notes directly · Min ${MIN_EXTRACTED_CHAR_COUNT} characters`}
          </p>
        </div>

        {/* Input Mode Switch */}
        <div
          role="tablist"
          aria-label="Source input mode"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={inputMode === 'pdf'}
            onClick={() => onChangeInputMode('pdf')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              inputMode === 'pdf'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload PDF</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={inputMode === 'text'}
            onClick={() => onChangeInputMode('text')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              inputMode === 'text'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Paste Text</span>
          </button>
        </div>
      </div>

      {inputMode === 'pdf' ? (
        <>
          <input
            ref={fileInputRef}
            id="pdf-file-upload"
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleInputChange}
            disabled={isExtracting}
            aria-label="Upload PDF study notes"
            className="sr-only"
          />

          <div
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            data-testid="pdf-dropzone"
            className={`relative rounded-lg border-2 border-dashed transition-colors ${
              isDragging
                ? 'border-blue-600 bg-blue-50/70'
                : document
                  ? 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                  : 'border-slate-300 bg-slate-50/40 hover:border-blue-400 hover:bg-blue-50/30'
            } ${document && !isExtracting ? 'px-5 py-5' : 'px-6 py-12'}`}
          >
            {isExtracting ? (
              <div className="flex flex-col items-center text-center max-w-sm mx-auto py-3">
                <Loader2
                  className="h-8 w-8 text-blue-600 animate-spin mb-3"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-slate-900">
                  Extracting text from PDF
                </p>
                <p className="text-xs text-slate-600 mt-1 truncate max-w-full">
                  {progress
                    ? `${progress.fileName} · Page ${progress.currentPage} of ${progress.totalPages}`
                    : 'Initializing PDF worker...'}
                </p>
                <div
                  className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-4"
                  role="progressbar"
                  aria-valuenow={progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="PDF text extraction progress"
                >
                  <div
                    className="h-full bg-blue-600 transition-transform duration-150 origin-left"
                    style={{
                      transform: `scaleX(${Math.max(0.08, progressPercent / 100)})`,
                    }}
                  />
                </div>
              </div>
            ) : document ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 shrink-0">
                    <FileCheck2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p
                      className="text-sm font-semibold text-slate-900 truncate"
                      title={document.fileName}
                    >
                      {document.fileName}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
                      {formatFileSize(document.fileSizeBytes)} · Text extracted and validated
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={openFilePicker}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <FileUp className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>Replace PDF</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center text-center max-w-md mx-auto">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white border border-slate-200 text-blue-600 mb-4">
                  <FileUp className="h-6 w-6" aria-hidden="true" />
                </div>

                <p className="text-sm font-semibold text-slate-900">
                  {isDragging
                    ? 'Drop your PDF study notes here'
                    : 'Drag and drop your PDF notes here'}
                </p>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Accepts text-based{' '}
                  <span className="font-mono text-slate-700">.pdf</span> files up to 10 MB. Scanned image-only PDFs without selectable text are not supported yet.
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={openFilePicker}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                  >
                    <span>Choose PDF File</span>
                  </button>

                  <button
                    type="button"
                    onClick={onLoadSamplePdf}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    <span>Try Sample Lecture PDF</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-4" data-testid="paste-text-panel">
          {/* 1-Click Sample Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_NOTE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onLoadSampleNote(preset)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{preset.label}</span>
              </button>
            ))}

            {pastedText && (
              <button
                type="button"
                onClick={() => {
                  onChangePastedTitle('');
                  onChangePastedText('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 ml-auto"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="pasted-title-input"
              className="block text-xs font-medium text-slate-700"
            >
              Study Set Title
            </label>
            <input
              id="pasted-title-input"
              type="text"
              value={pastedTitle}
              onChange={(event) => onChangePastedTitle(event.target.value)}
              placeholder="e.g., physics-kinematics-ohms-law.txt"
              className="w-full px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="pasted-notes-textarea"
                className="text-xs font-medium text-slate-700"
              >
                Paste Study Notes
              </label>
              <span
                data-testid="pasted-char-count"
                className={`text-xs font-mono tabular-nums ${
                  pastedChars === 0
                    ? 'text-slate-400'
                    : pastedValid
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                }`}
              >
                {formatNumber(pastedChars)} chars · {formatNumber(pastedWords)} words
              </span>
            </div>
            <textarea
              id="pasted-notes-textarea"
              rows={9}
              value={pastedText}
              onChange={(event) => onChangePastedText(event.target.value)}
              placeholder="Paste lecture notes, textbook excerpts, or revision outlines here (minimum 100 characters)..."
              className="w-full px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 font-mono leading-relaxed bg-slate-50/40 border border-slate-300 rounded-lg resize-y focus:outline-none focus:bg-white focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600"
            />
            {pastedChars > 0 && !pastedValid && (
              <p className="text-xs text-amber-700 font-medium">
                Add at least {MIN_EXTRACTED_CHAR_COUNT - pastedChars} more{' '}
                {MIN_EXTRACTED_CHAR_COUNT - pastedChars === 1
                  ? 'character'
                  : 'characters'}{' '}
                to generate a study pack.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
