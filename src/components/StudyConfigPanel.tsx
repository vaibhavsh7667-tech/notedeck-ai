import { ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import {
  DIFFICULTY_OPTIONS,
  Difficulty,
  FLASHCARD_COUNT_OPTIONS,
  FlashcardCount,
  MCQ_COUNT_OPTIONS,
  McqCount,
  StudyPackConfig,
  SUMMARY_MODE_OPTIONS,
  SummaryMode,
} from '../types/studyPack';

interface StudyConfigPanelProps {
  config: StudyPackConfig;
  onChangeConfig: (next: StudyPackConfig) => void;
  canGenerate: boolean;
  isExtracting: boolean;
  isGenerating: boolean;
  hasGeneratedResult: boolean;
  isResultStale: boolean;
  pageRangeError?: string | null;
  emptyHint?: string;
  onGenerateStudyPack: () => void;
}

export function StudyConfigPanel({
  config,
  onChangeConfig,
  canGenerate,
  isExtracting,
  isGenerating,
  hasGeneratedResult,
  isResultStale,
  pageRangeError,
  emptyHint,
  onGenerateStudyPack,
}: StudyConfigPanelProps) {
  const activeDifficulty =
    DIFFICULTY_OPTIONS.find((item) => item.value === config.difficulty) ??
    DIFFICULTY_OPTIONS[1];

  const activeSummaryMode =
    SUMMARY_MODE_OPTIONS.find((item) => item.value === config.summaryMode) ??
    SUMMARY_MODE_OPTIONS[0];

  const handleDifficultyChange = (difficulty: Difficulty) => {
    onChangeConfig({ ...config, difficulty });
  };

  const handleSummaryModeChange = (summaryMode: SummaryMode) => {
    onChangeConfig({ ...config, summaryMode });
  };

  const handleMcqChange = (mcqCount: McqCount) => {
    onChangeConfig({ ...config, mcqCount });
  };

  const handleFlashcardChange = (flashcardCount: FlashcardCount) => {
    onChangeConfig({ ...config, flashcardCount });
  };

  const isDisabled = !canGenerate || isExtracting || isGenerating;

  return (
    <section
      aria-label="Study pack configuration"
      className="no-print bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
    >
      <div className="space-y-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Study Pack Configuration
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure parameters sent to <span className="font-mono text-slate-700">POST /api/generate</span>
          </p>
        </div>

        {/* Difficulty selector */}
        <fieldset className="space-y-2.5" disabled={isGenerating}>
          <legend className="text-xs font-medium text-slate-700">
            Difficulty Level
          </legend>
          <div
            role="radiogroup"
            aria-label="Difficulty level"
            className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg"
          >
            {DIFFICULTY_OPTIONS.map((option) => {
              const selected = config.difficulty === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isGenerating}
                  onClick={() => handleDifficultyChange(option.value)}
                  className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    selected
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.value}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            {activeDifficulty.description}
          </p>
        </fieldset>

        {/* Summary Style selector */}
        <fieldset className="space-y-2.5 pt-5 border-t border-slate-200" disabled={isGenerating}>
          <legend className="text-xs font-medium text-slate-700">
            Summary Style
          </legend>
          <div
            role="radiogroup"
            aria-label="Summary style"
            className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg"
          >
            {SUMMARY_MODE_OPTIONS.map((option) => {
              const selected = config.summaryMode === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isGenerating}
                  onClick={() => handleSummaryModeChange(option.value)}
                  className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    selected
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            {activeSummaryMode.description}
          </p>
        </fieldset>

        {/* Number of MCQs */}
        <fieldset className="space-y-2.5 pt-5 border-t border-slate-200" disabled={isGenerating}>
          <div className="flex items-baseline justify-between gap-2">
            <legend className="text-xs font-medium text-slate-700">
              Number of MCQs
            </legend>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {config.mcqCount} questions
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label="Number of MCQs"
            className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg"
          >
            {MCQ_COUNT_OPTIONS.map((count) => {
              const selected = config.mcqCount === count;
              return (
                <button
                  key={count}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`${count} MCQs`}
                  disabled={isGenerating}
                  onClick={() => handleMcqChange(count)}
                  className={`py-2 px-3 text-sm font-medium font-mono tabular-nums rounded-md transition-colors whitespace-nowrap disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    selected
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {count}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Number of Flashcards */}
        <fieldset className="space-y-2.5 pt-5 border-t border-slate-200" disabled={isGenerating}>
          <div className="flex items-baseline justify-between gap-2">
            <legend className="text-xs font-medium text-slate-700">
              Number of Flashcards
            </legend>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {config.flashcardCount} cards
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label="Number of Flashcards"
            className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg"
          >
            {FLASHCARD_COUNT_OPTIONS.map((count) => {
              const selected = config.flashcardCount === count;
              return (
                <button
                  key={count}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`${count} Flashcards`}
                  disabled={isGenerating}
                  onClick={() => handleFlashcardChange(count)}
                  className={`py-2 px-3 text-sm font-medium font-mono tabular-nums rounded-md transition-colors whitespace-nowrap disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    selected
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {count}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>

      {/* Summary and Primary CTA */}
      <div className="mt-6 pt-5 border-t border-slate-200 space-y-3.5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>Selected pack</span>
          <span className="font-mono tabular-nums text-slate-800 text-right">
            {config.difficulty} · {config.summaryMode === 'detailed' ? 'Detailed' : 'Quick'} · {config.mcqCount} MCQs · {config.flashcardCount} Cards
          </span>
        </div>

        <button
          type="button"
          onClick={onGenerateStudyPack}
          disabled={isDisabled}
          className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
            isGenerating
              ? 'bg-blue-600/90 text-white cursor-wait'
              : 'text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed'
          }`}
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Generating Study Pack...</span>
            </>
          ) : (
            <>
              <span>
                {hasGeneratedResult && isResultStale
                  ? 'Regenerate Study Pack'
                  : 'Generate Study Pack'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>

        {!canGenerate ? (
          <p className={`text-xs text-center ${pageRangeError ? 'text-amber-700 font-medium' : 'text-slate-500'}`}>
            {pageRangeError ??
              emptyHint ??
              'Upload a valid text-based PDF (100+ characters) to generate your study pack.'}
          </p>
        ) : isGenerating ? (
          <p className="text-xs text-slate-500 text-center">
            Calling <span className="font-mono">POST /api/generate</span> and validating the structured output.
          </p>
        ) : hasGeneratedResult && !isResultStale ? (
          <p className="flex items-center justify-center gap-1.5 text-xs text-emerald-700 font-medium">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Study pack generated below</span>
          </p>
        ) : hasGeneratedResult && isResultStale ? (
          <p className="text-xs text-amber-700 text-center">
            Settings changed. Regenerate to update your summary, flashcards, and quiz.
          </p>
        ) : (
          <p className="text-xs text-slate-500 text-center">
            Generates summary bullets, flashcards, and MCQs via <span className="font-mono">POST /api/generate</span>.
          </p>
        )}
      </div>
    </section>
  );
}
