import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_NOTE_PRESETS } from './sampleNotes';
import { formatStudyPackAsMarkdown } from './studyPackExport';
import {
  loadSavedStudyPacks,
  MAX_IMPORT_JSON_BYTES,
  MAX_SAVED_STUDY_PACKS,
  parseAndValidateImportedStudyPack,
  persistPacksSafely,
  StorageLike,
  updateSavedPackQuizScore,
  upsertSavedStudyPack,
} from './studyPackStorage';
import { GeneratedStudyPackResponse } from '../types/studyPack';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

function makeStage6Result(): GeneratedStudyPackResponse {
  return {
    studyPack: {
      overview: 'Overview of kinematics and Ohm law revision notes.',
      summary: ['Velocity increases linearly with constant acceleration.'],
      importantPoints: [
        {
          title: 'Ohm Law',
          detail: 'Voltage equals current multiplied by resistance.',
          category: 'Key Rule',
        },
      ],
      formulas: [
        {
          name: 'Ohm Law',
          expression: 'V = I * R',
          variables: 'V = voltage, I = current, R = resistance',
          usage: 'Relates voltage, current, and resistance in ohmic conductors.',
        },
      ],
      examQuestions: [
        {
          question: 'State Ohm law and define each variable.',
          marks: '2 Marks',
          modelAnswer: 'For an ohmic conductor at constant temperature, V = I * R.',
          keyPoints: ['Constant temperature condition', 'V = voltage, I = current, R = resistance'],
        },
        {
          question: 'Compare series and parallel resistor connections.',
          marks: '5 Marks',
          modelAnswer: 'Series resistors share current while parallel resistors share voltage.',
          keyPoints: ['Same current in series', 'Same voltage in parallel'],
        },
        {
          question: 'When should you use the time-independent kinematic equation?',
          marks: '2 Marks',
          modelAnswer: 'Use v^2 = v_0^2 + 2a(x - x_0) when elapsed time is unknown.',
          keyPoints: ['Time is unknown', 'Constant acceleration required'],
        },
      ],
      flashcards: [
        { question: 'Unit of force?', answer: 'Newton (N)' },
      ],
      mcqs: [
        {
          question: 'Which equation computes electric power?',
          options: ['P = V / I', 'P = V * I', 'P = R / I', 'P = I / V'],
          correctIndex: 1,
          explanation: 'Electric power equals voltage multiplied by current.',
        },
      ],
    },
    meta: {
      model: 'gemini-helium',
      fileName: 'physics-kinematics-ohms-law.txt',
      difficulty: 'Medium',
      summaryMode: 'quick',
      mcqCount: 1,
      flashcardCount: 1,
      generatedAt: '2027-01-01T00:00:00.000Z',
      textProcessing: {
        truncated: false,
        originalCharCount: 1500,
        processedCharCount: 1500,
        omittedCharCount: 0,
        maxAllowedChars: 25000,
        chunkCount: 1,
        strategy: 'full',
      },
    },
    warnings: [],
  };
}

test('SAMPLE_NOTE_PRESETS contains valid physics formula and computer networks theory notes', () => {
  assert.equal(SAMPLE_NOTE_PRESETS.length, 2);

  const physics = SAMPLE_NOTE_PRESETS.find((preset) => preset.id === 'physics');
  const networks = SAMPLE_NOTE_PRESETS.find((preset) => preset.id === 'networks');

  assert.ok(physics);
  assert.ok(networks);
  assert.ok(physics.text.length >= 100);
  assert.ok(networks.text.length >= 100);
  assert.match(physics.label, /Physics & Formulas/);
  assert.match(physics.text, /V = I \* R/);
  assert.match(physics.text, /v = v_0 \+ a \* t/);
  assert.match(networks.label, /Computer Networks/);
  assert.match(networks.text, /OSI/);
  assert.match(networks.text, /TCP/);
  assert.match(networks.text, /UDP/);
  assert.match(networks.text, /HTTP/);
});

test('parseAndValidateImportedStudyPack accepts current & legacy packs and rejects malformed JSON', () => {
  const validCurrent = parseAndValidateImportedStudyPack(
    JSON.stringify(makeStage6Result())
  );
  assert.equal(validCurrent.ok, true);
  if (validCurrent.ok) {
    assert.equal(validCurrent.data.studyPack.examQuestions?.length, 3);
  }

  // Legacy pack without Stage 5/6 fields (overview, importantPoints, formulas, examQuestions)
  const legacyPack = {
    studyPack: {
      summary: ['Legacy summary bullet'],
      flashcards: [{ question: 'Q', answer: 'A' }],
      mcqs: [
        {
          question: 'MCQ?',
          options: ['1', '2', '3', '4'],
          correctIndex: 0,
          explanation: 'Because.',
        },
      ],
    },
    meta: {
      fileName: 'legacy.pdf',
      difficulty: 'Easy',
    },
  };
  const validLegacy = parseAndValidateImportedStudyPack(JSON.stringify(legacyPack));
  assert.equal(validLegacy.ok, true);
  if (validLegacy.ok) {
    assert.equal(validLegacy.data.meta.mcqCount, 1);
    assert.equal(validLegacy.data.meta.flashcardCount, 1);
    assert.deepEqual(validLegacy.data.warnings, []);
  }

  assert.equal(parseAndValidateImportedStudyPack('   ').ok, false);
  assert.equal(parseAndValidateImportedStudyPack('{broken json').ok, false);
  assert.equal(
    parseAndValidateImportedStudyPack(
      JSON.stringify({ studyPack: { summary: [] }, meta: { difficulty: 'Easy' } })
    ).ok,
    false
  );
  assert.equal(
    parseAndValidateImportedStudyPack('x'.repeat(MAX_IMPORT_JSON_BYTES + 10)).ok,
    false
  );
});

test('updateSavedPackQuizScore persists accuracy and persistPacksSafely handles storage quota failures', () => {
  const storage = createMemoryStorage();
  const sample = makeStage6Result();
  const { packs, storageError } = upsertSavedStudyPack(
    [],
    sample,
    'pack-physics',
    '2027-01-01T00:00:00.000Z',
    storage
  );
  assert.equal(storageError, null);
  assert.equal(MAX_SAVED_STUDY_PACKS, 15);

  const scored = updateSavedPackQuizScore(
    packs,
    'pack-physics',
    86.6,
    '2027-01-01T00:05:00.000Z',
    storage
  );
  assert.equal(scored[0].latestQuizAccuracy, 87);
  assert.equal(loadSavedStudyPacks(storage)[0].latestQuizAccuracy, 87);

  const quotaStorage: StorageLike = {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  const quotaRes = persistPacksSafely(scored, quotaStorage);
  assert.equal(quotaRes.packs.length, 1);
  assert.ok(quotaRes.error?.includes('storage is full'));
});

test('formatStudyPackAsMarkdown includes Viva & Exam Q&A section when examQuestions exist', () => {
  const md = formatStudyPackAsMarkdown(makeStage6Result());
  assert.ok(md.includes('## Viva & Exam Q&A'));
  assert.ok(md.includes('State Ohm law and define each variable.'));
  assert.ok(md.includes('2 Marks'));
  assert.ok(md.includes('5 Marks'));
});
