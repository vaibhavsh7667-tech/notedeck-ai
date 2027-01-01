import { BlobServiceClient } from '@azure/storage-blob';
import crypto from 'node:crypto';
import path from 'node:path';

export const MAX_UPLOAD_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
export const DEFAULT_BLOB_CONTAINER_NAME = 'uploaded-pdfs';
export const UPLOAD_RATE_LIMIT_MAX_REQUESTS = 20;

const PDF_MAGIC_PREFIX = Buffer.from('%PDF-', 'ascii');
const MAGIC_HEADER_SCAN_BYTES = 1024;

export interface UploadPdfInput {
  contentType?: string;
  fileName?: string;
  buffer: unknown;
}

export interface UploadPdfSuccessResponse {
  blobName: string;
  containerName: string;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface UploadPdfErrorResponse {
  error: {
    code:
      | 'INVALID_FILE_TYPE'
      | 'EMPTY_FILE'
      | 'PAYLOAD_TOO_LARGE'
      | 'BLOB_STORAGE_NOT_CONFIGURED'
      | 'UPLOAD_FAILED'
      | 'RATE_LIMITED';
    message: string;
  };
}

export interface UploadPdfResult {
  status: number;
  body: UploadPdfSuccessResponse | UploadPdfErrorResponse;
}

export interface BlobContainerLike {
  createIfNotExists: () => Promise<unknown>;
  getBlockBlobClient: (blobName: string) => {
    uploadData: (
      data: Buffer,
      options?: {
        blobHTTPHeaders?: {
          blobContentType?: string;
          blobContentDisposition?: string;
        };
        metadata?: Record<string, string>;
      }
    ) => Promise<unknown>;
  };
}

export interface UploadPdfDependencies {
  connectionString?: string;
  containerName?: string;
  now?: () => Date;
  generateId?: () => string;
  createContainerClient?: (
    connectionString: string,
    containerName: string
  ) => BlobContainerLike;
}

function safeDecodeFileName(rawName: string): string {
  try {
    return decodeURIComponent(rawName);
  } catch {
    return rawName;
  }
}

export function sanitizePdfFileName(rawName?: string): string {
  const decoded = safeDecodeFileName((rawName ?? '').trim());
  const baseName = path.posix.basename(decoded.replace(/\\/g, '/'));
  const withoutExt = baseName.replace(/\.pdf$/i, '');
  const slug = withoutExt
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-._]+|[-._]+$/g, '')
    .slice(0, 80);

  return `${slug || 'study-notes'}.pdf`;
}

export function hasPdfMagicHeaderBytes(buffer: Buffer): boolean {
  if (buffer.length < PDF_MAGIC_PREFIX.length) {
    return false;
  }
  const head = buffer.subarray(0, Math.min(buffer.length, MAGIC_HEADER_SCAN_BYTES));
  return head.indexOf(PDF_MAGIC_PREFIX) !== -1;
}

export function buildBlobPath(
  sanitizedFileName: string,
  now: Date = new Date(),
  id: string = crypto.randomUUID()
): string {
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}/${month}/${day}/${id}-${sanitizedFileName}`;
}

export function isAllowedContainerName(name: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/.test(name);
}

function defaultCreateContainerClient(
  connectionString: string,
  containerName: string
): BlobContainerLike {
  const serviceClient = BlobServiceClient.fromConnectionString(connectionString);
  return serviceClient.getContainerClient(containerName);
}

export function validateUploadedPdf(input: UploadPdfInput):
  | { ok: true; buffer: Buffer; fileName: string }
  | { ok: false; result: UploadPdfResult } {
  const rawName = (input.fileName ?? '').trim();
  if (rawName) {
    const decoded = safeDecodeFileName(rawName);
    const baseName = path.posix.basename(decoded.replace(/\\/g, '/'));
    if (baseName && !baseName.toLowerCase().endsWith('.pdf')) {
      return {
        ok: false,
        result: {
          status: 400,
          body: {
            error: {
              code: 'INVALID_FILE_TYPE',
              message: 'Only .pdf files can be uploaded to storage.',
            },
          },
        },
      };
    }
  }

  const normalizedContentType = (input.contentType ?? '').split(';')[0].trim().toLowerCase();
  if (
    normalizedContentType &&
    normalizedContentType !== 'application/pdf' &&
    normalizedContentType !== 'application/octet-stream'
  ) {
    return {
      ok: false,
      result: {
        status: 400,
        body: {
          error: {
            code: 'INVALID_FILE_TYPE',
            message: 'Upload content type must be application/pdf.',
          },
        },
      },
    };
  }

  if (!Buffer.isBuffer(input.buffer) || input.buffer.length === 0) {
    return {
      ok: false,
      result: {
        status: 400,
        body: {
          error: {
            code: 'EMPTY_FILE',
            message: 'The uploaded PDF file is empty.',
          },
        },
      },
    };
  }

  if (input.buffer.length > MAX_UPLOAD_PDF_BYTES) {
    return {
      ok: false,
      result: {
        status: 413,
        body: {
          error: {
            code: 'PAYLOAD_TOO_LARGE',
            message: 'PDF file exceeds the 10 MB maximum upload size.',
          },
        },
      },
    };
  }

  if (!hasPdfMagicHeaderBytes(input.buffer)) {
    return {
      ok: false,
      result: {
        status: 400,
        body: {
          error: {
            code: 'INVALID_FILE_TYPE',
            message: 'Invalid PDF header. Please upload a real, uncorrupted PDF document.',
          },
        },
      },
    };
  }

  return {
    ok: true,
    buffer: input.buffer,
    fileName: sanitizePdfFileName(rawName),
  };
}

export async function handleUploadPdf(
  input: UploadPdfInput,
  deps: UploadPdfDependencies = {}
): Promise<UploadPdfResult> {
  const validated = validateUploadedPdf(input);
  if (!validated.ok) {
    return validated.result;
  }

  const connectionString = (
    deps.connectionString ??
    process.env.AZURE_STORAGE_CONNECTION_STRING ??
    ''
  ).trim();

  if (!connectionString) {
    return {
      status: 503,
      body: {
        error: {
          code: 'BLOB_STORAGE_NOT_CONFIGURED',
          message:
            'Azure Blob Storage is not configured on this server (AZURE_STORAGE_CONNECTION_STRING missing).',
        },
      },
    };
  }

  const requestedContainer = (
    deps.containerName ??
    process.env.AZURE_STORAGE_CONTAINER_NAME ??
    DEFAULT_BLOB_CONTAINER_NAME
  )
    .trim()
    .toLowerCase();

  const containerName = isAllowedContainerName(requestedContainer)
    ? requestedContainer
    : DEFAULT_BLOB_CONTAINER_NAME;

  const now = (deps.now ?? (() => new Date()))();
  const id = (deps.generateId ?? (() => crypto.randomUUID()))();
  const blobName = buildBlobPath(validated.fileName, now, id);
  const uploadedAt = now.toISOString();

  try {
    const createClient = deps.createContainerClient ?? defaultCreateContainerClient;
    const containerClient = createClient(connectionString, containerName);
    // Create container with default private access (never anonymous public read).
    await containerClient.createIfNotExists();

    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    await blockBlobClient.uploadData(validated.buffer, {
      blobHTTPHeaders: {
        blobContentType: 'application/pdf',
        blobContentDisposition: `attachment; filename="${validated.fileName}"`,
      },
      metadata: {
        originalname: validated.fileName,
        uploadedat: uploadedAt,
      },
    });

    return {
      status: 201,
      body: {
        blobName,
        containerName,
        fileName: validated.fileName,
        sizeBytes: validated.buffer.length,
        uploadedAt,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Azure Blob upload failed:', message.slice(0, 240));
    return {
      status: 502,
      body: {
        error: {
          code: 'UPLOAD_FAILED',
          message:
            'Unable to upload the PDF to Azure Blob Storage right now. Please try again later.',
        },
      },
    };
  }
}
