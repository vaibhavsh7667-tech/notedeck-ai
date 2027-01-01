import { GeneratedStudyPackResponse } from '../types/studyPack';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function sanitizeExportBaseName(fileName: string | null): string {
  const raw = (fileName || 'study-notes').replace(/\.pdf$/i, '').trim();
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'study-notes';
}

export function buildExportFilename(
  fileName: string | null,
  extension: 'md' | 'json' | 'csv'
): string {
  return `${sanitizeExportBaseName(fileName)}-study-pack.${extension}`;
}

export interface FilteredSummarySections {
  query: string;
  summaryItems: Array<{ index: number; text: string }>;
  importantPoints: Array<{
    index: number;
    title: string;
    detail: string;
    category: 'Definition' | 'Key Rule' | 'Exam Tip' | 'Fact';
  }>;
  formulas: Array<{
    index: number;
    name: string;
    expression: string;
    variables: string;
    usage: string;
  }>;
  totalMatches: number;
}

export function filterSummarySections(
  studyPack: GeneratedStudyPackResponse['studyPack'],
  rawQuery: string
): FilteredSummarySections {
  const query = rawQuery.trim().toLowerCase();
  const summary = studyPack.summary ?? [];
  const importantPoints = studyPack.importantPoints ?? [];
  const formulas = studyPack.formulas ?? [];

  const summaryItems = summary
    .map((text, index) => ({ index, text }))
    .filter((item) => !query || item.text.toLowerCase().includes(query));

  const filteredImportant = importantPoints
    .map((item, index) => ({ ...item, index }))
    .filter(
      (item) =>
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.detail.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query)
    );

  const filteredFormulas = formulas
    .map((item, index) => ({ ...item, index }))
    .filter(
      (item) =>
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.expression.toLowerCase().includes(query) ||
        item.variables.toLowerCase().includes(query) ||
        item.usage.toLowerCase().includes(query)
    );

  return {
    query,
    summaryItems,
    importantPoints: filteredImportant,
    formulas: filteredFormulas,
    totalMatches:
      summaryItems.length + filteredImportant.length + filteredFormulas.length,
  };
}

export function formatSummaryAsMarkdown(
  result: GeneratedStudyPackResponse
): string {
  const { studyPack, meta } = result;
  const title = meta.fileName
    ? meta.fileName.replace(/\.pdf$/i, '')
    : 'Study Notes';
  const generatedDate = meta.generatedAt.slice(0, 10);
  const overview = (studyPack.overview ?? '').trim();
  const summary = studyPack.summary ?? [];
  const importantPoints = studyPack.importantPoints ?? [];
  const formulas = studyPack.formulas ?? [];

  const lines: string[] = [
    `# Key Summary — ${title}`,
    '',
    `Difficulty: ${meta.difficulty} | Style: ${
      meta.summaryMode === 'detailed' ? 'Detailed Notes' : 'Quick Revision'
    } | Generated: ${generatedDate} | ${summary.length} key points`,
  ];

  if (overview) {
    lines.push('', '## Overview', '', overview);
  }

  lines.push('', '## Key Summary Points', '');
  summary.forEach((point) => {
    lines.push(`- ${point}`);
  });

  if (importantPoints.length > 0) {
    lines.push('', '## Important Highlights & Definitions', '');
    importantPoints.forEach((item) => {
      lines.push(`- **[${item.category}] ${item.title}:** ${item.detail}`);
    });
  }

  if (formulas.length > 0) {
    lines.push('', '## Formula Sheet', '');
    formulas.forEach((formula) => {
      lines.push(`### ${formula.name}`);
      lines.push(`\`\`\`text`);
      lines.push(formula.expression);
      lines.push(`\`\`\``);
      lines.push(`- **Variables:** ${formula.variables}`);
      lines.push(`- **Usage:** ${formula.usage}`);
      lines.push('');
    });
  }

  return lines.join('\n').trimEnd() + '\n';
}

export function formatStudyPackAsMarkdown(
  result: GeneratedStudyPackResponse
): string {
  const { studyPack, meta, warnings } = result;
  const title = meta.fileName
    ? meta.fileName.replace(/\.pdf$/i, '')
    : 'Study Notes';
  const generatedDate = meta.generatedAt.slice(0, 10);
  const overview = (studyPack.overview ?? '').trim();
  const summary = studyPack.summary ?? [];
  const importantPoints = studyPack.importantPoints ?? [];
  const formulas = studyPack.formulas ?? [];
  const examQuestions = studyPack.examQuestions ?? [];
  const flashcards = studyPack.flashcards ?? [];
  const mcqs = studyPack.mcqs ?? [];

  const lines: string[] = [
    `# Study Pack: ${title}`,
    '',
    `- **Difficulty:** ${meta.difficulty}`,
    `- **Summary Style:** ${
      meta.summaryMode === 'detailed' ? 'Detailed Notes' : 'Quick Revision'
    }`,
    `- **Generated:** ${generatedDate}`,
    `- **Summary Points:** ${summary.length}`,
    `- **Important Highlights:** ${importantPoints.length}`,
    `- **Formulas:** ${formulas.length}`,
    `- **Exam Q&A:** ${examQuestions.length}`,
    `- **Flashcards:** ${flashcards.length}`,
    `- **Multiple-Choice Questions:** ${mcqs.length}`,
  ];

  if (warnings.length > 0) {
    lines.push('', '> **Note:** ' + warnings.join(' '));
  }

  if (overview) {
    lines.push('', '## Overview', '', overview);
  }

  lines.push('', '## Key Summary', '');
  summary.forEach((point) => {
    lines.push(`- ${point}`);
  });

  if (importantPoints.length > 0) {
    lines.push('', '## Important Highlights & Definitions', '');
    importantPoints.forEach((item) => {
      lines.push(`- **[${item.category}] ${item.title}:** ${item.detail}`);
    });
  }

  if (formulas.length > 0) {
    lines.push('', '## Formula Sheet', '');
    formulas.forEach((formula) => {
      lines.push(`### ${formula.name}`);
      lines.push('```text');
      lines.push(formula.expression);
      lines.push('```');
      lines.push(`- **Variables:** ${formula.variables}`);
      lines.push(`- **Usage:** ${formula.usage}`);
      lines.push('');
    });
  }

  if (examQuestions.length > 0) {
    lines.push('', '## Viva & Exam Q&A', '');
    examQuestions.forEach((item, index) => {
      lines.push(`### Q${index + 1} (${item.marks})`);
      lines.push(item.question);
      lines.push('');
      lines.push(`**Model Answer:** ${item.modelAnswer}`);
      lines.push('');
      lines.push('**Key Points:**');
      item.keyPoints.forEach((point) => {
        lines.push(`- ${point}`);
      });
      lines.push('');
    });
  }

  lines.push('', '## Flashcards', '');
  flashcards.forEach((card, index) => {
    lines.push(`### Card ${index + 1}`);
    lines.push(`**Q:** ${card.question}`);
    lines.push(`**A:** ${card.answer}`);
    lines.push('');
  });

  lines.push('## Multiple-Choice Quiz', '');
  mcqs.forEach((mcq, index) => {
    const answerLetter = OPTION_LETTERS[mcq.correctIndex] ?? 'A';
    lines.push(`### Question ${index + 1}`);
    lines.push(mcq.question);
    lines.push('');
    mcq.options.forEach((option, optionIndex) => {
      const letter = OPTION_LETTERS[optionIndex] ?? String(optionIndex + 1);
      lines.push(`- **${letter}.** ${option}`);
    });
    lines.push('');
    lines.push(`**Correct Answer:** ${answerLetter}`);
    lines.push(`**Explanation:** ${mcq.explanation}`);
    lines.push('');
  });

  return lines.join('\n').trimEnd() + '\n';
}

export function formatStudyPackAsJson(
  result: GeneratedStudyPackResponse
): string {
  return JSON.stringify(result, null, 2);
}

/**
 * Escapes a single CSV field using RFC 4180 double-quote rules so embedded commas,
 * quotes, and line breaks import cleanly into Anki without splitting columns.
 */
export function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r\n?/g, '\n');
  const escaped = normalized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function formatFlashcardsAsAnkiCsv(
  flashcards: GeneratedStudyPackResponse['studyPack']['flashcards']
): string {
  const rows = flashcards.map(
    (card) => `${escapeCsvCell(card.question)},${escapeCsvCell(card.answer)}`
  );
  return rows.join('\r\n') + (rows.length > 0 ? '\r\n' : '');
}

export function formatElapsedSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatAverageSeconds(
  totalSeconds: number,
  questionCount: number
): string {
  if (!Number.isFinite(totalSeconds) || questionCount <= 0) {
    return '0.0s';
  }
  const avg = Math.max(0, totalSeconds) / questionCount;
  return `${avg.toFixed(1)}s`;
}

export interface QuizScoreBreakdown {
  total: number;
  answered: number;
  correct: number;
  wrong: number;
  unanswered: number;
  accuracyPercent: number;
  wrongQuestions: Array<{
    questionIndex: number;
    question: string;
    selectedIndex: number;
    selectedOption: string;
    correctIndex: number;
    correctOption: string;
    explanation: string;
  }>;
}

export function calculateQuizBreakdown(
  mcqs: GeneratedStudyPackResponse['studyPack']['mcqs'],
  selectedAnswers: Record<number, number>
): QuizScoreBreakdown {
  const total = mcqs.length;
  let answered = 0;
  let correct = 0;
  const wrongQuestions: QuizScoreBreakdown['wrongQuestions'] = [];

  mcqs.forEach((mcq, questionIndex) => {
    const selectedIndex = selectedAnswers[questionIndex];
    if (selectedIndex === undefined) {
      return;
    }
    answered += 1;
    if (selectedIndex === mcq.correctIndex) {
      correct += 1;
    } else {
      wrongQuestions.push({
        questionIndex,
        question: mcq.question,
        selectedIndex,
        selectedOption: mcq.options[selectedIndex] ?? '',
        correctIndex: mcq.correctIndex,
        correctOption: mcq.options[mcq.correctIndex] ?? '',
        explanation: mcq.explanation,
      });
    }
  });

  const wrong = wrongQuestions.length;
  const unanswered = Math.max(0, total - answered);
  const accuracyPercent = total > 0 ? Math.round((correct / total) * 100) : 0;

  return {
    total,
    answered,
    correct,
    wrong,
    unanswered,
    accuracyPercent,
    wrongQuestions,
  };
}
