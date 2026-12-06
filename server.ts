import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  generateDiscourseShabdabodha,
  getModelCapabilities,
} from './server/shabdabodhaService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const HOST = '0.0.0.0';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/model-capabilities', (_req: Request, res: Response) => {
    res.json(getModelCapabilities());
  });

  app.post('/api/shabdabodha/generate', async (req: Request, res: Response) => {
    try {
      const { sanskritInput, systemPrompt, fewShotExample, preferredView, modelMode } =
        req.body ?? {};

      if (typeof sanskritInput !== 'string' || !sanskritInput.trim()) {
        res.status(400).json({ error: 'Input Sanskrit sentences are required.' });
        return;
      }

      const result = await generateDiscourseShabdabodha({
        sanskritInput,
        systemPrompt: typeof systemPrompt === 'string' ? systemPrompt : undefined,
        fewShotExample: typeof fewShotExample === 'string' ? fewShotExample : undefined,
        preferredView:
          preferredView === 'Nyaya' || preferredView === 'Vyakarana' ? preferredView : 'auto',
        modelMode:
          modelMode === 'tuned' || modelMode === 'base' ? modelMode : 'auto',
      });

      res.json(result);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to generate discourse Shabdabodha.';
      const statusCode =
        message.includes('403') || message.includes('PERMISSION_DENIED')
          ? 403
          : message.includes('404') || message.includes('NOT_FOUND')
            ? 404
            : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
              ? 429
              : 500;
      res.status(statusCode).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`Shabdabodha Discourse server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
