import {
  ExtractedDocument,
  ExtractedPage,
  GenerateStudyPackPayload,
  MAX_PDF_SIZE_BYTES,
  MIN_EXTRACTED_CHAR_COUNT,
  PdfExtractionError,
  StudyPackConfig,
} from '../types/studyPack';

export interface FileLike {
  name: string;
  type: string;
  size: number;
}

const ALLOWED_PDF_MIME_TYPES = new Set([
  'application/pdf',
  'application/x-pdf',
  'application/acrobat',
  'applications/vnd.pdf',
  'text/pdf',
  'text/x-pdf',
]);

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

/**
 * Validates file extension, MIME type, non-empty size, and the 10 MB upper limit
 * before loading the PDF bytes into memory.
 */
export function validatePdfFile(file: FileLike): PdfExtractionError | null {
  const normalizedName = file.name.trim().toLowerCase();
  const hasPdfExtension = normalizedName.endsWith('.pdf');
  const normalizedType = (file.type || '').trim().toLowerCase();
  const hasAllowedMime =
    normalizedType === '' || ALLOWED_PDF_MIME_TYPES.has(normalizedType);

  if (!hasPdfExtension || !hasAllowedMime) {
    return {
      code: 'INVALID_FILE_TYPE',
      severity: 'error',
      title: 'Unsupported file format',
      message: `"${file.name}" is not a valid PDF document. Please upload a .pdf file up to 10 MB.`,
      details: normalizedType
        ? `Detected MIME type: ${normalizedType}`
        : 'File extension must be .pdf.',
    };
  }

  if (file.size <= 0) {
    return {
      code: 'EMPTY_FILE',
      severity: 'error',
      title: 'Empty PDF file',
      message: `"${file.name}" is 0 bytes and contains no document data. Please select a valid PDF file.`,
    };
  }

  if (file.size > MAX_PDF_SIZE_BYTES) {
    return {
      code: 'FILE_TOO_LARGE',
      severity: 'error',
      title: 'File exceeds the 10 MB limit',
      message: `"${file.name}" is ${formatFileSize(file.size)}. Please compress or split your notes to stay within the 10 MB maximum.`,
      details: `Maximum allowed size: ${formatFileSize(MAX_PDF_SIZE_BYTES)}`,
    };
  }

  return null;
}

/**
 * Verifies the PDF header magic bytes ("%PDF-") within the first 1024 bytes
 * per the PDF 1.7 specification so renamed non-PDF files fail cleanly.
 */
export function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 5) {
    return false;
  }
  const searchLimit = Math.min(bytes.length - 4, 1024);
  for (let i = 0; i <= searchLimit; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

export function normalizePageText(rawText: string): string {
  return rawText
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
}

export function normalizeExtractedPages(rawPages: string[]): {
  fullText: string;
  pages: ExtractedPage[];
  characterCount: number;
  wordCount: number;
} {
  const pages: ExtractedPage[] = rawPages.map((raw, index) => {
    const cleaned = normalizePageText(raw);
    return {
      pageNumber: index + 1,
      text: cleaned,
      characterCount: cleaned.length,
    };
  });

  const nonEmptyTexts = pages
    .map((page) => page.text)
    .filter((text) => text.length > 0);
  const fullText = nonEmptyTexts.join('\n\n').trim();

  return {
    fullText,
    pages,
    characterCount: fullText.length,
    wordCount: countWords(fullText),
  };
}

/**
 * Enforces minimum selectable text threshold (100 characters) to detect
 * scanned or image-only PDFs clearly.
 */
export function validateExtractedText(
  text: string,
  fileName: string,
  pageCount: number
): PdfExtractionError | null {
  const trimmedLength = text.trim().length;
  const nonWhitespaceLength = text.replace(/\s+/g, '').length;

  if (trimmedLength < MIN_EXTRACTED_CHAR_COUNT || nonWhitespaceLength < 50) {
    return {
      code: 'SCANNED_PDF_UNSUPPORTED',
      severity: 'warning',
      title: 'Scanned PDFs without selectable text are not supported yet',
      message: `Only ${formatNumber(trimmedLength)} selectable ${
        trimmedLength === 1 ? 'character was' : 'characters were'
      } found across ${pageCount} ${
        pageCount === 1 ? 'page' : 'pages'
      } in "${fileName}" (minimum ${MIN_EXTRACTED_CHAR_COUNT} required). Image-only or scanned PDFs need OCR before quiz and flashcard generation.`,
      details:
        'Tip: Try exporting your notes directly from Google Docs, Notion, Word, or LaTeX as a text-based PDF.',
    };
  }

  return null;
}

export interface SelectedPageRange {
  fromPage: number;
  toPage: number;
  selectedPageCount: number;
  extractedText: string;
  characterCount: number;
  wordCount: number;
  isValid: boolean;
  validationMessage: string | null;
}

/**
 * Computes the extracted text and metrics strictly for the selected [fromPage, toPage]
 * range of an already-parsed PDF document so users can skip cover pages/indexes.
 */
export function selectPageRange(
  document: ExtractedDocument,
  rawFromPage: number,
  rawToPage: number
): SelectedPageRange {
  const maxPage = Math.max(1, document.pageCount);
  const fromPage = Number.isFinite(rawFromPage)
    ? Math.max(1, Math.min(maxPage, Math.floor(rawFromPage)))
    : 1;
  const toPage = Number.isFinite(rawToPage)
    ? Math.max(1, Math.min(maxPage, Math.floor(rawToPage)))
    : maxPage;

  if (fromPage > toPage) {
    return {
      fromPage,
      toPage,
      selectedPageCount: 0,
      extractedText: '',
      characterCount: 0,
      wordCount: 0,
      isValid: false,
      validationMessage: '"From Page" cannot be greater than "To Page".',
    };
  }

  const slicedPages = document.pages.filter(
    (page) => page.pageNumber >= fromPage && page.pageNumber <= toPage
  );
  const extractedText = slicedPages
    .map((page) => page.text)
    .filter((text) => text.length > 0)
    .join('\n\n')
    .trim();

  const characterCount = extractedText.length;
  const wordCount = countWords(extractedText);
  const selectedPageCount = toPage - fromPage + 1;

  if (characterCount < MIN_EXTRACTED_CHAR_COUNT) {
    return {
      fromPage,
      toPage,
      selectedPageCount,
      extractedText,
      characterCount,
      wordCount,
      isValid: false,
      validationMessage: `Selected pages contain only ${formatNumber(
        characterCount
      )} characters (minimum ${MIN_EXTRACTED_CHAR_COUNT} required). Widen the page range to continue.`,
    };
  }

  return {
    fromPage,
    toPage,
    selectedPageCount,
    extractedText,
    characterCount,
    wordCount,
    isValid: true,
    validationMessage: null,
  };
}

export function buildGenerateStudyPackPayload(
  document: ExtractedDocument,
  config: StudyPackConfig,
  preparedAt: string = new Date().toISOString()
): GenerateStudyPackPayload {
  const body = {
    fileName: document.fileName,
    fileSizeBytes: document.fileSizeBytes,
    pageCount: document.pageCount,
    characterCount: document.characterCount,
    wordCount: document.wordCount,
    extractedText: document.extractedText,
    config: {
      difficulty: config.difficulty,
      mcqCount: config.mcqCount,
      flashcardCount: config.flashcardCount,
      summaryMode: config.summaryMode,
    },
  };

  const serializedBody = JSON.stringify(body);
  const payloadSizeBytes = new TextEncoder().encode(serializedBody).length;

  return {
    endpoint: '/api/generate',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body,
    preparedAt,
    payloadSizeBytes,
  };
}

export function configsMatch(a: StudyPackConfig, b: StudyPackConfig): boolean {
  return (
    a.difficulty === b.difficulty &&
    a.mcqCount === b.mcqCount &&
    a.flashcardCount === b.flashcardCount &&
    a.summaryMode === b.summaryMode
  );
}
