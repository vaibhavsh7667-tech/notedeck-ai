import { z } from 'zod';
import {
  GeneratedStudyPackResponse,
  ImportantPointCategory,
} from '../types/studyPack';

export const SAVED_STUDY_PACKS_STORAGE_KEY = 'notedeck.saved_study_packs.v1';
export const MAX_SAVED_STUDY_PACKS = 15;
export const MAX_IMPORT_JSON_BYTES = 512 * 1024; // 512 KB cap for imported JSON files

export interface SavedStudyPack {
  id: string;
  savedAt: string;
  result: GeneratedStudyPackResponse;
  masteredCardIndices: number[];
  revisedSummaryIndices?: number[];
  latestQuizAccuracy?: number | null;
  latestQuizCompletedAt?: string | null;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isValidSavedPack(entry: unknown): entry is SavedStudyPack {
  if (typeof entry !== 'object' || entry === null) {
    return false;
  }
  const candidate = entry as Partial<SavedStudyPack>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.savedAt === 'string' &&
    typeof candidate.result === 'object' &&
    candidate.result !== null &&
    typeof candidate.result.studyPack === 'object' &&
    Array.isArray(candidate.result.studyPack?.summary) &&
    Array.isArray(candidate.result.studyPack?.flashcards) &&
    Array.isArray(candidate.result.studyPack?.mcqs) &&
    typeof candidate.result.meta === 'object' &&
    Array.isArray(candidate.masteredCardIndices)
  );
}

const ImportedStudyPackSchema = z.object({
  studyPack: z.object({
    overview: z.string().optional(),
    summary: z.array(z.string().trim().min(1)).min(1, 'Summary must contain at least 1 bullet point.'),
    importantPoints: z
      .array(
        z.object({
          title: z.string().trim().min(1),
          detail: z.string().trim().min(1),
          category: z.enum(['Definition', 'Key Rule', 'Exam Tip', 'Fact']),
        })
      )
      .optional(),
    formulas: z
      .array(
        z.object({
          name: z.string().trim().min(1),
          expression: z.string().trim().min(1),
          variables: z.string().trim().min(1),
          usage: z.string().trim().min(1),
        })
      )
      .optional(),
    examQuestions: z
      .array(
        z.object({
          question: z.string().trim().min(1),
          marks: z.enum(['2 Marks', '5 Marks']),
          modelAnswer: z.string().trim().min(1),
          keyPoints: z.array(z.string().trim().min(1)).min(1),
        })
      )
      .optional(),
    flashcards: z
      .array(
        z.object({
          question: z.string().trim().min(1),
          answer: z.string().trim().min(1),
        })
      )
      .min(1, 'Study pack must contain at least 1 flashcard.'),
    mcqs: z
      .array(
        z.object({
          question: z.string().trim().min(1),
          options: z.array(z.string().trim().min(1)).length(4),
          correctIndex: z.number().int().min(0).max(3),
          explanation: z.string().trim().min(1),
        })
      )
      .min(1, 'Study pack must contain at least 1 MCQ.'),
  }),
  meta: z.object({
    model: z.string().trim().min(1).optional().default('imported-json'),
    fileName: z.string().nullable().optional().default(null),
    difficulty: z.enum(['Easy', 'Medium', 'Hard']),
    summaryMode: z.enum(['quick', 'detailed']).optional(),
    mcqCount: z.number().int().positive().optional(),
    flashcardCount: z.number().int().positive().optional(),
    generatedAt: z.string().trim().min(1).optional(),
    textProcessing: z
      .object({
        truncated: z.boolean(),
        originalCharCount: z.number().int().nonnegative(),
        processedCharCount: z.number().int().nonnegative(),
        omittedCharCount: z.number().int().nonnegative().optional().default(0),
        maxAllowedChars: z.number().int().positive().optional().default(25000),
        chunkCount: z.number().int().positive().optional().default(1),
        strategy: z.enum(['full', 'sampled-chunks']).optional().default('full'),
      })
      .optional(),
  }),
  warnings: z.array(z.string()).optional().default([]),
});

export type ImportStudyPackResult =
  | { ok: true; data: GeneratedStudyPackResponse }
  | { ok: false; error: string };

/**
 * Strictly validates an uploaded .json study pack file before adding it to My Library.
 * Accepts both current and older exported NoteDeck .json packs while rejecting malformed input.
 */
export function parseAndValidateImportedStudyPack(
  rawJson: string
): ImportStudyPackResult {
  if (!rawJson || !rawJson.trim()) {
    return { ok: false, error: 'The selected JSON file is empty.' };
  }

  if (new TextEncoder().encode(rawJson).length > MAX_IMPORT_JSON_BYTES) {
    return {
      ok: false,
      error: 'The selected JSON file exceeds the 512 KB maximum import size.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON syntax. Please upload an unmodified NoteDeck .json export.',
    };
  }

  const validated = ImportedStudyPackSchema.safeParse(parsed);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0];
    const path = firstIssue?.path.length ? `${firstIssue.path.join('.')}: ` : '';
    return {
      ok: false,
      error: `Invalid study pack format (${path}${firstIssue?.message ?? 'missing required fields'}).`,
    };
  }

  const { studyPack, meta, warnings } = validated.data;
  const normalized: GeneratedStudyPackResponse = {
    studyPack: {
      overview: studyPack.overview,
      summary: studyPack.summary,
      importantPoints: studyPack.importantPoints?.map((item) => ({
        ...item,
        category: item.category as ImportantPointCategory,
      })),
      formulas: studyPack.formulas,
      examQuestions: studyPack.examQuestions,
      flashcards: studyPack.flashcards,
      mcqs: studyPack.mcqs,
    },
    meta: {
      model: meta.model,
      fileName: meta.fileName,
      difficulty: meta.difficulty,
      summaryMode: meta.summaryMode,
      mcqCount: meta.mcqCount ?? studyPack.mcqs.length,
      flashcardCount: meta.flashcardCount ?? studyPack.flashcards.length,
      generatedAt: meta.generatedAt ?? new Date().toISOString(),
      textProcessing: meta.textProcessing ?? {
        truncated: false,
        originalCharCount: 0,
        processedCharCount: 0,
        omittedCharCount: 0,
        maxAllowedChars: 25000,
        chunkCount: 1,
        strategy: 'full',
      },
    },
    warnings,
  };

  return { ok: true, data: normalized };
}

export function createSavedPackId(result: GeneratedStudyPackResponse): string {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `${result.meta.generatedAt}-${randomPart}`;
}

export function loadSavedStudyPacks(
  storage: StorageLike | null = getDefaultStorage()
): SavedStudyPack[] {
  if (!storage) {
    return [];
  }
  try {
    const raw = storage.getItem(SAVED_STUDY_PACKS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isValidSavedPack).slice(0, MAX_SAVED_STUDY_PACKS);
  } catch {
    return [];
  }
}

export function persistPacksSafely(
  packs: SavedStudyPack[],
  storage: StorageLike | null = getDefaultStorage()
): { packs: SavedStudyPack[]; error: string | null } {
  const trimmed = packs.slice(0, MAX_SAVED_STUDY_PACKS);
  if (!storage) {
    return { packs: trimmed, error: null };
  }
  try {
    storage.setItem(SAVED_STUDY_PACKS_STORAGE_KEY, JSON.stringify(trimmed));
    return { packs: trimmed, error: null };
  } catch {
    return {
      packs: trimmed,
      error:
        'Browser storage is full (or unavailable). Your current pack stays open in this session, but delete an older pack in My Library to save future changes.',
    };
  }
}

function persistPacks(
  packs: SavedStudyPack[],
  storage: StorageLike | null = getDefaultStorage()
): SavedStudyPack[] {
  return persistPacksSafely(packs, storage).packs;
}

export function upsertSavedStudyPack(
  existing: SavedStudyPack[],
  result: GeneratedStudyPackResponse,
  id: string = createSavedPackId(result),
  savedAt: string = new Date().toISOString(),
  storage: StorageLike | null = getDefaultStorage()
): { savedPack: SavedStudyPack; packs: SavedStudyPack[]; storageError: string | null } {
  const savedPack: SavedStudyPack = {
    id,
    savedAt,
    result,
    masteredCardIndices: [],
    revisedSummaryIndices: [],
    latestQuizAccuracy: null,
    latestQuizCompletedAt: null,
  };

  const withoutDuplicate = existing.filter((item) => item.id !== id);
  const { packs: nextPacks, error: storageError } = persistPacksSafely(
    [savedPack, ...withoutDuplicate],
    storage
  );
  return { savedPack, packs: nextPacks, storageError };
}

export function updateSavedPackMastered(
  existing: SavedStudyPack[],
  packId: string,
  masteredCardIndices: number[],
  storage: StorageLike | null = getDefaultStorage()
): SavedStudyPack[] {
  const uniqueSorted = Array.from(
    new Set(masteredCardIndices.filter((n) => Number.isInteger(n) && n >= 0))
  ).sort((a, b) => a - b);

  const nextPacks = existing.map((item) =>
    item.id === packId
      ? { ...item, masteredCardIndices: uniqueSorted }
      : item
  );

  return persistPacks(nextPacks, storage);
}

export function updateSavedPackRevised(
  existing: SavedStudyPack[],
  packId: string,
  revisedSummaryIndices: number[],
  storage: StorageLike | null = getDefaultStorage()
): SavedStudyPack[] {
  const uniqueSorted = Array.from(
    new Set(revisedSummaryIndices.filter((n) => Number.isInteger(n) && n >= 0))
  ).sort((a, b) => a - b);

  const nextPacks = existing.map((item) =>
    item.id === packId
      ? { ...item, revisedSummaryIndices: uniqueSorted }
      : item
  );

  return persistPacks(nextPacks, storage);
}

export function updateSavedPackQuizScore(
  existing: SavedStudyPack[],
  packId: string,
  accuracyPercent: number,
  completedAt: string = new Date().toISOString(),
  storage: StorageLike | null = getDefaultStorage()
): SavedStudyPack[] {
  const clamped = Math.max(0, Math.min(100, Math.round(accuracyPercent)));
  const nextPacks = existing.map((item) =>
    item.id === packId
      ? {
          ...item,
          latestQuizAccuracy: clamped,
          latestQuizCompletedAt: completedAt,
        }
      : item
  );

  return persistPacks(nextPacks, storage);
}

export function deleteSavedStudyPack(
  existing: SavedStudyPack[],
  packId: string,
  storage: StorageLike | null = getDefaultStorage()
): SavedStudyPack[] {
  const nextPacks = existing.filter((item) => item.id !== packId);
  return persistPacks(nextPacks, storage);
}
