import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { McqItem } from '../../types/studyPack';
import {
  calculateQuizBreakdown,
  formatAverageSeconds,
  formatElapsedSeconds,
} from '../../lib/studyPackExport';

type QuizViewMode = 'single' | 'full';

interface TimedQuizTabProps {
  mcqs: McqItem[];
  onQuizComplete?: (accuracyPercent: number) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function TimedQuizTab({ mcqs, onQuizComplete }: TimedQuizTabProps) {
  const reportedCompletionRef = useRef(false);
  const [activeMcqs, setActiveMcqs] = useState<McqItem[]>(mcqs);
  const [isRetryRound, setIsRetryRound] = useState(false);
  const [viewMode, setViewMode] = useState<QuizViewMode>('single');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Live timer state
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    setActiveMcqs(mcqs);
    setIsRetryRound(false);
    setSelectedAnswers({});
    setIsSubmitted(false);
    setCurrentQuestionIndex(0);
    setElapsedSeconds(0);
    setTimerRunning(false);
    reportedCompletionRef.current = false;
  }, [mcqs]);

  const breakdown = calculateQuizBreakdown(activeMcqs, selectedAnswers);
  const allAnswered = breakdown.answered === activeMcqs.length && activeMcqs.length > 0;
  const showFinalBreakdown = isSubmitted || allAnswered;

  useEffect(() => {
    if (!timerRunning || showFinalBreakdown) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [timerRunning, showFinalBreakdown]);

  useEffect(() => {
    if (showFinalBreakdown && timerRunning) {
      setTimerRunning(false);
    }
  }, [showFinalBreakdown, timerRunning]);

  useEffect(() => {
    if (
      showFinalBreakdown &&
      !isRetryRound &&
      breakdown.total > 0 &&
      !reportedCompletionRef.current
    ) {
      reportedCompletionRef.current = true;
      onQuizComplete?.(breakdown.accuracyPercent);
    }
  }, [
    showFinalBreakdown,
    isRetryRound,
    breakdown.total,
    breakdown.accuracyPercent,
    onQuizComplete,
  ]);

  const handleSelectOption = (questionIndex: number, optionIndex: number) => {
    if (!timerRunning && !showFinalBreakdown) {
      setTimerRunning(true);
    }
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionIndex]: optionIndex,
    }));
  };

  const handleToggleTimer = () => {
    if (showFinalBreakdown) {
      return;
    }
    setTimerRunning((prev) => !prev);
  };

  const handleFinishQuiz = () => {
    setIsSubmitted(true);
    setTimerRunning(false);
  };

  const handleResetQuiz = () => {
    setSelectedAnswers({});
    setIsSubmitted(false);
    setCurrentQuestionIndex(0);
    setElapsedSeconds(0);
    setTimerRunning(false);
    reportedCompletionRef.current = false;
  };

  const handleRetryWrongOnly = () => {
    const missedMcqs = breakdown.wrongQuestions
      .map((item) => activeMcqs[item.questionIndex])
      .filter((item): item is McqItem => Boolean(item));
    if (missedMcqs.length === 0) {
      return;
    }
    setActiveMcqs(missedMcqs);
    setIsRetryRound(true);
    setSelectedAnswers({});
    setIsSubmitted(false);
    setCurrentQuestionIndex(0);
    setElapsedSeconds(0);
    setTimerRunning(false);
    reportedCompletionRef.current = false;
  };

  const handlePracticeFullQuiz = () => {
    setActiveMcqs(mcqs);
    setIsRetryRound(false);
    setSelectedAnswers({});
    setIsSubmitted(false);
    setCurrentQuestionIndex(0);
    setElapsedSeconds(0);
    setTimerRunning(false);
    reportedCompletionRef.current = false;
  };

  const renderQuestionCard = (mcq: McqItem, qIndex: number) => {
    const selectedOption = selectedAnswers[qIndex];
    const isAnswered = selectedOption !== undefined;
    const isCorrect = selectedOption === mcq.correctIndex;

    return (
      <article key={qIndex} className="space-y-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 text-xs font-mono tabular-nums font-medium text-slate-500 shrink-0">
            Q{qIndex + 1}.
          </span>
          <h3 className="text-sm sm:text-base font-medium text-slate-900 leading-snug">
            {mcq.question}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:pl-7">
          {mcq.options.map((option, oIndex) => {
            const isThisSelected = selectedOption === oIndex;
            const isThisCorrect = mcq.correctIndex === oIndex;

            let optionClasses =
              'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50';

            if (isAnswered || isSubmitted) {
              if (isThisCorrect) {
                optionClasses =
                  'border-emerald-300 bg-emerald-50 text-emerald-950';
              } else if (isThisSelected && !isThisCorrect) {
                optionClasses = 'border-red-300 bg-red-50 text-red-950';
              } else {
                optionClasses =
                  'border-slate-200 bg-slate-50/40 text-slate-500';
              }
            }

            return (
              <button
                key={oIndex}
                type="button"
                onClick={() => handleSelectOption(qIndex, oIndex)}
                aria-pressed={isThisSelected}
                className={`px-3.5 py-2.5 rounded-lg border text-left text-sm flex items-start gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${optionClasses}`}
              >
                <span className="font-mono text-xs font-semibold shrink-0 mt-0.5">
                  {OPTION_LETTERS[oIndex]}.
                </span>
                <span className="flex-1 leading-snug">{option}</span>
                {(isAnswered || isSubmitted) && isThisCorrect && (
                  <CheckCircle2
                    className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5"
                    aria-label="Correct answer"
                  />
                )}
                {(isAnswered || isSubmitted) &&
                  isThisSelected &&
                  !isThisCorrect && (
                    <XCircle
                      className="h-4 w-4 text-red-600 shrink-0 mt-0.5"
                      aria-label="Incorrect selection"
                    />
                  )}
              </button>
            );
          })}
        </div>

        {(isAnswered || isSubmitted) && (
          <div
            className={`sm:ml-7 rounded-lg border px-4 py-3 text-xs leading-relaxed ${
              isCorrect
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            <span className="font-semibold">
              {isCorrect
                ? 'Correct: '
                : isAnswered
                  ? `Incorrect — Correct answer is ${OPTION_LETTERS[mcq.correctIndex]}: `
                  : `Unanswered — Correct answer is ${OPTION_LETTERS[mcq.correctIndex]}: `}
            </span>
            {mcq.explanation}
          </div>
        )}
      </article>
    );
  };

  const safeQuestionIndex = Math.min(
    currentQuestionIndex,
    Math.max(0, activeMcqs.length - 1)
  );
  const currentMcq = activeMcqs[safeQuestionIndex];

  return (
    <div role="tabpanel" aria-label="Timed MCQ Quiz" className="divide-y divide-slate-200">
      {/* Quiz Toolbar: mode switch, live timer, finish/reset */}
      <div className="px-6 py-4 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Quiz display mode"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          <button
            type="button"
            onClick={() => setViewMode('single')}
            aria-pressed={viewMode === 'single'}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              viewMode === 'single'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            One at a time
          </button>
          <button
            type="button"
            onClick={() => setViewMode('full')}
            aria-pressed={viewMode === 'full'}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              viewMode === 'full'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Full quiz
          </button>
        </div>

        {isRetryRound && (
          <div className="flex items-center gap-2 text-xs text-amber-800 font-medium">
            <span>
              Retry round · {activeMcqs.length}{' '}
              {activeMcqs.length === 1 ? 'missed question' : 'missed questions'}
            </span>
            <button
              type="button"
              onClick={handlePracticeFullQuiz}
              className="text-blue-600 hover:text-blue-700 underline underline-offset-2 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              Practice Full Quiz
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono tabular-nums text-slate-800"
            data-testid="quiz-timer"
          >
            <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>{formatElapsedSeconds(elapsedSeconds)}</span>
          </div>

          {!showFinalBreakdown && (
            <button
              type="button"
              onClick={handleToggleTimer}
              aria-label={timerRunning ? 'Pause timer' : 'Start timer'}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {timerRunning ? (
                <>
                  <Pause className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>{elapsedSeconds > 0 ? 'Resume' : 'Start timer'}</span>
                </>
              )}
            </button>
          )}

          {!showFinalBreakdown && breakdown.answered > 0 && (
            <button
              type="button"
              onClick={handleFinishQuiz}
              className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              Finish &amp; Grade
            </button>
          )}

          {(breakdown.answered > 0 || elapsedSeconds > 0 || isSubmitted) && (
            <button
              type="button"
              onClick={handleResetQuiz}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Reset Quiz</span>
            </button>
          )}
        </div>
      </div>

      {/* Final Score Breakdown */}
      {showFinalBreakdown && (
        <section
          aria-label="Quiz score breakdown"
          data-testid="quiz-score-breakdown"
          className="p-6 bg-slate-50/40 space-y-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Final Score Breakdown
            </h3>
            <p className="text-xs font-mono tabular-nums text-slate-500">
              Completed in {formatElapsedSeconds(elapsedSeconds)}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-white overflow-hidden">
            <div className="p-4">
              <p className="text-xs text-slate-500">Score</p>
              <p className="mt-1 text-xl font-semibold text-slate-900 font-mono tabular-nums">
                {breakdown.correct} / {breakdown.total}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Accuracy</p>
              <p
                data-testid="quiz-accuracy-percent"
                className="mt-1 text-xl font-semibold text-slate-900 font-mono tabular-nums"
              >
                {breakdown.accuracyPercent}%
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Total Time</p>
              <p
                data-testid="quiz-total-time"
                className="mt-1 text-xl font-semibold text-slate-900 font-mono tabular-nums"
              >
                {formatElapsedSeconds(elapsedSeconds)}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Avg / Question</p>
              <p
                data-testid="quiz-avg-time"
                className="mt-1 text-xl font-semibold text-slate-900 font-mono tabular-nums"
              >
                {formatAverageSeconds(elapsedSeconds, breakdown.total)}
              </p>
            </div>
            <div className="p-4 col-span-2 sm:col-span-1">
              <p className="text-xs text-slate-500">Wrong / Skipped</p>
              <p className="mt-1 text-xl font-semibold text-red-700 font-mono tabular-nums">
                {breakdown.wrong}
                {breakdown.unanswered > 0 ? ` / ${breakdown.unanswered}` : ''}
              </p>
            </div>
          </div>

          {breakdown.wrongQuestions.length > 0 ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="text-xs font-semibold text-slate-700">
                  Review Wrong Answers ({breakdown.wrongQuestions.length})
                </h4>
                <button
                  type="button"
                  onClick={handleRetryWrongOnly}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry Wrong Questions Only</span>
                </button>
              </div>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white overflow-hidden">
                {breakdown.wrongQuestions.map((item) => (
                  <div key={item.questionIndex} className="p-4 space-y-1.5 text-xs">
                    <p className="font-medium text-slate-900 text-sm">
                      Q{item.questionIndex + 1}. {item.question}
                    </p>
                    <p className="text-red-700">
                      Your answer:{' '}
                      <span className="font-medium">
                        {OPTION_LETTERS[item.selectedIndex]}. {item.selectedOption}
                      </span>
                    </p>
                    <p className="text-emerald-700">
                      Correct answer:{' '}
                      <span className="font-medium">
                        {OPTION_LETTERS[item.correctIndex]}. {item.correctOption}
                      </span>
                    </p>
                    <p className="text-slate-600 leading-relaxed pt-0.5">
                      {item.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            breakdown.unanswered === 0 && (
              <p className="text-xs font-medium text-emerald-700">
                Perfect score — every question answered correctly.
              </p>
            )
          )}
        </section>
      )}

      {/* Question Display */}
      {viewMode === 'single' && currentMcq ? (
        <div className="p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 text-xs font-mono tabular-nums text-slate-500">
            <span>
              Question {safeQuestionIndex + 1} of {activeMcqs.length}
            </span>
            <span>
              Answered {breakdown.answered} / {activeMcqs.length}
            </span>
          </div>

          {renderQuestionCard(currentMcq, safeQuestionIndex)}

          <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setCurrentQuestionIndex((i) => Math.max(0, i - 1))}
              disabled={safeQuestionIndex === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setCurrentQuestionIndex((i) => Math.min(activeMcqs.length - 1, i + 1))
              }
              disabled={safeQuestionIndex >= activeMcqs.length - 1}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <span>Next Question</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {activeMcqs.map((mcq, qIndex) => (
            <div key={qIndex} className="p-6">
              {renderQuestionCard(mcq, qIndex)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
