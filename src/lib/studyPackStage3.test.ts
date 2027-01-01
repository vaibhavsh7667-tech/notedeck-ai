import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExportFilename,
  calculateQuizBreakdown,
  formatElapsedSeconds,
  formatStudyPackAsJson,
  formatStudyPackAsMarkdown,
  formatSummaryAsMarkdown,
} from './studyPackExport';
import {
  deleteSavedStudyPack,
  loadSavedStudyPacks,
  MAX_SAVED_STUDY_PACKS,
  SAVED_STUDY_PACKS_STORAGE_KEY,
  StorageLike,
  updateSavedPackMastered,
  upsertSavedStudyPack,
} from './studyPackStorage';
import { GeneratedStudyPackResponse } from '../types/studyPack';

function createMemoryStorage(): StorageLike & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

function makeSampleResult(fileName: string, stamp: string): GeneratedStudyPackResponse {
  return {
    studyPack: {
      summary: [
        'Point one about cellular respiration.',
        'Point two about glycolysis.',
        'Point three about pyruvate oxidation.',
        'Point four about the citric acid cycle.',
        'Point five about ATP synthase.',
      ],
      flashcards: [
        { question: 'Where does glycolysis occur?', answer: 'Cytosol' },
        { question: 'Final electron acceptor?', answer: 'Oxygen' },
      ],
      mcqs: [
        {
          question: 'Net ATP yield from glycolysis?',
          options: ['1 ATP', '2 ATP', '4 ATP', '32 ATP'],
          correctIndex: 1,
          explanation: 'Glycolysis invests 2 ATP and makes 4 ATP, netting 2 ATP.',
        },
        {
          question: 'Which organelle hosts oxidative phosphorylation?',
          options: ['Nucleus', 'Golgi', 'Mitochondria', 'Ribosome'],
          correctIndex: 2,
          explanation: 'Oxidative phosphorylation occurs on the inner mitochondrial membrane.',
        },
      ],
    },
    meta: {
      model: 'gemini-helium',
      fileName,
      difficulty: 'Medium',
      mcqCount: 2,
      flashcardCount: 2,
      generatedAt: stamp,
      textProcessing: {
        truncated: false,
        originalCharCount: 400,
        processedCharCount: 400,
        omittedCharCount: 0,
        maxAllowedChars: 25000,
        chunkCount: 1,
        strategy: 'full',
      },
    },
    warnings: [],
  };
}

test('Markdown and JSON export formatters produce clean structured output and safe filenames', () => {
  const result = makeSampleResult('BIO 204 Lecture Notes.pdf', '2026-12-31T12:00:00.000Z');

  assert.equal(
    buildExportFilename(result.meta.fileName, 'md'),
    'bio-204-lecture-notes-study-pack.md'
  );
  assert.equal(
    buildExportFilename(result.meta.fileName, 'json'),
    'bio-204-lecture-notes-study-pack.json'
  );

  const summaryMd = formatSummaryAsMarkdown(result);
  assert.ok(summaryMd.includes('# Key Summary — BIO 204 Lecture Notes'));
  assert.ok(summaryMd.includes('- Point one about cellular respiration.'));

  const fullMd = formatStudyPackAsMarkdown(result);
  assert.ok(fullMd.includes('## Key Summary'));
  assert.ok(fullMd.includes('## Flashcards'));
  assert.ok(fullMd.includes('## Multiple-Choice Quiz'));
  assert.ok(fullMd.includes('**Correct Answer:** B'));

  const json = formatStudyPackAsJson(result);
  assert.deepEqual(JSON.parse(json).meta.fileName, 'BIO 204 Lecture Notes.pdf');
});

test('formatElapsedSeconds and calculateQuizBreakdown report timer and wrong answers accurately', () => {
  assert.equal(formatElapsedSeconds(0), '00:00');
  assert.equal(formatElapsedSeconds(65), '01:05');
  assert.equal(formatElapsedSeconds(612), '10:12');

  const result = makeSampleResult('bio.pdf', '2026-12-31T12:00:00.000Z');
  const breakdown = calculateQuizBreakdown(result.studyPack.mcqs, {
    0: 0, // wrong (correct is 1)
    1: 2, // correct
  });

  assert.equal(breakdown.total, 2);
  assert.equal(breakdown.answered, 2);
  assert.equal(breakdown.correct, 1);
  assert.equal(breakdown.wrong, 1);
  assert.equal(breakdown.unanswered, 0);
  assert.equal(breakdown.accuracyPercent, 50);
  assert.equal(breakdown.wrongQuestions.length, 1);
  assert.equal(breakdown.wrongQuestions[0].correctIndex, 1);
  assert.ok(breakdown.wrongQuestions[0].explanation.includes('netting 2 ATP'));
});

test('saved study packs storage caps at 15 newest, tracks mastered cards, deletes, and handles corrupt data', () => {
  const storage = createMemoryStorage();

  // Corrupted JSON recovers cleanly
  storage.setItem(SAVED_STUDY_PACKS_STORAGE_KEY, '{broken');
  assert.deepEqual(loadSavedStudyPacks(storage), []);

  let packs = loadSavedStudyPacks(storage);
  for (let i = 1; i <= 17; i++) {
    const minute = String(i).padStart(2, '0');
    const res = makeSampleResult(`lecture-${i}.pdf`, `2026-12-31T12:${minute}:00.000Z`);
    packs = upsertSavedStudyPack(packs, res, `pack-${i}`, res.meta.generatedAt, storage).packs;
  }

  assert.equal(MAX_SAVED_STUDY_PACKS, 15);
  assert.equal(packs.length, MAX_SAVED_STUDY_PACKS);
  assert.equal(packs[0].id, 'pack-17');
  assert.equal(packs[14].id, 'pack-3');

  // Persisted reload matches
  const reloaded = loadSavedStudyPacks(storage);
  assert.equal(reloaded.length, 15);
  assert.equal(reloaded[0].id, 'pack-17');

  // Mastered cards update persists
  const withMastered = updateSavedPackMastered(reloaded, 'pack-17', [1, 0, 1], storage);
  assert.deepEqual(loadSavedStudyPacks(storage)[0].masteredCardIndices, [0, 1]);
  assert.deepEqual(withMastered[0].masteredCardIndices, [0, 1]);

  // Delete removes targeted pack
  const afterDelete = deleteSavedStudyPack(withMastered, 'pack-17', storage);
  assert.equal(afterDelete.length, 14);
  assert.equal(afterDelete.some((p) => p.id === 'pack-17'), false);
  assert.equal(loadSavedStudyPacks(storage).length, 14);
});
