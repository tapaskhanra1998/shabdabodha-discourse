import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  generateDiscourseShabdabodha,
  getModelCapabilities,
} from './server/shabdabodhaService.js';
import { loadReferenceDataset } from './server/datasetParser.js';
import {
  clearGitHubSessionCookie,
  createGitHubAuthUrl,
  exchangeGitHubCallback,
  getGitHubAuthStatus,
  getGitHubSession,
  listGitHubRepos,
  saveReadmeToGitHub,
  saveRecordsToGitHub,
  setGitHubSessionCookie,
  verifySameOriginMutation,
} from './server/githubService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const HOST = '0.0.0.0';

function safeInlineJson(val: unknown): string {
  return JSON.stringify(val).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/model-capabilities', (_req: Request, res: Response) => {
    res.json(getModelCapabilities());
  });

  app.get('/api/reference-dataset', (req: Request, res: Response) => {
    const allEntries = loadReferenceDataset();
    const query = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const categoryFilter =
      typeof req.query.category === 'string' ? req.query.category.trim() : '';

    const categoryMap = new Map<string, { number: number; label: string; count: number }>();
    for (const entry of allEntries) {
      const existing = categoryMap.get(entry.categoryLabel);
      if (existing) {
        existing.count += 1;
      } else {
        categoryMap.set(entry.categoryLabel, {
          number: entry.categoryNumber,
          label: entry.categoryLabel,
          count: 1,
        });
      }
    }

    const filtered = allEntries.filter((entry) => {
      if (categoryFilter && entry.categoryLabel !== categoryFilter) {
        return false;
      }
      if (!query) return true;
      return (
        entry.id.toLowerCase().includes(query) ||
        entry.sanskritSentence.toLowerCase().includes(query) ||
        entry.englishTranslation.toLowerCase().includes(query) ||
        entry.sentenceMapping.toLowerCase().includes(query) ||
        entry.categoryLabel.toLowerCase().includes(query)
      );
    });

    res.json({
      totalCount: allEntries.length,
      categories: Array.from(categoryMap.values()).sort((a, b) => a.number - b.number),
      entries: filtered,
    });
  });

  app.post('/api/shabdabodha/generate', async (req: Request, res: Response) => {
    try {
      const {
        sanskritInput,
        systemPrompt,
        fewShotExample,
        tunedOutputOverride,
        preferredView,
        modelMode,
        notationStyle,
      } = req.body ?? {};

      if (typeof sanskritInput !== 'string' || !sanskritInput.trim()) {
        res.status(400).json({ error: 'Input Sanskrit sentences are required.' });
        return;
      }

      const result = await generateDiscourseShabdabodha({
        sanskritInput,
        systemPrompt: typeof systemPrompt === 'string' ? systemPrompt : undefined,
        fewShotExample: typeof fewShotExample === 'string' ? fewShotExample : undefined,
        tunedOutputOverride:
          typeof tunedOutputOverride === 'string' ? tunedOutputOverride : undefined,
        preferredView:
          preferredView === 'Nyaya' || preferredView === 'Vyakarana' ? preferredView : 'auto',
        modelMode:
          modelMode === 'tuned' || modelMode === 'base' ? modelMode : 'auto',
        notationStyle: notationStyle === 'compact' ? 'compact' : 'hierarchical',
      });

      res.json(result);
    } catch (err: unknown) {
      let message =
        err instanceof Error ? err.message : 'Failed to generate discourse Shabdabodha.';
      try {
        const parsedErr = JSON.parse(message) as { error?: { message?: string; code?: number } };
        if (parsedErr?.error?.message) {
          message = parsedErr.error.message;
        }
      } catch {
        // Message is already plain text
      }
      const statusCode =
        message.includes('403') || message.includes('PERMISSION_DENIED')
          ? 403
          : message.includes('404') || message.includes('NOT_FOUND')
            ? 404
            : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
              ? 429
              : message.includes('503') || message.includes('UNAVAILABLE') || message.includes('high demand')
                ? 503
                : 500;
      res.status(statusCode).json({ error: message });
    }
  });

  // GitHub OAuth & Repository Save Routes
  app.get('/api/auth/github/status', (req: Request, res: Response) => {
    res.json(getGitHubAuthStatus(req));
  });

  app.get('/api/auth/github/url', (req: Request, res: Response) => {
    try {
      const url = createGitHubAuthUrl(req);
      res.json({ url });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'GitHub OAuth is not configured.';
      res.status(400).json({ error: message });
    }
  });

  const handleOAuthCallback = async (req: Request, res: Response) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const oauthError =
      typeof req.query.error_description === 'string'
        ? req.query.error_description
        : typeof req.query.error === 'string'
          ? req.query.error
          : '';

    if (oauthError) {
      res.status(400).type('html').send(`<!doctype html>
<html>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #0f172a;">
    <h2 style="font-size: 16px; margin-bottom: 8px;">GitHub Authorization Cancelled</h2>
    <p id="err" style="font-size: 14px; color: #475569;"></p>
    <script>
      document.getElementById('err').textContent = ${safeInlineJson(oauthError)};
    </script>
  </body>
</html>`);
      return;
    }

    if (!code || !state) {
      res.status(400).type('html').send(`<!doctype html>
<html>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #0f172a;">
    <h2 style="font-size: 16px;">Missing authorization code or state.</h2>
  </body>
</html>`);
      return;
    }

    try {
      const { sessionId } = await exchangeGitHubCallback(code, state);
      setGitHubSessionCookie(res, sessionId);
      res.type('html').send(`<!doctype html>
<html>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #0f172a;">
    <p style="font-size: 14px;">GitHub connected. This window will close automatically...</p>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
  </body>
</html>`);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'GitHub authorization failed.';
      res.status(400).type('html').send(`<!doctype html>
<html>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #0f172a;">
    <h2 style="font-size: 16px; margin-bottom: 8px;">GitHub Authorization Error</h2>
    <p id="err" style="font-size: 14px; color: #991b1b;"></p>
    <script>
      document.getElementById('err').textContent = ${safeInlineJson(msg)};
    </script>
  </body>
</html>`);
    }
  };

  app.get('/auth/github/callback', handleOAuthCallback);
  app.get('/auth/github/callback/', handleOAuthCallback);

  app.post('/api/auth/github/logout', (req: Request, res: Response) => {
    if (!verifySameOriginMutation(req)) {
      res.status(403).json({ error: 'Cross-origin request rejected.' });
      return;
    }
    clearGitHubSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/github/repos', async (req: Request, res: Response) => {
    const session = getGitHubSession(req);
    if (!session) {
      res.status(401).json({ error: 'Not connected to GitHub.' });
      return;
    }
    try {
      const repos = await listGitHubRepos(session.accessToken);
      res.json({ repos });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to list GitHub repositories.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/github/save', async (req: Request, res: Response) => {
    if (!verifySameOriginMutation(req)) {
      res.status(403).json({ error: 'Cross-origin request rejected.' });
      return;
    }
    const session = getGitHubSession(req);
    if (!session) {
      res.status(401).json({ error: 'Please connect your GitHub account first.' });
      return;
    }

    try {
      const { owner, repo, branch, filePath, commitMessage, format, records } =
        req.body ?? {};
      if (
        typeof owner !== 'string' ||
        typeof repo !== 'string' ||
        typeof branch !== 'string' ||
        typeof filePath !== 'string' ||
        !Array.isArray(records)
      ) {
        res.status(400).json({
          error: 'owner, repo, branch, filePath, and records array are required.',
        });
        return;
      }

      const saveResult = await saveRecordsToGitHub(session.accessToken, {
        owner,
        repo,
        branch,
        filePath,
        commitMessage: typeof commitMessage === 'string' ? commitMessage : '',
        format:
          format === 'overwrite-json' || format === 'markdown'
            ? format
            : 'merge-json',
        records,
      });

      res.json(saveResult);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to commit corrected data to GitHub.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/github/save-readme', async (req: Request, res: Response) => {
    if (!verifySameOriginMutation(req)) {
      res.status(403).json({ error: 'Cross-origin request rejected.' });
      return;
    }
    const session = getGitHubSession(req);
    if (!session) {
      res.status(401).json({ error: 'Please connect your GitHub account first.' });
      return;
    }

    try {
      const { owner, repo, branch, commitMessage } = req.body ?? {};
      if (
        typeof owner !== 'string' ||
        typeof repo !== 'string' ||
        typeof branch !== 'string'
      ) {
        res.status(400).json({ error: 'owner, repo, and branch are required.' });
        return;
      }

      const saveResult = await saveReadmeToGitHub(session.accessToken, {
        owner,
        repo,
        branch,
        commitMessage: typeof commitMessage === 'string' ? commitMessage : undefined,
      });

      res.json(saveResult);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to publish README.md to GitHub.';
      res.status(400).json({ error: msg });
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
