import { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCw,
} from 'lucide-react';
import { FlashcardItem } from '../../types/studyPack';

interface FlashcardsTabProps {
  cards: FlashcardItem[];
  masteredIndices: number[];
  onToggleMastered: (cardIndex: number) => void;
}

export function FlashcardsTab({
  cards,
  masteredIndices,
  onToggleMastered,
}: FlashcardsTabProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const safeIndex = Math.min(activeIndex, Math.max(0, cards.length - 1));
  const currentCard = cards[safeIndex];
  const masteredSet = new Set(masteredIndices);
  const masteredCount = cards.reduce(
    (count, _card, index) => (masteredSet.has(index) ? count + 1 : count),
    0
  );
  const masteredPercent =
    cards.length > 0 ? Math.round((masteredCount / cards.length) * 100) : 0;
  const isCurrentMastered = masteredSet.has(safeIndex);

  const goToIndex = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(cards.length - 1, nextIndex));
    setActiveIndex(clamped);
    setIsFlipped(false);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      if (
        tagName === 'input' ||
        tagName === 'textarea' ||
        tagName === 'select' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setActiveIndex((prev) => Math.min(cards.length - 1, prev + 1));
        setIsFlipped(false);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setActiveIndex((prev) => Math.max(0, prev - 1));
        setIsFlipped(false);
      } else if (
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown' ||
        (event.key === ' ' && tagName !== 'button' && tagName !== 'a')
      ) {
        event.preventDefault();
        setIsFlipped((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cards.length]);

  if (!currentCard) {
    return null;
  }

  return (
    <div role="tabpanel" aria-label="Flashcards" className="p-6 space-y-5">
      {/* Progress bar & counter */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600">
            <span data-testid="flashcard-position">
              Card {safeIndex + 1} of {cards.length}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span
              data-testid="flashcard-mastered-count"
              className="font-medium text-emerald-700"
            >
              {masteredCount} of {cards.length} mastered ({masteredPercent}%)
            </span>
          </div>

          <p className="hidden sm:block text-xs text-slate-400">
            Keyboard: Left / Right to switch · Space or Up/Down to flip
          </p>
        </div>

        <div
          role="progressbar"
          aria-valuenow={masteredPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Flashcard mastery progress"
          className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden"
        >
          <div
            className="h-full bg-emerald-600 origin-left"
            style={{ width: `${masteredPercent}%` }}
          />
        </div>
      </div>

      {/* Flip Card */}
      <button
        type="button"
        data-testid="flashcard-surface"
        onClick={() => setIsFlipped((prev) => !prev)}
        aria-label={isFlipped ? 'Show flashcard question' : 'Show flashcard answer'}
        className={`w-full min-h-52 rounded-xl border p-8 text-center flex flex-col items-center justify-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          isFlipped
            ? 'border-blue-200 bg-blue-50/40'
            : 'border-slate-200 bg-slate-50/70 hover:bg-slate-50'
        }`}
      >
        <span className="text-xs font-medium text-slate-500">
          {isFlipped ? 'Answer' : 'Question'}
          {isCurrentMastered ? ' · Mastered' : ''}
        </span>
        <p className="text-base sm:text-lg font-medium text-slate-900 max-w-2xl leading-relaxed">
          {isFlipped ? currentCard.answer : currentCard.question}
        </p>
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 pt-1">
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Click to flip</span>
        </span>
      </button>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goToIndex(safeIndex - 1)}
            disabled={safeIndex === 0}
            aria-label="Previous flashcard"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <button
            type="button"
            onClick={() => goToIndex(safeIndex + 1)}
            disabled={safeIndex >= cards.length - 1}
            aria-label="Next flashcard"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onToggleMastered(safeIndex)}
          aria-pressed={isCurrentMastered}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
            isCurrentMastered
              ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isCurrentMastered ? 'Mastered' : 'Mark as Mastered'}</span>
        </button>
      </div>

      {/* Compact card list */}
      <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
        {cards.map((card, index) => {
          const isSelected = index === safeIndex;
          const isMastered = masteredSet.has(index);
          return (
            <button
              key={index}
              type="button"
              onClick={() => goToIndex(index)}
              className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                isSelected
                  ? 'bg-blue-50/60 text-blue-900'
                  : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="text-sm truncate">{card.question}</span>
              <span className="flex items-center gap-2 text-xs font-mono tabular-nums shrink-0">
                {isMastered && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-sans font-medium">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    <span>Mastered</span>
                  </span>
                )}
                <span className="text-slate-400">#{index + 1}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
