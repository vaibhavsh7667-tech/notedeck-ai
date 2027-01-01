import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudyPackResponseSchema,
  createStudyPackContentSchema,
  GenerateRequestSchema,
  MAX_MODEL_TEXT_CHARS,
  MAX_REQUEST_TEXT_CHARS,
  prepareStudyText,
} from './schemas.ts';
import { handleGenerateStudyPack, mapUpstreamError } from './generateStudyPack.ts';

const VALID_NOTES =
  'Cellular respiration converts biochemical energy from glucose into ATP. Glycolysis occurs in the cytosol, yielding 2 pyruvate, 2 ATP, and 2 NADH. The citric acid cycle occurs in the mitochondrial matrix and generates NADH, FADH2, and GTP. Oxidative phosphorylation uses the electron transport chain and proton-motive force to synthesize ATP.';

function buildSampleStudyPack(
  mcqCount: number,
  flashcardCount: number,
  options: {
    summaryCount?: number;
    includeFormulas?: boolean;
  } = {}
) {
  const summaryCount = options.summaryCount ?? 5;
  return {
    overview:
      'Cellular respiration harvests chemical energy from glucose across glycolysis, pyruvate oxidation, the citric acid cycle, and oxidative phosphorylation. These notes summarize pathway locations, yields, and oxygen dependence.',
    summary: Array.from(
      { length: summaryCount },
      (_, i) => `Key concept bullet ${i + 1} grounded in the study notes.`
    ),
    importantPoints: [
      {
        title: 'Glycolysis',
        detail: 'Breaks glucose into two pyruvate molecules inside the cytosol.',
        category: 'Definition',
      },
      {
        title: 'Citric Acid Cycle Multiplier',
        detail: 'Each glucose yields two pyruvate molecules, so the cycle turns twice.',
        category: 'Key Rule',
      },
      {
        title: 'Oxygen Role',
        detail: 'Oxygen is the final electron acceptor at the end of the electron transport chain.',
        category: 'Fact',
      },
    ],
    formulas: options.includeFormulas
      ? [
          {
            name: 'Ideal Gas Law',
            expression: 'P * V = n * R * T',
            variables: 'P = pressure, V = volume, n = moles, R = gas constant, T = temperature',
            usage: 'Relates pressure, volume, and temperature for ideal gases.',
          },
        ]
      : [],
    examQuestions: [
      {
        question: 'Define glycolysis and state where it occurs inside the cell.',
        marks: '2 Marks',
        modelAnswer: 'Glycolysis breaks glucose into two pyruvate molecules inside the cytosol.',
        keyPoints: ['Breaks glucose into 2 pyruvate', 'Occurs in cytosol'],
      },
      {
        question: 'Why does the citric acid cycle turn twice for each glucose molecule?',
        marks: '2 Marks',
        modelAnswer: 'Each glucose yields two pyruvate molecules, so the cycle runs twice per glucose.',
        keyPoints: ['One glucose forms two pyruvate', 'Two turns per glucose'],
      },
      {
        question: 'Explain the role of oxygen in oxidative phosphorylation.',
        marks: '5 Marks',
        modelAnswer: 'Oxygen acts as the final electron acceptor at the end of the electron transport chain, enabling continuous ATP synthesis.',
        keyPoints: ['Final electron acceptor', 'Sustains electron transport chain', 'Supports proton-motive force'],
      },
    ],
    flashcards: Array.from({ length: flashcardCount }, (_, i) => ({
      question: `Flashcard question ${i + 1}`,
      answer: `Flashcard answer ${i + 1}`,
    })),
    mcqs: Array.from({ length: mcqCount }, (_, i) => ({
      question: `MCQ question ${i + 1}?`,
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correctIndex: i % 4,
      explanation: `Explanation for question ${i + 1}.`,
    })),
  };
}

test('GenerateRequestSchema validates valid payloads and rejects empty or oversized inputs', () => {
  const valid = GenerateRequestSchema.safeParse({
    fileName: 'bio.pdf',
    extractedText: VALID_NOTES,
    config: { difficulty: 'Medium', mcqCount: 5, flashcardCount: 5 },
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.config.summaryMode, 'quick');
  }

  const empty = GenerateRequestSchema.safeParse({
    extractedText: '   ',
    config: { difficulty: 'Medium', mcqCount: 5, flashcardCount: 5 },
  });
  assert.equal(empty.success, false);

  const tooShort = GenerateRequestSchema.safeParse({
    extractedText: 'Too short notes.',
    config: { difficulty: 'Easy', mcqCount: 5, flashcardCount: 5 },
  });
  assert.equal(tooShort.success, false);

  const badConfig = GenerateRequestSchema.safeParse({
    extractedText: VALID_NOTES,
    config: { difficulty: 'Extreme', mcqCount: 7, flashcardCount: 3 },
  });
  assert.equal(badConfig.success, false);

  const oversized = GenerateRequestSchema.safeParse({
    extractedText: 'a'.repeat(MAX_REQUEST_TEXT_CHARS + 1),
    config: { difficulty: 'Hard', mcqCount: 15, flashcardCount: 10 },
  });
  assert.equal(oversized.success, false);
});

test('prepareStudyText leaves short text unchanged and samples long text (>25,000 chars) with warning', () => {
  const shortResult = prepareStudyText(VALID_NOTES);
  assert.equal(shortResult.info.truncated, false);
  assert.equal(shortResult.info.strategy, 'full');
  assert.equal(shortResult.warning, null);
  assert.equal(shortResult.text, VALID_NOTES);

  const paragraphs = Array.from(
    { length: 40 },
    (_, i) => `Section ${i + 1}: ` + 'Biochemical reaction pathway notes. '.repeat(25)
  );
  const longText = paragraphs.join('\n\n');
  assert.ok(longText.length > MAX_MODEL_TEXT_CHARS);

  const longResult = prepareStudyText(longText, MAX_MODEL_TEXT_CHARS);
  assert.equal(longResult.info.truncated, true);
  assert.equal(longResult.info.strategy, 'sampled-chunks');
  assert.ok(longResult.text.length <= MAX_MODEL_TEXT_CHARS);
  assert.ok(longResult.info.omittedCharCount > 0);
  assert.ok(longResult.info.chunkCount >= 2);
  assert.ok(longResult.warning?.includes('exceeds'));
  assert.ok(longResult.text.includes('Section 1:'));
  assert.ok(longResult.text.includes('Section 40:'));
});

test('createStudyPackContentSchema enforces summaryMode bounds, importantPoints categories, formulas=[], and counts', () => {
  const quickSchema = createStudyPackContentSchema({
    mcqCount: 5,
    flashcardCount: 5,
    summaryMode: 'quick',
  });
  const validQuick = quickSchema.safeParse(buildSampleStudyPack(5, 5));
  assert.equal(validQuick.success, true);

  const tooManyForQuick = quickSchema.safeParse(
    buildSampleStudyPack(5, 5, { summaryCount: 9 })
  );
  assert.equal(tooManyForQuick.success, false);

  const detailedSchema = createStudyPackContentSchema({
    mcqCount: 5,
    flashcardCount: 5,
    summaryMode: 'detailed',
  });
  assert.equal(
    detailedSchema.safeParse(buildSampleStudyPack(5, 5, { summaryCount: 10, includeFormulas: true })).success,
    true
  );
  assert.equal(
    detailedSchema.safeParse(buildSampleStudyPack(5, 5, { summaryCount: 6 })).success,
    false
  );

  const badCategory = buildSampleStudyPack(5, 5);
  (badCategory.importantPoints[0] as { category: string }).category = 'Opinion';
  assert.equal(quickSchema.safeParse(badCategory).success, false);

  const tooFewSummary = quickSchema.safeParse({
    ...buildSampleStudyPack(5, 5),
    summary: ['One', 'Two', 'Three'],
  });
  assert.equal(tooFewSummary.success, false);

  const badOptions = buildSampleStudyPack(5, 5);
  badOptions.mcqs[0].options = ['A', 'B', 'C'];
  assert.equal(quickSchema.safeParse(badOptions).success, false);

  const badIndex = buildSampleStudyPack(5, 5);
  badIndex.mcqs[0].correctIndex = 4;
  assert.equal(quickSchema.safeParse(badIndex).success, false);

  const wrongMcqCount = quickSchema.safeParse(buildSampleStudyPack(4, 5));
  assert.equal(wrongMcqCount.success, false);

  const tooFewExamQuestions = quickSchema.safeParse({
    ...buildSampleStudyPack(5, 5),
    examQuestions: buildSampleStudyPack(5, 5).examQuestions.slice(0, 2),
  });
  assert.equal(tooFewExamQuestions.success, false);

  const tooManyExamQuestions = quickSchema.safeParse({
    ...buildSampleStudyPack(5, 5),
    examQuestions: Array.from({ length: 6 }, (_, i) => ({
      question: `Exam Q${i + 1}`,
      marks: '2 Marks',
      modelAnswer: `Model answer ${i + 1}`,
      keyPoints: ['Point A'],
    })),
  });
  assert.equal(tooManyExamQuestions.success, false);

  const badMarks = buildSampleStudyPack(5, 5);
  (badMarks.examQuestions[0] as { marks: string }).marks = '10 Marks';
  assert.equal(quickSchema.safeParse(badMarks).success, false);

  const jsonSchema = buildStudyPackResponseSchema({
    mcqCount: 10,
    flashcardCount: 5,
    summaryMode: 'detailed',
  });
  assert.equal(jsonSchema.type, 'object');
  assert.equal(jsonSchema.properties.summary.minItems, 8);
  assert.equal(jsonSchema.properties.summary.maxItems, 12);
  assert.equal(jsonSchema.properties.mcqs.minItems, 10);
  assert.equal(jsonSchema.properties.flashcards.maxItems, 5);
  assert.ok(jsonSchema.required.includes('overview'));
  assert.ok(jsonSchema.required.includes('importantPoints'));
  assert.ok(jsonSchema.required.includes('formulas'));
  assert.ok(jsonSchema.required.includes('examQuestions'));
});

test('mapUpstreamError translates 429 and auth errors cleanly', () => {
  const rateLimited = mapUpstreamError({ status: 429, message: 'RESOURCE_EXHAUSTED' });
  assert.equal(rateLimited.status, 429);
  assert.equal('error' in rateLimited.body && rateLimited.body.error.code, 'RATE_LIMITED');

  const authError = mapUpstreamError({ status: 403, message: 'PERMISSION_DENIED' });
  assert.equal(authError.status, 403);
  assert.equal('error' in authError.body && authError.body.error.code, 'INVALID_API_KEY');
});

test('handleGenerateStudyPack handles 400, 503, 502 invalid JSON, 429, and 200 success with warnings', async () => {
  // 400 validation error
  const invalidRes = await handleGenerateStudyPack({ extractedText: '' }, { apiKey: 'test-key' });
  assert.equal(invalidRes.status, 400);

  // 400 oversized payload
  const oversizedRes = await handleGenerateStudyPack(
    {
      extractedText: 'x'.repeat(MAX_REQUEST_TEXT_CHARS + 5),
      config: { difficulty: 'Easy', mcqCount: 5, flashcardCount: 5 },
    },
    { apiKey: 'test-key' }
  );
  assert.equal(oversizedRes.status, 400);
  assert.equal('error' in oversizedRes.body && oversizedRes.body.error.code, 'PAYLOAD_TOO_LARGE');

  // 503 missing API key
  const missingKeyRes = await handleGenerateStudyPack(
    {
      extractedText: VALID_NOTES,
      config: { difficulty: 'Medium', mcqCount: 5, flashcardCount: 5 },
    },
    { apiKey: '' }
  );
  assert.equal(missingKeyRes.status, 503);
  assert.equal('error' in missingKeyRes.body && missingKeyRes.body.error.code, 'MISSING_API_KEY');

  // 502 invalid JSON from model
  const badJsonRes = await handleGenerateStudyPack(
    {
      extractedText: VALID_NOTES,
      config: { difficulty: 'Medium', mcqCount: 5, flashcardCount: 5 },
    },
    {
      apiKey: 'test-key',
      createClient: () => ({
        interactions: {
          create: async () => ({ output_text: '{not valid json' }),
        },
      }),
    }
  );
  assert.equal(badJsonRes.status, 502);
  assert.equal(
    'error' in badJsonRes.body && badJsonRes.body.error.code,
    'MODEL_OUTPUT_INVALID'
  );

  // 429 rate limited upstream
  const rateLimitRes = await handleGenerateStudyPack(
    {
      extractedText: VALID_NOTES,
      config: { difficulty: 'Medium', mcqCount: 5, flashcardCount: 5 },
    },
    {
      apiKey: 'test-key',
      createClient: () => ({
        interactions: {
          create: async () => {
            throw Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 });
          },
        },
      }),
    }
  );
  assert.equal(rateLimitRes.status, 429);

  // 200 success with long document (>25,000 chars) returning warning flag
  const longNotes = Array.from(
    { length: 30 },
    (_, i) => `Topic ${i + 1}: ` + VALID_NOTES.repeat(3)
  ).join('\n\n');

  const okRes = await handleGenerateStudyPack(
    {
      fileName: 'long-bio-notes.pdf',
      extractedText: longNotes,
      config: { difficulty: 'Hard', mcqCount: 5, flashcardCount: 5 },
    },
    {
      apiKey: 'test-key',
      createClient: () => ({
        interactions: {
          create: async (params) => {
            assert.equal(params.store, false);
            assert.equal(typeof params.response_format, 'object');
            return { output_text: JSON.stringify(buildSampleStudyPack(5, 5)) };
          },
        },
      }),
    }
  );

  assert.equal(okRes.status, 200);
  if ('studyPack' in okRes.body) {
    assert.equal(okRes.body.studyPack.summary.length, 5);
    assert.equal(okRes.body.studyPack.importantPoints.length, 3);
    assert.deepEqual(okRes.body.studyPack.formulas, []);
    assert.equal(okRes.body.studyPack.examQuestions.length, 3);
    assert.equal(okRes.body.meta.summaryMode, 'quick');
    assert.equal(okRes.body.studyPack.mcqs.length, 5);
    assert.equal(okRes.body.studyPack.flashcards.length, 5);
    assert.equal(okRes.body.meta.textProcessing.truncated, true);
    assert.equal(okRes.body.warnings.length, 1);
  } else {
    assert.fail('Expected success response body');
  }
});
