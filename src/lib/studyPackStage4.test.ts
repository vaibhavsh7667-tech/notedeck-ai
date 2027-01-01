import assert from 'node:assert/strict';
import test from 'node:test';
import { selectPageRange } from './pdfValidation.ts';
import {
  buildExportFilename,
  escapeCsvCell,
  formatAverageSeconds,
  formatFlashcardsAsAnkiCsv,
} from './studyPackExport.ts';
import { ExtractedDocument } from '../types/studyPack.ts';

function buildSampleDoc(): ExtractedDocument {
  const page1 = 'Cover page only';
  const page2 =
    'Cellular respiration converts glucose and oxygen into ATP, carbon dioxide, and water. Glycolysis occurs in the cytosol and yields a net gain of two ATP molecules per glucose.';
  const page3 =
    'The citric acid cycle runs in the mitochondrial matrix and produces NADH and FADH2. Oxidative phosphorylation uses the electron transport chain to drive ATP synthase across the inner membrane.';

  const fullText = [page1, page2, page3].join('\n\n');
  return {
    fileName: 'bio-notes.pdf',
    fileSizeBytes: 2048,
    pageCount: 3,
    characterCount: fullText.length,
    wordCount: fullText.split(/\s+/).length,
    extractedText: fullText,
    pages: [
      { pageNumber: 1, text: page1, characterCount: page1.length },
      { pageNumber: 2, text: page2, characterCount: page2.length },
      { pageNumber: 3, text: page3, characterCount: page3.length },
    ],
    extractedAt: '2026-12-31T00:00:00.000Z',
  };
}

test('selectPageRange slices text strictly to chosen pages and updates counts', () => {
  const doc = buildSampleDoc();
  const range = selectPageRange(doc, 2, 3);

  assert.equal(range.isValid, true);
  assert.equal(range.fromPage, 2);
  assert.equal(range.toPage, 3);
  assert.equal(range.selectedPageCount, 2);
  assert.equal(range.extractedText.includes('Cover page only'), false);
  assert.equal(range.extractedText.includes('Glycolysis'), true);
  assert.equal(range.extractedText.includes('citric acid cycle'), true);
  assert.equal(range.characterCount, range.extractedText.length);
  assert.ok(range.wordCount > 20);
});

test('selectPageRange flags reversed bounds and under-100-char selections as invalid', () => {
  const doc = buildSampleDoc();

  const reversed = selectPageRange(doc, 3, 1);
  assert.equal(reversed.isValid, false);
  assert.match(reversed.validationMessage ?? '', /cannot be greater/i);

  const tooShort = selectPageRange(doc, 1, 1);
  assert.equal(tooShort.isValid, false);
  assert.match(tooShort.validationMessage ?? '', /100/);
});

test('escapeCsvCell and formatFlashcardsAsAnkiCsv follow RFC 4180 escaping', () => {
  assert.equal(escapeCsvCell('Simple text'), '"Simple text"');
  assert.equal(
    escapeCsvCell('He said "hi", then\nleft'),
    '"He said ""hi"", then\nleft"'
  );

  const csv = formatFlashcardsAsAnkiCsv([
    {
      question: 'What is "ATP", in short?',
      answer: 'Adenosine triphosphate;\nenergy currency',
    },
    {
      question: 'Where does glycolysis occur?',
      answer: 'Cytosol',
    },
  ]);

  assert.equal(
    csv,
    '"What is ""ATP"", in short?","Adenosine triphosphate;\nenergy currency"\r\n"Where does glycolysis occur?","Cytosol"\r\n'
  );
  assert.equal(buildExportFilename('Bio 204.pdf', 'csv'), 'bio-204-study-pack.csv');
});

test('formatAverageSeconds formats quiz pace accurately', () => {
  assert.equal(formatAverageSeconds(0, 0), '0.0s');
  assert.equal(formatAverageSeconds(0, 5), '0.0s');
  assert.equal(formatAverageSeconds(45, 5), '9.0s');
  assert.equal(formatAverageSeconds(50, 4), '12.5s');
});
