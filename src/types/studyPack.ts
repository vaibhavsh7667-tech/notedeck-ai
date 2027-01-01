export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type McqCount = 5 | 10 | 15;
export type FlashcardCount = 5 | 10;
export type SummaryMode = 'quick' | 'detailed';
export type InputMode = 'pdf' | 'text';

export interface StudyPackConfig {
  difficulty: Difficulty;
  mcqCount: McqCount;
  flashcardCount: FlashcardCount;
  summaryMode: SummaryMode;
}

export interface ExtractedPage {
  pageNumber: number;
  text: string;
  characterCount: number;
}

export interface ExtractedDocument {
  fileName: string;
  fileSizeBytes: number;
  pageCount: number;
  characterCount: number;
  wordCount: number;
  extractedText: string;
  pages: ExtractedPage[];
  extractedAt: string;
}

export type PdfExtractionErrorCode =
  | 'INVALID_FILE_TYPE'
  | 'FILE_TOO_LARGE'
  | 'EMPTY_FILE'
  | 'CORRUPTED_PDF'
  | 'PASSWORD_PROTECTED'
  | 'SCANNED_PDF_UNSUPPORTED'
  | 'SSR_UNAVAILABLE'
  | 'EXTRACTION_FAILED';

export interface PdfExtractionError {
  code: PdfExtractionErrorCode;
  severity: 'error' | 'warning';
  title: string;
  message: string;
  details?: string;
}

export interface ExtractionProgress {
  currentPage: number;
  totalPages: number;
  fileName: string;
}

export type PdfUploadStatus =
  | { state: 'idle' }
  | { state: 'uploading'; fileName: string }
  | {
      state: 'uploaded';
      blobName: string;
      containerName: string;
      fileName: string;
    }
  | { state: 'unconfigured'; message: string }
  | { state: 'error'; message: string };

export interface GenerateStudyPackPayload {
  endpoint: '/api/generate';
  method: 'POST';
  headers: {
    'Content-Type': 'application/json';
  };
  body: {
    fileName: string;
    fileSizeBytes: number;
    pageCount: number;
    characterCount: number;
    wordCount: number;
    extractedText: string;
    config: StudyPackConfig;
  };
  preparedAt: string;
  payloadSizeBytes: number;
}

export interface FlashcardItem {
  question: string;
  answer: string;
}

export interface McqItem {
  question: string;
  options: [string, string, string, string] | string[];
  correctIndex: number;
  explanation: string;
}

export type ImportantPointCategory =
  | 'Definition'
  | 'Key Rule'
  | 'Exam Tip'
  | 'Fact';

export interface ImportantPointItem {
  title: string;
  detail: string;
  category: ImportantPointCategory;
}

export interface FormulaItem {
  name: string;
  expression: string;
  variables: string;
  usage: string;
}

export type ExamQuestionMarks = '2 Marks' | '5 Marks';

export interface ExamQuestionItem {
  question: string;
  marks: ExamQuestionMarks;
  modelAnswer: string;
  keyPoints: string[];
}

export interface StudyPackContent {
  // Optional for backward compatibility with older localStorage packs
  overview?: string;
  summary: string[];
  importantPoints?: ImportantPointItem[];
  formulas?: FormulaItem[];
  examQuestions?: ExamQuestionItem[];
  flashcards: FlashcardItem[];
  mcqs: McqItem[];
}

export interface TextProcessingInfo {
  truncated: boolean;
  originalCharCount: number;
  processedCharCount: number;
  omittedCharCount: number;
  maxAllowedChars: number;
  chunkCount: number;
  strategy: 'full' | 'sampled-chunks';
}

export interface GeneratedStudyPackResponse {
  studyPack: StudyPackContent;
  meta: {
    model: string;
    fileName: string | null;
    difficulty: Difficulty;
    summaryMode?: SummaryMode;
    mcqCount: number;
    flashcardCount: number;
    generatedAt: string;
    textProcessing: TextProcessingInfo;
  };
  warnings: string[];
}

export type WorkspaceView =
  | 'generator'
  | 'library'
  | 'how-it-works'
  | 'reader'
  | 'contract';

export const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MIN_EXTRACTED_CHAR_COUNT = 100;

export const DIFFICULTY_OPTIONS: ReadonlyArray<{
  value: Difficulty;
  description: string;
}> = [
  {
    value: 'Easy',
    description: 'Core definitions, direct recall, and foundational concepts.',
  },
  {
    value: 'Medium',
    description: 'Applied understanding, comparisons, and multi-step reasoning.',
  },
  {
    value: 'Hard',
    description: 'Synthesis, edge cases, and exam-level analytical questions.',
  },
];

export const SUMMARY_MODE_OPTIONS: ReadonlyArray<{
  value: SummaryMode;
  label: string;
  description: string;
}> = [
  {
    value: 'quick',
    label: 'Quick Revision',
    description: '5–8 concise exam-eve bullet points for fast review.',
  },
  {
    value: 'detailed',
    label: 'Detailed Notes',
    description: '8–12 deeper concept explanations covering mechanisms.',
  },
];

export const MCQ_COUNT_OPTIONS: readonly McqCount[] = [5, 10, 15];
export const FLASHCARD_COUNT_OPTIONS: readonly FlashcardCount[] = [5, 10];

export const DEFAULT_STUDY_CONFIG: StudyPackConfig = {
  difficulty: 'Medium',
  mcqCount: 10,
  flashcardCount: 5,
  summaryMode: 'quick',
};
