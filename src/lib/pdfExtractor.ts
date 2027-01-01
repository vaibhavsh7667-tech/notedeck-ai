import {
  ExtractedDocument,
  ExtractionProgress,
  PdfExtractionError,
} from '../types/studyPack';
import {
  hasPdfMagicHeader,
  normalizeExtractedPages,
  validateExtractedText,
  validatePdfFile,
} from './pdfValidation';

type PdfJsModule = typeof import('pdfjs-dist');

let pdfJsPromise: Promise<PdfJsModule> | null = null;

/**
 * Lazily loads `pdfjs-dist` exclusively in the browser and binds the bundled
 * module worker URL so neither SSR runtimes (e.g. Next.js App Router) nor
 * client bundles fail with DOMMatrix or worker-not-found errors.
 */
async function loadPdfJsClient(): Promise<PdfJsModule> {
  if (typeof window === 'undefined') {
    throw createExtractionError(
      'SSR_UNAVAILABLE',
      'error',
      'Client-side extraction required',
      'PDF text extraction runs in the browser and cannot execute during server-side rendering.'
    );
  }

  if (!pdfJsPromise) {
    pdfJsPromise = import('pdfjs-dist').then((pdfjsLib) => {
      if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/build/pdf.worker.min.mjs',
          import.meta.url
        ).toString();
      }
      return pdfjsLib;
    });
  }

  return pdfJsPromise;
}

function createExtractionError(
  code: PdfExtractionError['code'],
  severity: PdfExtractionError['severity'],
  title: string,
  message: string,
  details?: string
): PdfExtractionError {
  return { code, severity, title, message, details };
}

export function isPdfExtractionError(value: unknown): value is PdfExtractionError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    'title' in value &&
    'message' in value &&
    'severity' in value
  );
}

interface TextItemLike {
  str?: string;
  hasEOL?: boolean;
}

function reconstructPageText(items: ReadonlyArray<unknown>): string {
  const chunks: string[] = [];

  for (const rawItem of items) {
    const item = rawItem as TextItemLike;
    if (typeof item?.str !== 'string') {
      continue;
    }

    const segment = item.str;
    if (segment.length > 0) {
      chunks.push(segment);
    }

    if (item.hasEOL) {
      chunks.push('\n');
    } else if (segment.length > 0 && !segment.endsWith(' ')) {
      chunks.push(' ');
    }
  }

  return chunks.join('');
}

export async function extractTextFromPdf(
  file: File,
  onProgress?: (progress: ExtractionProgress) => void
): Promise<ExtractedDocument> {
  const fileValidationError = validatePdfFile(file);
  if (fileValidationError) {
    throw fileValidationError;
  }

  let bytes: Uint8Array;
  try {
    const buffer = await file.arrayBuffer();
    bytes = new Uint8Array(buffer);
  } catch {
    throw createExtractionError(
      'CORRUPTED_PDF',
      'error',
      'Unable to read file bytes',
      `The browser could not read "${file.name}". Please check the file and try uploading again.`
    );
  }

  if (!hasPdfMagicHeader(bytes)) {
    throw createExtractionError(
      'CORRUPTED_PDF',
      'error',
      'Corrupted or invalid PDF file',
      `"${file.name}" does not contain a valid PDF header signature. It may be corrupted or renamed from another file format.`
    );
  }

  const pdfjsLib = await loadPdfJsClient();
  let loadingTask: ReturnType<PdfJsModule['getDocument']> | null = null;
  let pdfDocument: Awaited<
    ReturnType<PdfJsModule['getDocument']>['promise']
  > | null = null;

  try {
    loadingTask = pdfjsLib.getDocument({
      data: bytes,
      useSystemFonts: true,
    });

    pdfDocument = await loadingTask.promise;
    const totalPages = pdfDocument.numPages;

    if (totalPages < 1) {
      throw createExtractionError(
        'CORRUPTED_PDF',
        'error',
        'PDF contains no readable pages',
        `"${file.name}" reported 0 pages and cannot be processed.`
      );
    }

    const rawPages: string[] = [];

    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber++) {
      onProgress?.({
        currentPage: pageNumber,
        totalPages,
        fileName: file.name,
      });

      const page = await pdfDocument.getPage(pageNumber);
      try {
        const textContent = await page.getTextContent();
        rawPages.push(reconstructPageText(textContent.items));
      } finally {
        page.cleanup();
      }
    }

    const { fullText, pages, characterCount, wordCount } =
      normalizeExtractedPages(rawPages);

    const textValidationError = validateExtractedText(
      fullText,
      file.name,
      totalPages
    );
    if (textValidationError) {
      throw textValidationError;
    }

    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      pageCount: totalPages,
      characterCount,
      wordCount,
      extractedText: fullText,
      pages,
      extractedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (isPdfExtractionError(error)) {
      throw error;
    }

    const errorName =
      error instanceof Error ? error.name : '';
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown PDF parsing failure.';

    if (
      errorName === 'PasswordException' ||
      errorMessage.toLowerCase().includes('password')
    ) {
      throw createExtractionError(
        'PASSWORD_PROTECTED',
        'error',
        'Password-protected PDFs are not supported',
        `"${file.name}" is encrypted with a password. Please unlock or re-export the PDF without a password and try again.`
      );
    }

    if (
      errorName === 'InvalidPDFException' ||
      errorName === 'FormatError' ||
      errorName === 'MissingPDFException' ||
      errorMessage.toLowerCase().includes('invalid pdf') ||
      errorMessage.toLowerCase().includes('corrupt')
    ) {
      throw createExtractionError(
        'CORRUPTED_PDF',
        'error',
        'Corrupted or unreadable PDF',
        `"${file.name}" could not be parsed because the PDF structure is damaged or incomplete. Try re-downloading or re-exporting the document.`,
        errorMessage
      );
    }

    throw createExtractionError(
      'EXTRACTION_FAILED',
      'error',
      'Failed to extract text from PDF',
      `We ran into an unexpected error while reading "${file.name}". Please verify the file is a valid PDF and try again.`,
      errorMessage
    );
  } finally {
    if (pdfDocument && typeof pdfDocument.cleanup === 'function') {
      await pdfDocument.cleanup().catch(() => {
        // Ignore teardown failures after extraction completes or errors.
      });
    }
    if (loadingTask && typeof loadingTask.destroy === 'function') {
      await loadingTask.destroy().catch(() => {
        // Ignore teardown failures after extraction completes or errors.
      });
    }
  }
}
