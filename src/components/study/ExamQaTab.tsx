import { useState } from 'react';
import { ChevronDown, ChevronUp, FileQuestion } from 'lucide-react';
import { ExamQuestionItem } from '../../types/studyPack';

interface ExamQaTabProps {
  questions: ExamQuestionItem[];
}

export function ExamQaTab({ questions }: ExamQaTabProps) {
  const [expandedIndices, setExpandedIndices] = useState<number[]>([]);

  const toggleQuestion = (index: number) => {
    setExpandedIndices((prev) =>
      prev.includes(index)
        ? prev.filter((item) => item !== index)
        : [...prev, index]
    );
  };

  const expandAll = () => {
    setExpandedIndices(questions.map((_, index) => index));
  };

  const collapseAll = () => {
    setExpandedIndices([]);
  };

  if (questions.length === 0) {
    return (
      <div
        role="tabpanel"
        aria-label="Exam Q&A"
        className="p-8 text-center space-y-2"
      >
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-slate-50 border border-slate-200 text-slate-400">
          <FileQuestion className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-slate-700">
          No Viva &amp; Exam Q&amp;A items in this study pack
        </p>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Regenerate this study pack to create 2-mark and 5-mark subjective exam questions with model answers and grading key points.
        </p>
      </div>
    );
  }

  return (
    <div role="tabpanel" aria-label="Exam Q&A" className="p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Subjective Viva &amp; Exam Questions
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            {questions.length} exam prompts · Try answering before revealing the model answer
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Collapse All
          </button>
        </div>
      </div>

      <div className="space-y-3" data-testid="exam-qa-list">
        {questions.map((item, index) => {
          const isOpen = expandedIndices.includes(index);
          const isFiveMarks = item.marks === '5 Marks';
          return (
            <article
              key={index}
              className="rounded-xl border border-slate-200 bg-white overflow-hidden"
            >
              <div className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono tabular-nums font-medium text-slate-500">
                      Q{index + 1}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold border rounded-md whitespace-nowrap ${
                        isFiveMarks
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          : 'bg-blue-50 text-blue-700 border-blue-200'
                      }`}
                    >
                      {item.marks}
                    </span>
                  </div>
                  <h4 className="text-sm sm:text-base font-medium text-slate-900 leading-snug">
                    {item.question}
                  </h4>
                </div>

                <button
                  type="button"
                  onClick={() => toggleQuestion(index)}
                  aria-expanded={isOpen}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 self-start focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {isOpen ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hide Model Answer</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Show Model Answer</span>
                    </>
                  )}
                </button>
              </div>

              {isOpen && (
                <div className="border-t border-slate-200 bg-slate-50/60 px-5 py-4 space-y-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                      Model Answer
                    </p>
                    <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                      {item.modelAnswer}
                    </p>
                  </div>

                  {item.keyPoints.length > 0 && (
                    <div className="space-y-1.5 pt-3 border-t border-slate-200">
                      <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                        Scoring Key Points
                      </p>
                      <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {item.keyPoints.map((point, pIndex) => (
                          <li key={pIndex}>{point}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
