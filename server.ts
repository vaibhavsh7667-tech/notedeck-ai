import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  handleUploadPdf,
  MAX_UPLOAD_PDF_BYTES,
  UPLOAD_RATE_LIMIT_MAX_REQUESTS,
} from './server/blobStorage.ts';
import { handleGenerateStudyPack } from './server/generateStudyPack.ts';
import {
  formatRetryAfterMessage,
  IpRateLimiter,
  RATE_LIMIT_WINDOW_MS,
} from './server/rateLimit.ts';
import { MAX_REQUEST_BODY_LIMIT } from './server/schemas.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 8080;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const generateRateLimiter = new IpRateLimiter();
  const uploadRateLimiter = new IpRateLimiter(
    UPLOAD_RATE_LIMIT_MAX_REQUESTS,
    RATE_LIMIT_WINDOW_MS
  );

  // Strict 150kb JSON body limit to prevent oversized payload abuse
  app.use(express.json({ limit: MAX_REQUEST_BODY_LIMIT }));

  // Raw PDF upload parser limited to 10 MB strictly on /api/upload-pdf
  app.use(
    '/api/upload-pdf',
    express.raw({
      type: ['application/pdf', 'application/octet-stream'],
      limit: MAX_UPLOAD_PDF_BYTES,
    })
  );

  // Clean JSON parsing & oversized body error handling for API routes
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api/')) {
      next(err);
      return;
    }

    const bodyErr = err as { type?: string; status?: number };
    if (bodyErr?.type === 'entity.too.large' || bodyErr?.status === 413) {
      const isUploadRoute = req.path.startsWith('/api/upload-pdf');
      res.status(413).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: isUploadRoute
            ? 'PDF file exceeds the 10 MB maximum upload size.'
            : 'Request body exceeds the 150 KB maximum size limit. Try selecting a smaller page range before generating.',
        },
      });
      return;
    }

    if (err instanceof SyntaxError && bodyErr?.status === 400) {
      res.status(400).json({
        error: {
          code: 'INVALID_JSON',
          message: 'Request body must be valid JSON.',
        },
      });
      return;
    }

    next(err);
  });

  app.post('/api/generate', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const decision = generateRateLimiter.check(clientIp);

    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSeconds));
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: formatRetryAfterMessage(decision.retryAfterSeconds),
        },
      });
      return;
    }

    res.setHeader('X-RateLimit-Remaining', String(decision.remaining));
    const result = await handleGenerateStudyPack(req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/upload-pdf', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const decision = uploadRateLimiter.check(clientIp);

    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSeconds));
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: formatRetryAfterMessage(
            decision.retryAfterSeconds,
            UPLOAD_RATE_LIMIT_MAX_REQUESTS
          ),
        },
      });
      return;
    }

    res.setHeader('X-RateLimit-Remaining', String(decision.remaining));
    const rawFileNameHeader = req.headers['x-file-name'];
    const fileName = Array.isArray(rawFileNameHeader)
      ? rawFileNameHeader[0]
      : rawFileNameHeader;

    const result = await handleUploadPdf({
      contentType: req.headers['content-type'],
      fileName,
      buffer: req.body,
    });
    res.status(result.status).json(result.body);
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path === '/api' || req.path.startsWith('/api/')) {
        res.status(404).json({
          error: {
            code: 'NOT_FOUND',
            message: 'API route not found.',
          },
        });
        return;
      }

      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `NoteDeck server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
