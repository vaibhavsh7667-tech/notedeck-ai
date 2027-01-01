interface StudyPackSkeletonProps {
  mcqCount: number;
  flashcardCount: number;
}

export function StudyPackSkeleton({
  mcqCount,
  flashcardCount,
}: StudyPackSkeletonProps) {
  return (
    <section
      aria-label="Generating study pack"
      aria-busy="true"
      data-testid="study-pack-skeleton"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-5 w-48 rounded bg-slate-200 animate-pulse" />
          <p className="text-xs text-slate-500">
            Generating summary bullets, {flashcardCount} flashcards, and {mcqCount} multiple-choice questions...
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          <div className="h-8 w-20 rounded-md bg-white animate-pulse" />
          <div className="h-8 w-24 rounded-md bg-slate-200/70 animate-pulse" />
          <div className="h-8 w-16 rounded-md bg-slate-200/70 animate-pulse" />
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Summary bullet skeletons */}
        <div className="space-y-3">
          <div className="h-4 w-32 rounded bg-slate-200 animate-pulse" />
          <div className="space-y-2.5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-start gap-3">
                <div className="mt-1.5 h-2 w-2 rounded-full bg-slate-200 shrink-0 animate-pulse" />
                <div className="flex-1 space-y-1.5">
                  <div
                    className={`h-3.5 rounded bg-slate-200 animate-pulse ${
                      index % 2 === 0 ? 'w-11/12' : 'w-4/5'
                    }`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Flashcard & MCQ skeletons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-5 border-t border-slate-200">
          {Array.from({ length: 2 }).map((_, index) => (
            <div
              key={index}
              className="rounded-lg border border-slate-200 p-5 space-y-3 bg-slate-50/50"
            >
              <div className="h-3 w-20 rounded bg-slate-200 animate-pulse" />
              <div className="h-4 w-5/6 rounded bg-slate-200 animate-pulse" />
              <div className="h-3.5 w-2/3 rounded bg-slate-200/80 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
