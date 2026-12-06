import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import type {
  GitHubAuthStatus,
  GitHubRepoInfo,
  GitHubSaveResponse,
  GitHubUser,
  StagedCorpusRecord,
} from '../src/types/shabdabodha.js';

interface GitHubSession {
  accessToken: string;
  user: GitHubUser;
  createdAt: number;
}

interface PendingOAuthState {
  createdAt: number;
  redirectUri: string;
}

const SESSION_COOKIE_NAME = 'shabdabodha_gh_sid';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const STATE_TTL_MS = 1000 * 60 * 10; // 10 minutes

const sessions = new Map<string, GitHubSession>();
const pendingStates = new Map<string, PendingOAuthState>();

function pruneExpired() {
  const now = Date.now();
  for (const [k, v] of sessions.entries()) {
    if (now - v.createdAt > SESSION_TTL_MS) sessions.delete(k);
  }
  for (const [k, v] of pendingStates.entries()) {
    if (now - v.createdAt > STATE_TTL_MS) pendingStates.delete(k);
  }
}

export function getGitHubOAuthConfig(): {
  clientId: string | null;
  clientSecret: string | null;
  configured: boolean;
} {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim() || null;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim() || null;
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

export function resolveBaseOrigin(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)
    ?.split(',')[0]
    ?.trim();
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)
    ?.split(',')[0]
    ?.trim();
  const host = forwardedHost || req.get('host') || 'localhost:3000';
  const proto = forwardedProto || (host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export function createGitHubAuthUrl(req: Request): string {
  pruneExpired();
  const { clientId, configured } = getGitHubOAuthConfig();
  if (!configured || !clientId) {
    throw new Error(
      'GitHub OAuth is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in Settings > Secrets.'
    );
  }

  const origin = resolveBaseOrigin(req);
  const redirectUri = `${origin}/auth/github/callback`;
  const state = crypto.randomBytes(24).toString('hex');

  pendingStates.set(state, {
    createdAt: Date.now(),
    redirectUri,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'repo read:user',
    state,
  });

  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function getGitHubSession(req: Request): GitHubSession | null {
  pruneExpired();
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[SESSION_COOKIE_NAME];
  if (!sid) return null;
  return sessions.get(sid) ?? null;
}

export function getGitHubAuthStatus(req: Request): GitHubAuthStatus {
  const { configured } = getGitHubOAuthConfig();
  const session = getGitHubSession(req);
  if (!session) {
    return {
      connected: false,
      oauthConfigured: configured,
    };
  }
  return {
    connected: true,
    oauthConfigured: configured,
    user: session.user,
  };
}

export function setGitHubSessionCookie(res: Response, sid: string) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(sid)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  );
}

export function clearGitHubSessionCookie(req: Request, res: Response) {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[SESSION_COOKIE_NAME];
  if (sid) {
    sessions.delete(sid);
  }
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

export function verifySameOriginMutation(req: Request): boolean {
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'XMLHttpRequest') return true;

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.get('host');
  if (!origin || !host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

export async function exchangeGitHubCallback(
  code: string,
  state: string
): Promise<{ sessionId: string; user: GitHubUser }> {
  pruneExpired();
  const pending = pendingStates.get(state);
  if (!pending) {
    throw new Error('OAuth state expired or invalid. Please retry connecting to GitHub.');
  }
  pendingStates.delete(state);

  const { clientId, clientSecret, configured } = getGitHubOAuthConfig();
  if (!configured || !clientId || !clientSecret) {
    throw new Error('GitHub OAuth credentials are missing on the server.');
  }

  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'shabdabodha-discourse-app',
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: pending.redirectUri,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`GitHub token exchange failed (${tokenRes.status}).`);
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!tokenData.access_token) {
    throw new Error(
      tokenData.error_description || tokenData.error || 'GitHub did not return an access token.'
    );
  }

  const userRes = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'shabdabodha-discourse-app',
    },
  });

  if (!userRes.ok) {
    throw new Error(`Failed to fetch GitHub user profile (${userRes.status}).`);
  }

  const userJson = (await userRes.json()) as {
    login: string;
    name?: string | null;
    avatar_url?: string;
  };

  const user: GitHubUser = {
    login: userJson.login,
    name: userJson.name ?? null,
    avatarUrl: userJson.avatar_url ?? '',
  };

  const sessionId = crypto.randomBytes(32).toString('hex');
  sessions.set(sessionId, {
    accessToken: tokenData.access_token,
    user,
    createdAt: Date.now(),
  });

  return { sessionId, user };
}

export async function listGitHubRepos(accessToken: string): Promise<GitHubRepoInfo[]> {
  const res = await fetch(
    'https://api.github.com/user/repos?sort=updated&per_page=60&affiliation=owner,collaborator,organization_member',
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'shabdabodha-discourse-app',
      },
    }
  );

  if (!res.ok) {
    throw new Error(`GitHub repositories fetch failed (${res.status}).`);
  }

  const rawRepos = (await res.json()) as Array<{
    full_name: string;
    name: string;
    owner?: { login?: string };
    default_branch?: string;
    private?: boolean;
    permissions?: { push?: boolean };
  }>;

  const mapped = rawRepos
    .filter((r) => r.permissions?.push !== false)
    .map((r) => ({
      fullName: r.full_name,
      owner: r.owner?.login || r.full_name.split('/')[0] || '',
      name: r.name,
      defaultBranch: r.default_branch || 'main',
      private: Boolean(r.private),
    }));

  // Prioritize tapaskhanra1998/shabdabodha-discourse if available
  mapped.sort((a, b) => {
    const aTarget = a.fullName.toLowerCase() === 'tapaskhanra1998/shabdabodha-discourse' ? -1 : 0;
    const bTarget = b.fullName.toLowerCase() === 'tapaskhanra1998/shabdabodha-discourse' ? -1 : 0;
    return aTarget - bTarget;
  });

  return mapped;
}

function validateRepoIdentifier(value: string, label: string) {
  if (!/^[A-Za-z0-9_.-]{1,100}$/.test(value)) {
    throw new Error(`Invalid ${label}.`);
  }
}

function validateBranchName(branch: string) {
  if (
    !branch ||
    branch.length > 120 ||
    branch.includes('..') ||
    branch.startsWith('/') ||
    branch.endsWith('/') ||
    /[\s~^:?*\[\]\\]/.test(branch)
  ) {
    throw new Error('Invalid branch name.');
  }
}

function normalizeSafeRepoFilePath(rawPath: string): string {
  const cleaned = rawPath.trim().replace(/^\/+/, '');
  if (!cleaned || cleaned.length > 240) {
    throw new Error('Repository file path is required.');
  }
  const segments = cleaned.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || /[\0<>:"|?*]/.test(seg)) {
      throw new Error('File path contains invalid path segments.');
    }
  }
  return segments.join('/');
}

function formatCorpusMarkdown(records: StagedCorpusRecord[]): string {
  const lines: string[] = [
    '# Shabdabodha Discourse Annotated Corpus',
    '',
    'Developed by Tapas Khanra · Guidance: Prof. Malhar Kulkarni',
    `Updated: ${new Date().toISOString()}`,
    `Records: ${records.length}`,
    '',
  ];

  records.forEach((rec, idx) => {
    const d = rec.data;
    lines.push(`## Record ${idx + 1}: ${rec.recordId}`);
    lines.push(`- Created: ${rec.createdAt}`);
    lines.push(`- Model: ${d.modelUsed}`);
    lines.push(`- Notation: ${d.notationStyle || 'hierarchical'}`);
    if (d.correction?.isEdited) {
      lines.push(
        `- Corrected By: ${d.correction.correctedBy || 'Tapas Khanra'} (${d.correction.correctedAt || rec.createdAt})`
      );
      if (d.correction.correctionNotes) {
        lines.push(`- Correction Notes: ${d.correction.correctionNotes}`);
      }
    }
    lines.push('');
    lines.push('### Input Discourse');
    lines.push(d.inputText);
    lines.push('');
    lines.push('### Section I: Sentence Level (Vākya {} · मुख्य-विशेष्यता)');
    for (const s of d.sentences) {
      lines.push(`#### ${s.sentenceId}: ${s.sanskritText}`);
      if (s.englishTranslation) lines.push(`Translation: ${s.englishTranslation}`);
      if (s.sentenceHead) lines.push(`Sentence Head (मुख्य-विशेष्यता): ${s.sentenceHead}`);
      if (s.morphologicalAnalysis) {
        lines.push('');
        lines.push('Morphological Analysis:');
        lines.push(s.morphologicalAnalysis);
      }
      if (s.karakaMapping) {
        lines.push('');
        lines.push('Kāraka Mapping:');
        lines.push(s.karakaMapping);
      }
      lines.push('');
      lines.push('Word-Level Mapping (Pada () · sb_words):');
      for (const w of s.sbWords) {
        lines.push(
          `- ${w.wordId} (${w.constituents}): ${w.sanskritMeaning} — ${w.englishMeaning}`
        );
      }
      lines.push('');
      lines.push(`sb_sentence (Vākya {}): ${s.sbSentence}`);
      if (s.sentenceMeaningEnglish) {
        lines.push(`Sentence Meaning: ${s.sentenceMeaningEnglish}`);
      }
      if (s.explanation) {
        lines.push(`Explanation: ${s.explanation}`);
      }
      lines.push('');
    }
    lines.push('### Section II: Discourse Level (Mahāvākya [] · प्र-मुख्य-विशेष्यता)');
    lines.push(`sb_discourse: ${d.sbDiscourse}`);
    lines.push(`Semantic Head (प्र-मुख्य-विशेष्यता): ${d.discourseHead}`);
    if (d.superDiscourseHead) {
      lines.push(`Super-Discourse Connector (प्र-प्र-मुख्य-विशेष्यता): ${d.superDiscourseHead}`);
    }
    if (d.discourseSummaryEnglish) {
      lines.push(`English Summary: ${d.discourseSummaryEnglish}`);
    }
    if (d.discourseExplanation) {
      lines.push(`Discourse Explanation: ${d.discourseExplanation}`);
    }
    if (d.transitions.length > 0) {
      lines.push('');
      lines.push('Discourse Transitions:');
      for (const t of d.transitions) {
        lines.push(
          `- ${t.fromSentence} -> ${t.toSentence} [${t.appliedView} | ${t.relationNameSanskrit}]: ${t.coreferenceResolution || ''} — ${t.explanation}`
        );
      }
    }
    lines.push('');
    lines.push('---');
    lines.push('');
  });

  return lines.join('\n');
}

export async function saveRecordsToGitHub(
  accessToken: string,
  input: {
    owner: string;
    repo: string;
    branch: string;
    filePath: string;
    commitMessage: string;
    format: 'merge-json' | 'overwrite-json' | 'markdown';
    records: StagedCorpusRecord[];
  }
): Promise<GitHubSaveResponse> {
  validateRepoIdentifier(input.owner, 'repository owner');
  validateRepoIdentifier(input.repo, 'repository name');
  validateBranchName(input.branch);
  const safePath = normalizeSafeRepoFilePath(input.filePath);

  if (!Array.isArray(input.records) || input.records.length === 0) {
    throw new Error('At least one generated or corrected record is required to save.');
  }

  const encodedPath = safePath.split('/').map(encodeURIComponent).join('/');
  const contentsUrl = `https://api.github.com/repos/${encodeURIComponent(input.owner)}/${encodeURIComponent(input.repo)}/contents/${encodedPath}`;

  let existingSha: string | undefined;
  let existingRecords: StagedCorpusRecord[] = [];

  const getRes = await fetch(`${contentsUrl}?ref=${encodeURIComponent(input.branch)}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'shabdabodha-discourse-app',
    },
  });

  if (getRes.ok) {
    const existingData = (await getRes.json()) as {
      sha?: string;
      content?: string;
      encoding?: string;
    };
    existingSha = existingData.sha;
    if (
      input.format === 'merge-json' &&
      existingData.content &&
      existingData.encoding === 'base64'
    ) {
      try {
        const decoded = Buffer.from(existingData.content, 'base64').toString('utf-8');
        const parsed = JSON.parse(decoded) as
          | { records?: StagedCorpusRecord[] }
          | StagedCorpusRecord[];
        if (Array.isArray(parsed)) {
          existingRecords = parsed;
        } else if (parsed && Array.isArray(parsed.records)) {
          existingRecords = parsed.records;
        }
      } catch {
        // Existing file is not JSON array; replace cleanly while preserving sha
      }
    }
  } else if (getRes.status !== 404) {
    const errText = await getRes.text();
    throw new Error(`Unable to check destination file on GitHub (${getRes.status}): ${errText}`);
  }

  let mergedRecords = input.records;
  if (input.format === 'merge-json' && existingRecords.length > 0) {
    const byId = new Map<string, StagedCorpusRecord>();
    for (const r of existingRecords) {
      if (r && r.recordId) byId.set(r.recordId, r);
    }
    for (const r of input.records) {
      byId.set(r.recordId, r);
    }
    mergedRecords = Array.from(byId.values());
  }

  const contentString =
    input.format === 'markdown'
      ? formatCorpusMarkdown(mergedRecords)
      : JSON.stringify(
          {
            datasetName: 'Shabdabodha Discourse Corpus',
            developedBy: 'Tapas Khanra',
            guidance: 'Prof. Malhar Kulkarni',
            updatedAt: new Date().toISOString(),
            totalRecords: mergedRecords.length,
            records: mergedRecords,
          },
          null,
          2
        );

  const commitMessage =
    input.commitMessage.trim() ||
    `Add ${input.records.length} corrected Shabdabodha discourse record(s)`;

  const putRes = await fetch(contentsUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'shabdabodha-discourse-app',
    },
    body: JSON.stringify({
      message: commitMessage,
      content: Buffer.from(contentString, 'utf-8').toString('base64'),
      branch: input.branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errBody = await putRes.text();
    throw new Error(`GitHub save failed (${putRes.status}): ${errBody}`);
  }

  const putJson = (await putRes.json()) as {
    content?: { html_url?: string; path?: string };
    commit?: { html_url?: string };
  };

  return {
    commitUrl: putJson.commit?.html_url || '',
    htmlUrl: putJson.content?.html_url || '',
    filePath: putJson.content?.path || safePath,
    recordsCount: mergedRecords.length,
    branch: input.branch,
    repo: `${input.owner}/${input.repo}`,
  };
}

export async function saveReadmeToGitHub(
  accessToken: string,
  input: {
    owner: string;
    repo: string;
    branch: string;
    commitMessage?: string;
  }
): Promise<GitHubSaveResponse> {
  const fs = await import('node:fs');
  const path = await import('node:path');

  validateRepoIdentifier(input.owner, 'repository owner');
  validateRepoIdentifier(input.repo, 'repository name');
  validateBranchName(input.branch);

  const readmePath = path.resolve(process.cwd(), 'README.md');
  if (!fs.existsSync(readmePath)) {
    throw new Error('README.md was not found in the workspace.');
  }
  const readmeContent = fs.readFileSync(readmePath, 'utf-8');

  const contentsUrl = `https://api.github.com/repos/${encodeURIComponent(input.owner)}/${encodeURIComponent(input.repo)}/contents/README.md`;

  let existingSha: string | undefined;
  const getRes = await fetch(`${contentsUrl}?ref=${encodeURIComponent(input.branch)}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'shabdabodha-discourse-app',
    },
  });

  if (getRes.ok) {
    const existingData = (await getRes.json()) as { sha?: string };
    existingSha = existingData.sha;
  } else if (getRes.status !== 404) {
    const errText = await getRes.text();
    throw new Error(`Unable to inspect README.md on GitHub (${getRes.status}): ${errText}`);
  }

  const putRes = await fetch(contentsUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'shabdabodha-discourse-app',
    },
    body: JSON.stringify({
      message: input.commitMessage?.trim() || 'Add README.md for Shabdabodha Discourse',
      content: Buffer.from(readmeContent, 'utf-8').toString('base64'),
      branch: input.branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errBody = await putRes.text();
    throw new Error(`GitHub README commit failed (${putRes.status}): ${errBody}`);
  }

  const putJson = (await putRes.json()) as {
    content?: { html_url?: string; path?: string };
    commit?: { html_url?: string };
  };

  return {
    commitUrl: putJson.commit?.html_url || '',
    htmlUrl: putJson.content?.html_url || '',
    filePath: putJson.content?.path || 'README.md',
    recordsCount: 1,
    branch: input.branch,
    repo: `${input.owner}/${input.repo}`,
  };
}
