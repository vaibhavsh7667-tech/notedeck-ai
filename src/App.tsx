import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_STUDY_CONFIG,
  ExtractedDocument,
  ExtractionProgress,
  GeneratedStudyPackResponse,
  GenerateStudyPackPayload,
  InputMode,
  MIN_EXTRACTED_CHAR_COUNT,
  PdfExtractionError,
  PdfUploadStatus,
  StudyPackConfig,
  WorkspaceView,
} from './types/studyPack';
import {
  buildGenerateStudyPackPayload,
  configsMatch,
  countWords,
  selectPageRange,
} from './lib/pdfValidation';
import { extractTextFromPdf, isPdfExtractionError } from './lib/pdfExtractor';
import { createSampleStudyNotesPdfFile } from './lib/samplePdfGenerator';
import { SampleNotePreset } from './lib/sampleNotes';
import {
  deleteSavedStudyPack,
  loadSavedStudyPacks,
  parseAndValidateImportedStudyPack,
  SavedStudyPack,
  updateSavedPackMastered,
  updateSavedPackQuizScore,
  updateSavedPackRevised,
  upsertSavedStudyPack,
} from './lib/studyPackStorage';
import { TopBar } from './components/TopBar';
import { ErrorBanner } from './components/ErrorBanner';
import { PdfUploadZone } from './components/PdfUploadZone';
import { DocumentStatsBar } from './components/DocumentStatsBar';
import { StudyConfigPanel } from './components/StudyConfigPanel';
import { StudyPackSkeleton } from './components/StudyPackSkeleton';
import { StudyPackResults } from './components/StudyPackResults';
import { MyLibraryView } from './components/MyLibraryView';
import { HowItWorksView } from './components/HowItWorksView';
import { ExtractedTextView } from './components/ExtractedTextView';
import { ApiContractView } from './components/ApiContractView';

interface ApiErrorShape {
  error?: {
    code?: string;
    message?: string;
    details?: string[];
  };
}

function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    target.isContentEditable
  );
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const extractionRequestIdRef = useRef(0);
  const generateAbortRef = useRef<AbortController | null>(null);

  const [activeView, setActiveView] = useState<WorkspaceView>('generator');
  const [inputMode, setInputMode] = useState<InputMode>('pdf');

  const [document, setDocument] = useState<ExtractedDocument | null>(null);
  const [fromPage, setFromPage] = useState<number>(1);
  const [toPage, setToPage] = useState<number>(1);
  const [isExtracting, setIsExtracting] = useState(false);
  const [progress, setProgress] = useState<ExtractionProgress | null>(null);
  const [uploadStatus, setUploadStatus] = useState<PdfUploadStatus>({
    state: 'idle',
  });
  const [error, setError] = useState<PdfExtractionError | null>(null);

  const [pastedTitle, setPastedTitle] = useState('');
  const [pastedText, setPastedText] = useState('');

  const [config, setConfig] = useState<StudyPackConfig>(DEFAULT_STUDY_CONFIG);
  const [preparedPayload, setPreparedPayload] =
    useState<GenerateStudyPackPayload | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const [savedPacks, setSavedPacks] = useState<SavedStudyPack[]>(() =>
    loadSavedStudyPacks()
  );
  const [activePackId, setActivePackId] = useState<string | null>(null);
  const [generatedResult, setGeneratedResult] =
    useState<GeneratedStudyPackResponse | null>(null);
  const [generatedRangeKey, setGeneratedRangeKey] = useState<string | null>(null);
  const [masteredCardIndices, setMasteredCardIndices] = useState<number[]>([]);
  const [revisedSummaryIndices, setRevisedSummaryIndices] = useState<number[]>([]);

  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  // Global keyboard shortcuts for switching between the 3 primary views (Alt+1 / Alt+2 / Alt+3)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      if (isEditableEventTarget(event.target)) {
        return;
      }
      if (event.key === '1') {
        event.preventDefault();
        setActiveView('generator');
      } else if (event.key === '2') {
        event.preventDefault();
        setActiveView('library');
      } else if (event.key === '3') {
        event.preventDefault();
        setActiveView('how-it-works');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const selectedRange = document
    ? selectPageRange(document, fromPage, toPage)
    : null;
  const activeRangeKey =
    inputMode === 'pdf' && document && selectedRange?.isValid
      ? `${document.fileName}:${selectedRange.fromPage}-${selectedRange.toPage}`
      : null;

  const trimmedPastedText = pastedText.trim();
  const isPastedValid = trimmedPastedText.length >= MIN_EXTRACTED_CHAR_COUNT;
  const effectivePastedFileName = pastedTitle.trim() || 'pasted-study-notes.txt';

  const canGenerate =
    inputMode === 'pdf'
      ? Boolean(document && selectedRange?.isValid)
      : isPastedValid;

  const isPayloadStale = Boolean(
    preparedPayload &&
      ((inputMode === 'pdf' &&
        document &&
        selectedRange &&
        (preparedPayload.body.fileName !== document.fileName ||
          preparedPayload.body.characterCount !== selectedRange.characterCount ||
          !configsMatch(preparedPayload.body.config, config))) ||
        (inputMode === 'text' &&
          (preparedPayload.body.fileName !== effectivePastedFileName ||
            preparedPayload.body.characterCount !== trimmedPastedText.length ||
            !configsMatch(preparedPayload.body.config, config))))
  );

  const activeSourceFileName =
    inputMode === 'pdf' ? document?.fileName ?? null : effectivePastedFileName;

  const isResultStale = Boolean(
    generatedResult &&
      ((inputMode === 'pdf' &&
        document &&
        (generatedResult.meta.fileName !== document.fileName ||
          (generatedRangeKey !== null &&
            activeRangeKey !== null &&
            generatedRangeKey !== activeRangeKey))) ||
        (inputMode === 'text' &&
          isPastedValid &&
          generatedResult.meta.fileName !== activeSourceFileName) ||
        generatedResult.meta.difficulty !== config.difficulty ||
        (generatedResult.meta.summaryMode ?? 'quick') !== config.summaryMode ||
        generatedResult.meta.mcqCount !== config.mcqCount ||
        generatedResult.meta.flashcardCount !== config.flashcardCount)
  );

  const abortActiveGeneration = () => {
    if (generateAbortRef.current) {
      generateAbortRef.current.abort();
      generateAbortRef.current = null;
    }
    setIsGenerating(false);
  };

  const handleFileSelected = async (file: File) => {
    abortActiveGeneration();
    const requestId = ++extractionRequestIdRef.current;

    setInputMode('pdf');
    setActiveView('generator');
    setError(null);
    setPreparedPayload(null);
    setGeneratedResult(null);
    setActivePackId(null);
    setMasteredCardIndices([]);
    setRevisedSummaryIndices([]);
    setUploadStatus({ state: 'idle' });
    setIsExtracting(true);
    setProgress({
      currentPage: 0,
      totalPages: 0,
      fileName: file.name,
    });

    try {
      const extracted = await extractTextFromPdf(file, (nextProgress) => {
        if (extractionRequestIdRef.current === requestId) {
          setProgress(nextProgress);
        }
      });

      if (extractionRequestIdRef.current !== requestId) {
        return;
      }

      setDocument(extracted);
      setFromPage(1);
      setToPage(extracted.pageCount);
      setGeneratedRangeKey(null);
      setError(null);

      // Upload the validated PDF to Azure Blob Storage in the background without blocking study pack generation.
      void uploadPdfToAzureBlob(file, requestId);
    } catch (caughtError) {
      if (extractionRequestIdRef.current !== requestId) {
        return;
      }

      setDocument(null);
      setFromPage(1);
      setToPage(1);
      setPreparedPayload(null);
      setGeneratedResult(null);
      setGeneratedRangeKey(null);
      setActivePackId(null);
      setMasteredCardIndices([]);
      setRevisedSummaryIndices([]);
      setUploadStatus({ state: 'idle' });

      if (isPdfExtractionError(caughtError)) {
        setError(caughtError);
      } else {
        setError({
          code: 'EXTRACTION_FAILED',
          severity: 'error',
          title: 'Failed to process PDF',
          message:
            caughtError instanceof Error
              ? caughtError.message
              : 'An unexpected error occurred while reading the PDF file.',
        });
      }
    } finally {
      if (extractionRequestIdRef.current === requestId) {
        setIsExtracting(false);
        setProgress(null);
      }
    }
  };

  const uploadPdfToAzureBlob = async (file: File, requestId: number) => {
    setUploadStatus({ state: 'uploading', fileName: file.name });

    try {
      const response = await fetch('/api/upload-pdf', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/pdf',
          'X-File-Name': encodeURIComponent(file.name),
        },
        body: file,
      });

      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (extractionRequestIdRef.current !== requestId) {
        return;
      }

      if (response.status === 201 && payload && typeof payload === 'object') {
        const uploaded = payload as {
          blobName: string;
          containerName: string;
          fileName: string;
        };
        setUploadStatus({
          state: 'uploaded',
          blobName: uploaded.blobName,
          containerName: uploaded.containerName,
          fileName: uploaded.fileName,
        });
        return;
      }

      const apiError = (payload ?? {}) as ApiErrorShape;
      if (
        response.status === 503 &&
        apiError.error?.code === 'BLOB_STORAGE_NOT_CONFIGURED'
      ) {
        setUploadStatus({
          state: 'unconfigured',
          message:
            apiError.error.message ||
            'Azure Blob Storage is not configured on this server.',
        });
        return;
      }

      setUploadStatus({
        state: 'error',
        message:
          apiError.error?.message ||
          `Could not back up PDF to Azure Blob Storage (HTTP ${response.status}).`,
      });
    } catch {
      if (extractionRequestIdRef.current !== requestId) {
        return;
      }
      setUploadStatus({
        state: 'error',
        message:
          'Could not reach /api/upload-pdf to back up this PDF. Generation still works locally.',
      });
    }
  };

  const handleLoadSamplePdf = () => {
    const sampleFile = createSampleStudyNotesPdfFile();
    void handleFileSelected(sampleFile);
  };

  const handleLoadSampleNote = (preset: SampleNotePreset) => {
    setInputMode('text');
    setPastedTitle(preset.fileName);
    setPastedText(preset.text);
    setError(null);
  };

  const handleGenerateStudyPack = async () => {
    if (!canGenerate || isExtracting || isGenerating) {
      return;
    }

    let sourceDoc: ExtractedDocument;
    let submittedRangeKey: string | null = null;

    if (inputMode === 'pdf') {
      if (!document || !selectedRange?.isValid) {
        return;
      }
      sourceDoc = {
        ...document,
        extractedText: selectedRange.extractedText,
        pageCount: selectedRange.selectedPageCount,
        characterCount: selectedRange.characterCount,
        wordCount: selectedRange.wordCount,
      };
      submittedRangeKey = `${document.fileName}:${selectedRange.fromPage}-${selectedRange.toPage}`;
    } else {
      const byteLength = new TextEncoder().encode(trimmedPastedText).length;
      sourceDoc = {
        fileName: effectivePastedFileName,
        fileSizeBytes: byteLength,
        pageCount: 1,
        characterCount: trimmedPastedText.length,
        wordCount: countWords(trimmedPastedText),
        extractedText: trimmedPastedText,
        pages: [{ pageNumber: 1, text: trimmedPastedText, characterCount: trimmedPastedText.length }],
        extractedAt: new Date().toISOString(),
      };
    }

    abortActiveGeneration();
    const controller = new AbortController();
    generateAbortRef.current = controller;

    const payload = buildGenerateStudyPackPayload(sourceDoc, config);
    setPreparedPayload(payload);
    setError(null);
    setIsGenerating(true);

    try {
      const response = await fetch(payload.endpoint, {
        method: payload.method,
        headers: payload.headers,
        body: JSON.stringify(payload.body),
        signal: controller.signal,
      });

      let parsedBody: unknown = null;
      try {
        parsedBody = await response.json();
      } catch {
        parsedBody = null;
      }

      if (!response.ok) {
        const apiError = (parsedBody ?? {}) as ApiErrorShape;
        const message =
          apiError.error?.message ||
          `Study pack generation failed with status HTTP ${response.status}.`;
        const details = apiError.error?.details?.join(' · ');

        setError({
          code: 'EXTRACTION_FAILED',
          severity: response.status === 429 ? 'warning' : 'error',
          title:
            response.status === 429
              ? 'Rate limit reached'
              : response.status === 503
                ? 'API configuration required'
                : response.status === 400
                  ? 'Invalid generation request'
                  : 'Study pack generation failed',
          message,
          details,
        });
        return;
      }

      const result = parsedBody as GeneratedStudyPackResponse;
      const { savedPack, packs, storageError } = upsertSavedStudyPack(
        savedPacks,
        result
      );
      setSavedPacks(packs);
      setStorageWarning(storageError);
      setActivePackId(savedPack.id);
      setGeneratedResult(result);
      setGeneratedRangeKey(submittedRangeKey);
      setMasteredCardIndices([]);
      setRevisedSummaryIndices([]);
    } catch (caughtError) {
      if (caughtError instanceof DOMException && caughtError.name === 'AbortError') {
        return;
      }

      setError({
        code: 'EXTRACTION_FAILED',
        severity: 'error',
        title: 'Unable to reach generation endpoint',
        message:
          'We could not connect to POST /api/generate. Please verify the server is running and try again.',
      });
    } finally {
      if (generateAbortRef.current === controller) {
        generateAbortRef.current = null;
        setIsGenerating(false);
      }
    }
  };

  const handleToggleMasteredCard = (cardIndex: number) => {
    setMasteredCardIndices((prev) => {
      const next = prev.includes(cardIndex)
        ? prev.filter((idx) => idx !== cardIndex)
        : [...prev, cardIndex].sort((a, b) => a - b);

      if (activePackId) {
        setSavedPacks((currentPacks) =>
          updateSavedPackMastered(currentPacks, activePackId, next)
        );
      }
      return next;
    });
  };

  const handleToggleRevisedSummary = (pointIndex: number) => {
    setRevisedSummaryIndices((prev) => {
      const next = prev.includes(pointIndex)
        ? prev.filter((idx) => idx !== pointIndex)
        : [...prev, pointIndex].sort((a, b) => a - b);

      if (activePackId) {
        setSavedPacks((currentPacks) =>
          updateSavedPackRevised(currentPacks, activePackId, next)
        );
      }
      return next;
    });
  };

  const handleQuizComplete = (accuracyPercent: number) => {
    if (!activePackId) {
      return;
    }
    setSavedPacks((currentPacks) =>
      updateSavedPackQuizScore(currentPacks, activePackId, accuracyPercent)
    );
  };

  const handleImportJsonFile = async (file: File) => {
    setImportError(null);
    setImportSuccess(null);

    try {
      const rawText = await file.text();
      const validation = parseAndValidateImportedStudyPack(rawText);

      if (!validation.ok) {
        setImportError(validation.error);
        return;
      }

      const importedData = validation.data;
      const { savedPack, packs, storageError } = upsertSavedStudyPack(
        savedPacks,
        importedData
      );
      setSavedPacks(packs);
      setStorageWarning(storageError);
      setActivePackId(savedPack.id);
      setGeneratedResult(importedData);
      setGeneratedRangeKey(null);
      setMasteredCardIndices([]);
      setRevisedSummaryIndices([]);

      const displayName = (importedData.meta.fileName || file.name).replace(
        /\.(pdf|txt|md|json)$/i,
        ''
      );
      setImportSuccess(
        `Imported "${displayName}" into My Library. Click "Open Pack" to study it.`
      );
    } catch {
      setImportError('Could not read the selected file. Please try again with a valid .json export.');
    }
  };

  const handleOpenSavedPack = (packId: string) => {
    const target = savedPacks.find((pack) => pack.id === packId);
    if (!target) {
      return;
    }
    abortActiveGeneration();
    setError(null);
    setImportError(null);
    setImportSuccess(null);
    setActivePackId(target.id);
    setGeneratedResult(target.result);
    setGeneratedRangeKey(null);
    setMasteredCardIndices(target.masteredCardIndices ?? []);
    setRevisedSummaryIndices(target.revisedSummaryIndices ?? []);
    setActiveView('generator');
  };

  const handleDeleteSavedPack = (packId: string) => {
    setSavedPacks((current) => deleteSavedStudyPack(current, packId));
    if (activePackId === packId) {
      setActivePackId(null);
      setGeneratedResult(null);
      setGeneratedRangeKey(null);
      setMasteredCardIndices([]);
      setRevisedSummaryIndices([]);
    }
  };

  const handleResetWorkspace = () => {
    extractionRequestIdRef.current += 1;
    abortActiveGeneration();
    setDocument(null);
    setFromPage(1);
    setToPage(1);
    setPastedTitle('');
    setPastedText('');
    setError(null);
    setImportError(null);
    setImportSuccess(null);
    setProgress(null);
    setUploadStatus({ state: 'idle' });
    setIsExtracting(false);
    setPreparedPayload(null);
    setGeneratedResult(null);
    setGeneratedRangeKey(null);
    setActivePackId(null);
    setMasteredCardIndices([]);
    setRevisedSummaryIndices([]);
    setConfig(DEFAULT_STUDY_CONFIG);
    setActiveView('generator');
  };

  const hasActiveSession = Boolean(
    document || pastedText.trim() || generatedResult
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeView={activeView}
        savedPacksCount={savedPacks.length}
        hasActiveSession={hasActiveSession}
        isExtracting={isExtracting}
        onSelectView={setActiveView}
        onResetWorkspace={handleResetWorkspace}
      />

      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="max-w-6xl mx-auto">
          {activeView === 'generator' && (
            <div className="space-y-6">
              <div className="no-print space-y-1.5 max-w-2xl">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Study Notes to Quiz &amp; Flashcards
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Upload a text-based PDF or paste study notes directly to generate revision summaries, formulas, flashcards, timed MCQ quizzes, and exam Q&amp;A.
                </p>
              </div>

              {storageWarning && (
                <div
                  role="alert"
                  className="no-print rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                  {storageWarning}
                </div>
              )}

              {error && (
                <div className="no-print">
                  <ErrorBanner error={error} onDismiss={() => setError(null)} />
                </div>
              )}

              <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-6 min-w-0">
                  <PdfUploadZone
                    fileInputRef={fileInputRef}
                    inputMode={inputMode}
                    onChangeInputMode={setInputMode}
                    document={document}
                    isExtracting={isExtracting}
                    progress={progress}
                    onFileSelected={handleFileSelected}
                    onLoadSamplePdf={handleLoadSamplePdf}
                    pastedTitle={pastedTitle}
                    pastedText={pastedText}
                    onChangePastedTitle={setPastedTitle}
                    onChangePastedText={setPastedText}
                    onLoadSampleNote={handleLoadSampleNote}
                  />

                  {inputMode === 'pdf' && document && selectedRange && (
                    <DocumentStatsBar
                      document={document}
                      fromPage={fromPage}
                      toPage={toPage}
                      selectedRange={selectedRange}
                      uploadStatus={uploadStatus}
                      onChangePageRange={(nextFrom, nextTo) => {
                        setFromPage(nextFrom);
                        setToPage(nextTo);
                      }}
                      onOpenReader={() => setActiveView('reader')}
                    />
                  )}
                </div>

                <div className="lg:col-span-5 min-w-0">
                  <StudyConfigPanel
                    config={config}
                    onChangeConfig={setConfig}
                    canGenerate={canGenerate}
                    isExtracting={isExtracting}
                    isGenerating={isGenerating}
                    hasGeneratedResult={Boolean(generatedResult)}
                    isResultStale={isResultStale}
                    pageRangeError={
                      inputMode === 'pdf' &&
                      document &&
                      selectedRange &&
                      !selectedRange.isValid
                        ? selectedRange.validationMessage
                        : null
                    }
                    emptyHint={
                      inputMode === 'text'
                        ? 'Paste at least 100 characters of study notes (or try a sample) to generate your study pack.'
                        : 'Upload a valid text-based PDF (100+ characters) to generate your study pack.'
                    }
                    onGenerateStudyPack={handleGenerateStudyPack}
                  />
                </div>
              </div>

              {isGenerating && (
                <div className="no-print">
                  <StudyPackSkeleton
                    mcqCount={config.mcqCount}
                    flashcardCount={config.flashcardCount}
                  />
                </div>
              )}

              {!isGenerating && generatedResult && (
                <StudyPackResults
                  key={activePackId ?? generatedResult.meta.generatedAt}
                  result={generatedResult}
                  isStale={isResultStale}
                  masteredCardIndices={masteredCardIndices}
                  onToggleMasteredCard={handleToggleMasteredCard}
                  revisedSummaryIndices={revisedSummaryIndices}
                  onToggleRevisedSummary={handleToggleRevisedSummary}
                  onQuizComplete={handleQuizComplete}
                />
              )}
            </div>
          )}

          {activeView === 'library' && (
            <MyLibraryView
              packs={savedPacks}
              activePackId={activePackId}
              importError={importError}
              importSuccess={importSuccess}
              storageWarning={storageWarning}
              onDismissImportFeedback={() => {
                setImportError(null);
                setImportSuccess(null);
              }}
              onImportJsonFile={(file) => {
                void handleImportJsonFile(file);
              }}
              onOpenPack={handleOpenSavedPack}
              onDeletePack={handleDeleteSavedPack}
              onGoToGenerator={() => setActiveView('generator')}
            />
          )}

          {activeView === 'how-it-works' && (
            <HowItWorksView
              onGoToGenerator={() => setActiveView('generator')}
              onOpenApiSpec={() => setActiveView('contract')}
            />
          )}

          {activeView === 'reader' && (
            <ExtractedTextView
              document={document}
              onReturnToBuilder={() => setActiveView('generator')}
            />
          )}

          {activeView === 'contract' && (
            <ApiContractView
              preparedPayload={preparedPayload}
              isPayloadStale={isPayloadStale}
              onReturnToBuilder={() => setActiveView('generator')}
            />
          )}
        </div>
      </main>
    </div>
  );
}
