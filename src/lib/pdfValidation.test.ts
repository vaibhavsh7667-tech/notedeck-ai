import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGenerateStudyPackPayload,
  configsMatch,
  formatFileSize,
  hasPdfMagicHeader,
  normalizeExtractedPages,
  validateExtractedText,
  validatePdfFile,
} from './pdfValidation';
import { buildValidPdfBytes } from './samplePdfGenerator';
import {
  ExtractedDocument,
  MAX_PDF_SIZE_BYTES,
  MIN_EXTRACTED_CHAR_COUNT,
} from '../types/studyPack';

test('validatePdfFile accepts valid PDF up to 10MB', () => {
  const result = validatePdfFile({
    name: 'lecture-04.pdf',
    type: 'application/pdf',
    size: MAX_PDF_SIZE_BYTES,
  });
  assert.equal(result, null);
});

test('validatePdfFile rejects non-PDF extension or MIME type', () => {
  const txtError = validatePdfFile({
    name: 'notes.txt',
    type: 'text/plain',
    size: 2048,
  });
  assert.ok(txtError);
  assert.equal(txtError.code, 'INVALID_FILE_TYPE');
  assert.equal(txtError.severity, 'error');

  const disguisedError = validatePdfFile({
    name: 'photo.pdf',
    type: 'image/png',
    size: 4096,
  });
  assert.ok(disguisedError);
  assert.equal(disguisedError.code, 'INVALID_FILE_TYPE');
});

test('validatePdfFile rejects 0-byte files and files exceeding 10MB', () => {
  const emptyError = validatePdfFile({
    name: 'empty.pdf',
    type: 'application/pdf',
    size: 0,
  });
  assert.ok(emptyError);
  assert.equal(emptyError.code, 'EMPTY_FILE');

  const largeError = validatePdfFile({
    name: 'textbook.pdf',
    type: 'application/pdf',
    size: MAX_PDF_SIZE_BYTES + 1,
  });
  assert.ok(largeError);
  assert.equal(largeError.code, 'FILE_TOO_LARGE');
});

test('hasPdfMagicHeader detects valid %PDF- headers and rejects invalid bytes', () => {
  const validBytes = buildValidPdfBytes([['Hello World']]);
  assert.equal(hasPdfMagicHeader(validBytes), true);

  const offsetBytes = new TextEncoder().encode('   \n%PDF-1.7\n1 0 obj');
  assert.equal(hasPdfMagicHeader(offsetBytes), true);

  const corruptBytes = new TextEncoder().encode('NOT A REAL PDF FILE');
  assert.equal(hasPdfMagicHeader(corruptBytes), false);
});

test('normalizeExtractedPages cleans whitespace and computes accurate counts', () => {
  const result = normalizeExtractedPages([
    '  Mitosis   produces  two identical daughter cells.\r\n\r\n\r\nInterphase precedes mitosis.  ',
    '  Meiosis produces four haploid gametes. ',
  ]);

  assert.equal(result.pages.length, 2);
  assert.equal(result.pages[0].pageNumber, 1);
  assert.equal(result.pages[1].pageNumber, 2);
  assert.equal(result.characterCount, result.fullText.length);
  assert.ok(result.wordCount >= 14);
});

test('validateExtractedText flags empty or short (<100 chars) text as scanned PDF unsupported', () => {
  const emptyErr = validateExtractedText('', 'scan.pdf', 3);
  assert.ok(emptyErr);
  assert.equal(emptyErr.code, 'SCANNED_PDF_UNSUPPORTED');
  assert.equal(emptyErr.severity, 'warning');
  assert.match(emptyErr.title.toLowerCase(), /scanned pdfs/);

  const shortText = 'a'.repeat(MIN_EXTRACTED_CHAR_COUNT - 1);
  const shortErr = validateExtractedText(shortText, 'short-scan.pdf', 1);
  assert.ok(shortErr);
  assert.equal(shortErr.code, 'SCANNED_PDF_UNSUPPORTED');

  const validText =
    'Cellular respiration is the metabolic process by which living cells convert biochemical energy from nutrients into adenosine triphosphate (ATP).';
  assert.equal(validateExtractedText(validText, 'bio.pdf', 2), null);
});

test('buildGenerateStudyPackPayload constructs clean POST /api/generate payload without mock results', () => {
  const doc: ExtractedDocument = {
    fileName: 'chemistry-notes.pdf',
    fileSizeBytes: 51200,
    pageCount: 4,
    characterCount: 185,
    wordCount: 28,
    extractedText:
      'Acid-base titrations determine the unknown concentration of an analyte by reacting it with a standard titrant of known molarity until the equivalence point is reached.',
    pages: [
      {
        pageNumber: 1,
        text: 'Acid-base titrations determine the unknown concentration of an analyte.',
        characterCount: 71,
      },
    ],
    extractedAt: '2026-12-31T12:00:00.000Z',
  };

  const payload = buildGenerateStudyPackPayload(
    doc,
    { difficulty: 'Hard', mcqCount: 15, flashcardCount: 10, summaryMode: 'detailed' },
    '2026-12-31T12:05:00.000Z'
  );

  assert.equal(payload.endpoint, '/api/generate');
  assert.equal(payload.method, 'POST');
  assert.equal(payload.headers['Content-Type'], 'application/json');
  assert.equal(payload.body.fileName, 'chemistry-notes.pdf');
  assert.equal(payload.body.pageCount, 4);
  assert.equal(payload.body.characterCount, 185);
  assert.deepEqual(payload.body.config, {
    difficulty: 'Hard',
    mcqCount: 15,
    flashcardCount: 10,
    summaryMode: 'detailed',
  });
  assert.ok(payload.payloadSizeBytes > 100);
  assert.equal('quizzes' in payload.body, false);
  assert.equal('flashcards' in payload.body, false);
});

test('configsMatch and formatFileSize behave deterministically', () => {
  assert.equal(
    configsMatch(
      { difficulty: 'Easy', mcqCount: 5, flashcardCount: 5, summaryMode: 'quick' },
      { difficulty: 'Easy', mcqCount: 5, flashcardCount: 5, summaryMode: 'quick' }
    ),
    true
  );
  assert.equal(
    configsMatch(
      { difficulty: 'Easy', mcqCount: 5, flashcardCount: 5, summaryMode: 'quick' },
      { difficulty: 'Hard', mcqCount: 5, flashcardCount: 5, summaryMode: 'quick' }
    ),
    false
  );
  assert.equal(
    configsMatch(
      { difficulty: 'Easy', mcqCount: 5, flashcardCount: 5, summaryMode: 'quick' },
      { difficulty: 'Easy', mcqCount: 5, flashcardCount: 5, summaryMode: 'detailed' }
    ),
    false
  );
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(10 * 1024 * 1024), '10.00 MB');
});
