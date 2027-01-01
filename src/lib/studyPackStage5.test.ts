import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterSummarySections,
  formatStudyPackAsMarkdown,
  formatSummaryAsMarkdown,
} from './studyPackExport.ts';
import {
  loadSavedStudyPacks,
  SAVED_STUDY_PACKS_STORAGE_KEY,
  StorageLike,
  updateSavedPackRevised,
  upsertSavedStudyPack,
} from './studyPackStorage.ts';
import { GeneratedStudyPackResponse } from '../types/studyPack.ts';

function createMemoryStorage(): StorageLike {
  const data: Record<string, string> = {};
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

function makeRichResult(withFormulas: boolean): GeneratedStudyPackResponse {
  return {
    studyPack: {
      overview: 'Overview covering Newton laws and constant acceleration kinematics.',
      summary: [
        'Objects maintain velocity unless acted on by a net external force.',
        'Acceleration scales directly with net force and inversely with mass.',
        'Kinematic equations link displacement, velocity, acceleration, and time.',
      ],
      importantPoints: [
        {
          title: 'Inertia',
          detail: 'Resistance of a physical object to a change in velocity.',
          category: 'Definition',
        },
        {
          title: 'Unit Consistency',
          detail: 'Always convert mass to kg and distance to meters before calculating.',
          category: 'Exam Tip',
        },
      ],
      formulas: withFormulas
        ? [
            {
              name: "Newton's Second Law",
              expression: 'F_net = m * a',
              variables: 'F_net = net force (N), m = mass (kg), a = acceleration (m/s^2)',
              usage: 'Solve for force, mass, or acceleration under net external force.',
            },
          ]
        : [],
      flashcards: [{ question: 'What unit measures force?', answer: 'Newton (N)' }],
      mcqs: [
        {
          question: 'Which unit measures force?',
          options: ['Joule', 'Watt', 'Newton', 'Pascal'],
          correctIndex: 2,
          explanation: 'Force is measured in Newtons (kg*m/s^2).',
        },
      ],
    },
    meta: {
      model: 'gemini-helium',
      fileName: 'physics-ch1.pdf',
      difficulty: 'Medium',
      summaryMode: 'detailed',
      mcqCount: 1,
      flashcardCount: 1,
      generatedAt: '2027-01-01T00:00:00.000Z',
      textProcessing: {
        truncated: false,
        originalCharCount: 500,
        processedCharCount: 500,
        omittedCharCount: 0,
        maxAllowedChars: 25000,
        chunkCount: 1,
        strategy: 'full',
      },
    },
    warnings: [],
  };
}

test('filterSummarySections filters across summary points, important points, and formulas', () => {
  const rich = makeRichResult(true);

  const byFormula = filterSummarySections(rich.studyPack, 'F_net');
  assert.equal(byFormula.summaryItems.length, 0);
  assert.equal(byFormula.importantPoints.length, 0);
  assert.equal(byFormula.formulas.length, 1);
  assert.equal(byFormula.totalMatches, 1);

  const byCategory = filterSummarySections(rich.studyPack, 'exam tip');
  assert.equal(byCategory.importantPoints.length, 1);
  assert.equal(byCategory.importantPoints[0].title, 'Unit Consistency');

  const noMatch = filterSummarySections(rich.studyPack, 'mitochondria');
  assert.equal(noMatch.totalMatches, 0);
});

test('Markdown exports include overview, importantPoints, and formulas only when non-empty', () => {
  const withFormulas = makeRichResult(true);
  const summaryMd = formatSummaryAsMarkdown(withFormulas);
  assert.match(summaryMd, /## Overview/);
  assert.match(summaryMd, /## Important Highlights & Definitions/);
  assert.match(summaryMd, /\[Definition\] Inertia/);
  assert.match(summaryMd, /## Formula Sheet/);
  assert.match(summaryMd, /F_net = m \* a/);

  const fullMd = formatStudyPackAsMarkdown(withFormulas);
  assert.match(fullMd, /Detailed Notes/);
  assert.match(fullMd, /## Formula Sheet/);

  const withoutFormulas = makeRichResult(false);
  const theorySummaryMd = formatSummaryAsMarkdown(withoutFormulas);
  assert.match(theorySummaryMd, /## Overview/);
  assert.match(theorySummaryMd, /## Important Highlights & Definitions/);
  assert.equal(theorySummaryMd.includes('## Formula Sheet'), false);
});

test('Storage supports revisedSummaryIndices and safely loads legacy saved packs without Stage 5 fields', () => {
  const storage = createMemoryStorage();
  const legacyPack = [
    {
      id: 'legacy-1',
      savedAt: '2026-12-30T10:00:00.000Z',
      masteredCardIndices: [0],
      result: {
        studyPack: {
          summary: ['Legacy bullet 1', 'Legacy bullet 2'],
          flashcards: [{ question: 'Q', answer: 'A' }],
          mcqs: [
            {
              question: 'MCQ?',
              options: ['A', 'B', 'C', 'D'],
              correctIndex: 0,
              explanation: 'Because.',
            },
          ],
        },
        meta: {
          model: 'gemini-helium',
          fileName: 'legacy.pdf',
          difficulty: 'Easy',
          mcqCount: 1,
          flashcardCount: 1,
          generatedAt: '2026-12-30T10:00:00.000Z',
          textProcessing: {
            truncated: false,
            originalCharCount: 200,
            processedCharCount: 200,
            omittedCharCount: 0,
            maxAllowedChars: 25000,
            chunkCount: 1,
            strategy: 'full',
          },
        },
        warnings: [],
      },
    },
  ];
  storage.setItem(SAVED_STUDY_PACKS_STORAGE_KEY, JSON.stringify(legacyPack));

  const loaded = loadSavedStudyPacks(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].result.studyPack.formulas, undefined);

  // Safe filtering & Markdown export on legacy pack
  assert.equal(filterSummarySections(loaded[0].result.studyPack, '').totalMatches, 2);
  const legacyMd = formatSummaryAsMarkdown(loaded[0].result);
  assert.match(legacyMd, /Legacy bullet 1/);
  assert.equal(legacyMd.includes('## Formula Sheet'), false);

  // Updating revised checkboxes persists
  const added = upsertSavedStudyPack(loaded, makeRichResult(true), 'new-1', '2027-01-01T00:00:00.000Z', storage).packs;
  const updated = updateSavedPackRevised(added, 'new-1', [2, 0, 2], storage);
  assert.deepEqual(updated[0].revisedSummaryIndices, [0, 2]);
  assert.deepEqual(loadSavedStudyPacks(storage)[0].revisedSummaryIndices, [0, 2]);
});
