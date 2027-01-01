import { z } from 'zod';

export const MIN_EXTRACTED_TEXT_CHARS = 100;
export const MAX_MODEL_TEXT_CHARS = 25_000;
export const MAX_REQUEST_TEXT_CHARS = 140_000;
export const MAX_REQUEST_BODY_LIMIT = '150kb';
export const MAX_REQUEST_BODY_BYTES = 150 * 1024; // 150 KB

export const DifficultySchema = z.enum(['Easy', 'Medium', 'Hard']);
export const McqCountSchema = z.union([z.literal(5), z.literal(10), z.literal(15)]);
export const FlashcardCountSchema = z.union([z.literal(5), z.literal(10)]);
export const SummaryModeSchema = z.enum(['quick', 'detailed']);

export const GenerateConfigSchema = z.object({
  difficulty: DifficultySchema,
  mcqCount: McqCountSchema,
  flashcardCount: FlashcardCountSchema,
  summaryMode: SummaryModeSchema.optional().default('quick'),
});

export const GenerateRequestSchema = z.object({
  fileName: z
    .string()
    .trim()
    .min(1, 'File name cannot be empty.')
    .max(255, 'File name is too long.')
    .optional(),
  fileSizeBytes: z
    .number()
    .int()
    .positive()
    .max(10 * 1024 * 1024, 'File size exceeds the 10 MB PDF limit.')
    .optional(),
  pageCount: z.number().int().positive().max(2000).optional(),
  characterCount: z.number().int().nonnegative().optional(),
  wordCount: z.number().int().nonnegative().optional(),
  extractedText: z
    .string({ error: 'extractedText must be a string.' })
    .trim()
    .min(1, 'Extracted text is empty. Please upload a PDF with selectable text.')
    .min(
      MIN_EXTRACTED_TEXT_CHARS,
      `Extracted text must be at least ${MIN_EXTRACTED_TEXT_CHARS} characters long.`
    )
    .max(
      MAX_REQUEST_TEXT_CHARS,
      `Extracted text exceeds the maximum allowed payload size of ${MAX_REQUEST_TEXT_CHARS.toLocaleString('en-US')} characters.`
    ),
  config: GenerateConfigSchema,
});

export type GenerateRequestInput = z.infer<typeof GenerateRequestSchema>;

export const FlashcardSchema = z.object({
  question: z.string().trim().min(1, 'Flashcard question cannot be empty.'),
  answer: z.string().trim().min(1, 'Flashcard answer cannot be empty.'),
});

export const McqSchema = z.object({
  question: z.string().trim().min(1, 'MCQ question cannot be empty.'),
  options: z
    .array(z.string().trim().min(1, 'MCQ option cannot be empty.'))
    .length(4, 'Each MCQ must contain exactly 4 options.'),
  correctIndex: z
    .number()
    .int('correctIndex must be an integer.')
    .min(0, 'correctIndex must be between 0 and 3.')
    .max(3, 'correctIndex must be between 0 and 3.'),
  explanation: z.string().trim().min(1, 'MCQ explanation cannot be empty.'),
});

export const ImportantPointCategorySchema = z.enum([
  'Definition',
  'Key Rule',
  'Exam Tip',
  'Fact',
]);

export const ImportantPointSchema = z.object({
  title: z.string().trim().min(1, 'Important point title cannot be empty.'),
  detail: z.string().trim().min(1, 'Important point detail cannot be empty.'),
  category: ImportantPointCategorySchema,
});

export const FormulaSchema = z.object({
  name: z.string().trim().min(1, 'Formula name cannot be empty.'),
  expression: z.string().trim().min(1, 'Formula expression cannot be empty.'),
  variables: z.string().trim().min(1, 'Formula variables breakdown cannot be empty.'),
  usage: z.string().trim().min(1, 'Formula usage cannot be empty.'),
});

export const ExamQuestionMarksSchema = z.enum(['2 Marks', '5 Marks']);

export const ExamQuestionSchema = z.object({
  question: z.string().trim().min(1, 'Exam question cannot be empty.'),
  marks: ExamQuestionMarksSchema,
  modelAnswer: z.string().trim().min(1, 'Model answer cannot be empty.'),
  keyPoints: z
    .array(z.string().trim().min(1, 'Key point cannot be empty.'))
    .min(1, 'Each exam question must include at least 1 key point.'),
});

export const BaseStudyPackContentSchema = z.object({
  overview: z
    .string()
    .trim()
    .min(1, 'Overview cannot be empty.'),
  summary: z
    .array(z.string().trim().min(1, 'Summary bullet cannot be empty.'))
    .min(5, 'Summary must contain at least 5 key bullet points.')
    .max(12, 'Summary must contain at most 12 key bullet points.'),
  importantPoints: z
    .array(ImportantPointSchema)
    .min(3, 'Important points must contain at least 3 items.')
    .max(8, 'Important points must contain at most 8 items.'),
  formulas: z.array(FormulaSchema),
  examQuestions: z
    .array(ExamQuestionSchema)
    .min(3, 'Exam questions must contain at least 3 items.')
    .max(5, 'Exam questions must contain at most 5 items.'),
  flashcards: z.array(FlashcardSchema).min(1),
  mcqs: z.array(McqSchema).min(1),
});

export function getSummaryBulletBounds(summaryMode: 'quick' | 'detailed' = 'quick'): {
  min: number;
  max: number;
} {
  return summaryMode === 'detailed' ? { min: 8, max: 12 } : { min: 5, max: 8 };
}

export function createStudyPackContentSchema(expected: {
  mcqCount: number;
  flashcardCount: number;
  summaryMode?: 'quick' | 'detailed';
}) {
  const bounds = getSummaryBulletBounds(expected.summaryMode ?? 'quick');
  return BaseStudyPackContentSchema.superRefine((data, ctx) => {
    if (data.summary.length < bounds.min || data.summary.length > bounds.max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['summary'],
        message: `Expected ${bounds.min} to ${bounds.max} summary points for "${expected.summaryMode ?? 'quick'}" mode, received ${data.summary.length}.`,
      });
    }
    if (data.flashcards.length !== expected.flashcardCount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['flashcards'],
        message: `Expected exactly ${expected.flashcardCount} flashcards, received ${data.flashcards.length}.`,
      });
    }
    if (data.mcqs.length !== expected.mcqCount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mcqs'],
        message: `Expected exactly ${expected.mcqCount} MCQs, received ${data.mcqs.length}.`,
      });
    }
  });
}

export type ImportantPointCategory = z.infer<typeof ImportantPointCategorySchema>;
export type ImportantPointItem = z.infer<typeof ImportantPointSchema>;
export type FormulaItem = z.infer<typeof FormulaSchema>;
export type ExamQuestionMarks = z.infer<typeof ExamQuestionMarksSchema>;
export type ExamQuestionItem = z.infer<typeof ExamQuestionSchema>;
export type StudyPackContent = z.infer<typeof BaseStudyPackContentSchema>;

export interface TextProcessingInfo {
  truncated: boolean;
  originalCharCount: number;
  processedCharCount: number;
  omittedCharCount: number;
  maxAllowedChars: number;
  chunkCount: number;
  strategy: 'full' | 'sampled-chunks';
}

export interface GenerateStudyPackSuccessResponse {
  studyPack: StudyPackContent;
  meta: {
    model: string;
    fileName: string | null;
    difficulty: GenerateRequestInput['config']['difficulty'];
    summaryMode: GenerateRequestInput['config']['summaryMode'];
    mcqCount: number;
    flashcardCount: number;
    generatedAt: string;
    textProcessing: TextProcessingInfo;
  };
  warnings: string[];
}

export interface GenerateStudyPackErrorResponse {
  error: {
    code:
      | 'INVALID_JSON'
      | 'VALIDATION_ERROR'
      | 'PAYLOAD_TOO_LARGE'
      | 'MISSING_API_KEY'
      | 'INVALID_API_KEY'
      | 'RATE_LIMITED'
      | 'MODEL_OUTPUT_INVALID'
      | 'UPSTREAM_ERROR';
    message: string;
    details?: string[];
  };
}

/**
 * Splits long text into paragraph-aligned chunks up to `maxChars` total.
 * When notes exceed 25,000 characters, selects evenly spaced chunks across the
 * start, middle, and end of the document so key concepts from the entire PDF
 * remain represented without failing silently.
 */
export function prepareStudyText(
  rawText: string,
  maxChars: number = MAX_MODEL_TEXT_CHARS
): {
  text: string;
  info: TextProcessingInfo;
  warning: string | null;
} {
  const normalized = rawText.trim();
  const originalCharCount = normalized.length;

  if (originalCharCount <= maxChars) {
    return {
      text: normalized,
      info: {
        truncated: false,
        originalCharCount,
        processedCharCount: originalCharCount,
        omittedCharCount: 0,
        maxAllowedChars: maxChars,
        chunkCount: 1,
        strategy: 'full',
      },
      warning: null,
    };
  }

  // Build paragraph-friendly chunks around ~4,000 characters each.
  const targetChunkSize = Math.min(4_000, Math.floor(maxChars / 4));
  const rawParagraphs = normalized.split(/\n{2,}/).filter((p) => p.trim().length > 0);

  const chunks: string[] = [];
  let current = '';

  const pushOversizedParagraph = (paragraph: string) => {
    let offset = 0;
    while (offset < paragraph.length) {
      let end = Math.min(offset + targetChunkSize, paragraph.length);
      if (end < paragraph.length) {
        const lastSpace = paragraph.lastIndexOf(' ', end);
        if (lastSpace > offset + Math.floor(targetChunkSize * 0.6)) {
          end = lastSpace;
        }
      }
      chunks.push(paragraph.slice(offset, end).trim());
      offset = end;
    }
  };

  for (const para of rawParagraphs) {
    if (para.length > targetChunkSize) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      pushOversizedParagraph(para);
      continue;
    }

    const candidate = current ? `${current}\n\n${para}` : para;
    if (candidate.length > targetChunkSize && current) {
      chunks.push(current);
      current = para;
    } else {
      current = candidate;
    }
  }
  if (current) {
    chunks.push(current);
  }

  const separator = '\n\n[...]\n\n';
  const selectedIndices: number[] = [];
  const maxSelectableChunks = Math.max(
    1,
    Math.floor((maxChars + separator.length) / (targetChunkSize + separator.length))
  );
  const desiredCount = Math.min(chunks.length, maxSelectableChunks);

  if (desiredCount === 1) {
    selectedIndices.push(0);
  } else {
    for (let i = 0; i < desiredCount; i++) {
      const idx = Math.round((i * (chunks.length - 1)) / (desiredCount - 1));
      if (!selectedIndices.includes(idx)) {
        selectedIndices.push(idx);
      }
    }
  }

  // Greedily assemble selected chunks while strictly staying within maxChars.
  let assembled = '';
  let includedChunkCount = 0;

  for (const idx of selectedIndices) {
    const chunk = chunks[idx];
    const addition = assembled ? `${separator}${chunk}` : chunk;
    if (assembled.length + addition.length <= maxChars) {
      assembled += addition;
      includedChunkCount += 1;
    } else {
      const remainingBudget = maxChars - assembled.length - (assembled ? separator.length : 0);
      if (remainingBudget >= 200) {
        const sliced = chunk.slice(0, remainingBudget);
        const lastSpace = sliced.lastIndexOf(' ');
        const safeSlice = lastSpace > 120 ? sliced.slice(0, lastSpace) : sliced;
        assembled = assembled ? `${assembled}${separator}${safeSlice.trim()}` : safeSlice.trim();
        includedChunkCount += 1;
      }
      break;
    }
  }

  // Guarantee non-empty strictly bounded string even in degenerate edge cases.
  if (!assembled) {
    assembled = normalized.slice(0, maxChars).trim();
    includedChunkCount = 1;
  }

  const processedCharCount = assembled.length;
  const omittedCharCount = Math.max(0, originalCharCount - processedCharCount);
  const warning = `Your notes contain ${originalCharCount.toLocaleString('en-US')} characters, which exceeds the ${maxChars.toLocaleString('en-US')}-character limit. We sampled ${includedChunkCount} representative sections (${processedCharCount.toLocaleString('en-US')} characters processed, ${omittedCharCount.toLocaleString('en-US')} omitted) across the beginning, middle, and end of your document.`;

  return {
    text: assembled,
    info: {
      truncated: true,
      originalCharCount,
      processedCharCount,
      omittedCharCount,
      maxAllowedChars: maxChars,
      chunkCount: includedChunkCount,
      strategy: 'sampled-chunks',
    },
    warning,
  };
}

export function buildStudyPackResponseSchema(config: {
  mcqCount: number;
  flashcardCount: number;
  summaryMode?: 'quick' | 'detailed';
}) {
  const summaryMode = config.summaryMode ?? 'quick';
  const summaryBounds = getSummaryBulletBounds(summaryMode);

  return {
    type: 'object',
    properties: {
      overview: {
        type: 'string',
        description:
          'A crisp 2 to 3 sentence high-level takeaway summarizing the main scope and thesis of the uploaded study notes.',
      },
      summary: {
        type: 'array',
        minItems: summaryBounds.min,
        maxItems: summaryBounds.max,
        items: { type: 'string' },
        description:
          summaryMode === 'detailed'
            ? '8 to 12 deeper, structured concept explanations covering mechanisms, nuances, and relationships from the study notes.'
            : '5 to 8 concise exam-eve revision bullet points capturing the core concepts from the study notes.',
      },
      importantPoints: {
        type: 'array',
        minItems: 3,
        maxItems: 8,
        items: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: 'Short label for the definition, rule, tip, or key fact.',
            },
            detail: {
              type: 'string',
              description: 'Clear, accurate explanation strictly grounded in the source notes.',
            },
            category: {
              type: 'string',
              enum: ['Definition', 'Key Rule', 'Exam Tip', 'Fact'],
              description: 'Classification of this high-priority highlight.',
            },
          },
          required: ['title', 'detail', 'category'],
        },
        description:
          '3 to 8 high-priority definitions, rules, exam tips, or facts strictly taken from the source notes.',
      },
      formulas: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: 'Name of the equation, law, or formula.',
            },
            expression: {
              type: 'string',
              description:
                'Clean, readable mathematical, scientific, or code formula reconstructed strictly from the source notes.',
            },
            variables: {
              type: 'string',
              description: 'Clear breakdown of each symbol, variable, or parameter appearing in the expression.',
            },
            usage: {
              type: 'string',
              description: 'When and how to apply this formula based strictly on the notes.',
            },
          },
          required: ['name', 'expression', 'variables', 'usage'],
        },
        description:
          'Formulas that actually appear in the source notes. Return an empty array [] if no mathematical, scientific, or code formulas are present. Never invent formulas.',
      },
      examQuestions: {
        type: 'array',
        minItems: 3,
        maxItems: 5,
        items: {
          type: 'object',
          properties: {
            question: {
              type: 'string',
              description: 'A subjective viva or written exam question strictly grounded in the source notes.',
            },
            marks: {
              type: 'string',
              enum: ['2 Marks', '5 Marks'],
              description: 'Weightage of the question: "2 Marks" (short answer) or "5 Marks" (structured longer answer).',
            },
            modelAnswer: {
              type: 'string',
              description: 'A clear, well-structured model answer strictly supported by the notes.',
            },
            keyPoints: {
              type: 'array',
              minItems: 2,
              maxItems: 5,
              items: { type: 'string' },
              description: '2 to 5 essential scoring points an examiner looks for in the answer.',
            },
          },
          required: ['question', 'marks', 'modelAnswer', 'keyPoints'],
        },
        description:
          '3 to 5 subjective viva or written exam questions with model answers and grading key points grounded strictly in the source notes.',
      },
      flashcards: {
        type: 'array',
        minItems: config.flashcardCount,
        maxItems: config.flashcardCount,
        items: {
          type: 'object',
          properties: {
            question: {
              type: 'string',
              description: 'A clear, focused front-of-card recall prompt.',
            },
            answer: {
              type: 'string',
              description: 'A concise, accurate back-of-card answer grounded in the notes.',
            },
          },
          required: ['question', 'answer'],
        },
      },
      mcqs: {
        type: 'array',
        minItems: config.mcqCount,
        maxItems: config.mcqCount,
        items: {
          type: 'object',
          properties: {
            question: {
              type: 'string',
              description: 'Multiple-choice question stem grounded in the study notes.',
            },
            options: {
              type: 'array',
              minItems: 4,
              maxItems: 4,
              items: { type: 'string' },
              description: 'Exactly 4 distinct answer choices.',
            },
            correctIndex: {
              type: 'integer',
              minimum: 0,
              maximum: 3,
              description: 'Zero-based index (0, 1, 2, or 3) of the single correct option.',
            },
            explanation: {
              type: 'string',
              description: 'Brief explanation stating why the correct answer is right.',
            },
          },
          required: ['question', 'options', 'correctIndex', 'explanation'],
        },
      },
    },
    required: [
      'overview',
      'summary',
      'importantPoints',
      'formulas',
      'examQuestions',
      'flashcards',
      'mcqs',
    ],
  };
}
