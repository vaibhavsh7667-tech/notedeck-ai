import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBlobPath,
  handleUploadPdf,
  hasPdfMagicHeaderBytes,
  isAllowedContainerName,
  MAX_UPLOAD_PDF_BYTES,
  sanitizePdfFileName,
} from './blobStorage.ts';

const VALID_PDF_BYTES = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n', 'ascii');

test('sanitizePdfFileName strips traversal paths, unsafe characters, and enforces .pdf extension', () => {
  assert.equal(sanitizePdfFileName('../../secret/My Lecture (1).pdf'), 'My-Lecture-1.pdf');
  assert.equal(sanitizePdfFileName('notes%2Fchapter%202.pdf'), 'chapter-2.pdf');
  assert.equal(sanitizePdfFileName('..\\\\evil"name\r\n.pdf'), 'evil-name.pdf');
  assert.equal(sanitizePdfFileName('   '), 'study-notes.pdf');
  assert.equal(sanitizePdfFileName('physics_ch1'), 'physics_ch1.pdf');
});

test('hasPdfMagicHeaderBytes verifies %PDF- magic header and rejects non-PDF payloads', () => {
  assert.equal(hasPdfMagicHeaderBytes(VALID_PDF_BYTES), true);
  assert.equal(hasPdfMagicHeaderBytes(Buffer.concat([Buffer.from('  \n'), VALID_PDF_BYTES])), true);
  assert.equal(hasPdfMagicHeaderBytes(Buffer.from('<html><script>alert(1)</script></html>')), false);
  assert.equal(hasPdfMagicHeaderBytes(Buffer.alloc(0)), false);
});

test('buildBlobPath generates UTC date-prefixed UUID paths and validates container names', () => {
  const fixedDate = new Date('2027-01-01T10:00:00.000Z');
  assert.equal(
    buildBlobPath('physics.pdf', fixedDate, 'abc-123'),
    '2027/01/01/abc-123-physics.pdf'
  );
  assert.equal(isAllowedContainerName('uploaded-pdfs'), true);
  assert.equal(isAllowedContainerName('Invalid_Name'), false);
  assert.equal(isAllowedContainerName('a'), false);
});

test('handleUploadPdf rejects non-PDF, empty, and oversized files with clean HTTP codes', async () => {
  const nonPdfExt = await handleUploadPdf({
    contentType: 'application/pdf',
    fileName: 'notes.txt',
    buffer: VALID_PDF_BYTES,
  });
  assert.equal(nonPdfExt.status, 400);

  const badMime = await handleUploadPdf({
    contentType: 'text/html',
    fileName: 'notes.pdf',
    buffer: VALID_PDF_BYTES,
  });
  assert.equal(badMime.status, 400);

  const badMagic = await handleUploadPdf({
    contentType: 'application/pdf',
    fileName: 'fake.pdf',
    buffer: Buffer.from('not a pdf document at all'),
  });
  assert.equal(badMagic.status, 400);

  const emptyFile = await handleUploadPdf({
    contentType: 'application/pdf',
    fileName: 'empty.pdf',
    buffer: Buffer.alloc(0),
  });
  assert.equal(emptyFile.status, 400);

  const tooLarge = await handleUploadPdf({
    contentType: 'application/pdf',
    fileName: 'huge.pdf',
    buffer: Buffer.concat([VALID_PDF_BYTES, Buffer.alloc(MAX_UPLOAD_PDF_BYTES)]),
  });
  assert.equal(tooLarge.status, 413);
});

test('handleUploadPdf returns 503 when AZURE_STORAGE_CONNECTION_STRING is unset', async () => {
  const res = await handleUploadPdf(
    {
      contentType: 'application/pdf',
      fileName: 'lecture.pdf',
      buffer: VALID_PDF_BYTES,
    },
    { connectionString: '' }
  );
  assert.equal(res.status, 503);
  assert.equal('error' in res.body && res.body.error.code, 'BLOB_STORAGE_NOT_CONFIGURED');
});

test('handleUploadPdf uploads valid PDFs to private container with attachment headers', async () => {
  let createdContainer = false;
  let capturedBlobName = '';
  let capturedOptions: Record<string, unknown> | undefined;

  const res = await handleUploadPdf(
    {
      contentType: 'application/pdf',
      fileName: '../../Lecture 04.pdf',
      buffer: VALID_PDF_BYTES,
    },
    {
      connectionString: 'DefaultEndpointsProtocol=https;AccountName=test;AccountKey=test;EndpointSuffix=core.windows.net',
      containerName: 'notedeck-pdfs',
      now: () => new Date('2027-01-01T12:00:00.000Z'),
      generateId: () => 'uuid-999',
      createContainerClient: () => ({
        createIfNotExists: async () => {
          createdContainer = true;
        },
        getBlockBlobClient: (blobName: string) => {
          capturedBlobName = blobName;
          return {
            uploadData: async (_data, options) => {
              capturedOptions = options as Record<string, unknown>;
            },
          };
        },
      }),
    }
  );

  assert.equal(res.status, 201);
  assert.equal(createdContainer, true);
  assert.equal(capturedBlobName, '2027/01/01/uuid-999-Lecture-04.pdf');
  const headers = capturedOptions?.blobHTTPHeaders as Record<string, string>;
  assert.equal(headers.blobContentType, 'application/pdf');
  assert.equal(headers.blobContentDisposition, 'attachment; filename="Lecture-04.pdf"');
  if ('blobName' in res.body) {
    assert.equal(res.body.containerName, 'notedeck-pdfs');
    assert.equal(res.body.fileName, 'Lecture-04.pdf');
    assert.equal(res.body.sizeBytes, VALID_PDF_BYTES.length);
  } else {
    assert.fail('Expected 201 upload response');
  }
});
