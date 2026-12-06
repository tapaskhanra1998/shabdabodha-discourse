import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  GitBranch,
  Loader2,
  LogOut,
  Save,
  X,
} from 'lucide-react';

export function GitHubIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}
import type {
  GitHubAuthStatus,
  GitHubRepoInfo,
  GitHubSaveResponse,
  StagedCorpusRecord,
} from '../types/shabdabodha';

interface GitHubSaveModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRecord: StagedCorpusRecord | null;
  stagedRecords: StagedCorpusRecord[];
  onSaveSuccess?: (savedRecordIds: string[]) => void;
}

export function GitHubSaveModal({
  isOpen,
  onClose,
  currentRecord,
  stagedRecords,
  onSaveSuccess,
}: GitHubSaveModalProps) {
  const [authStatus, setAuthStatus] = useState<GitHubAuthStatus | null>(null);
  const [repos, setRepos] = useState<GitHubRepoInfo[]>([]);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveResult, setSaveResult] = useState<GitHubSaveResponse | null>(null);

  const [selectedRepoFull, setSelectedRepoFull] = useState('tapaskhanra1998/shabdabodha-discourse');
  const [branch, setBranch] = useState('main');
  const [filePath, setFilePath] = useState('data/shabdabodha_discourse_corpus.json');
  const [format, setFormat] = useState<'merge-json' | 'overwrite-json' | 'markdown'>('merge-json');
  const [scope, setScope] = useState<'all-staged' | 'current-only'>('all-staged');
  const [commitMessage, setCommitMessage] = useState(
    'Save corrected Shabdabodha discourse annotations'
  );

  const fetchAuthStatus = async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/auth/github/status');
      if (res.ok) {
        const data = (await res.json()) as GitHubAuthStatus;
        setAuthStatus(data);
        return data;
      }
    } catch {
      // Ignore transient failure
    } finally {
      setLoadingStatus(false);
    }
    return null;
  };

  const fetchRepos = async () => {
    setLoadingRepos(true);
    try {
      const res = await fetch('/api/github/repos');
      if (res.ok) {
        const data = (await res.json()) as { repos: GitHubRepoInfo[] };
        setRepos(data.repos || []);
        if (data.repos && data.repos.length > 0) {
          const preferred =
            data.repos.find(
              (r) => r.fullName.toLowerCase() === 'tapaskhanra1998/shabdabodha-discourse'
            ) || data.repos[0];
          setSelectedRepoFull(preferred.fullName);
          setBranch(preferred.defaultBranch || 'main');
        }
      }
    } catch {
      // Handled when saving
    } finally {
      setLoadingRepos(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSaveResult(null);
    if (stagedRecords.length === 0 && currentRecord) {
      setScope('current-only');
    } else if (stagedRecords.length > 0) {
      setScope('all-staged');
    }
    fetchAuthStatus().then((status) => {
      if (status?.connected) {
        fetchRepos();
      }
    });
  }, [isOpen, currentRecord, stagedRecords.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleMessage = (event: MessageEvent) => {
      const originAllowed =
        event.origin === window.location.origin ||
        event.origin.endsWith('.run.app') ||
        event.origin.startsWith('http://localhost') ||
        event.origin.startsWith('http://127.0.0.1');
      if (!originAllowed) return;

      if (event.data && event.data.type === 'OAUTH_AUTH_SUCCESS') {
        setIsConnecting(false);
        setError(null);
        fetchAuthStatus().then((status) => {
          if (status?.connected) {
            fetchRepos();
          }
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isOpen]);

  const handleConnectGitHub = async () => {
    setError(null);
    setIsConnecting(true);
    try {
      const res = await fetch('/api/auth/github/url');
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Unable to start GitHub OAuth flow.');
      }

      const popup = window.open(
        data.url,
        'github_oauth_popup',
        'width=620,height=720,menubar=no,toolbar=no,status=no'
      );
      if (!popup) {
        throw new Error(
          'Popup window was blocked by your browser. Please allow popups for this site and try again.'
        );
      }

      const pollClosed = window.setInterval(() => {
        if (popup.closed) {
          window.clearInterval(pollClosed);
          setIsConnecting(false);
        }
      }, 600);
    } catch (err: unknown) {
      setIsConnecting(false);
      setError(err instanceof Error ? err.message : 'GitHub connection failed.');
    }
  };

  const handleDisconnect = async () => {
    await fetch('/api/auth/github/logout', {
      method: 'POST',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    setRepos([]);
    await fetchAuthStatus();
  };

  const recordsToSave = (() => {
    if (scope === 'current-only') {
      return currentRecord ? [currentRecord] : [];
    }
    const combined = new Map<string, StagedCorpusRecord>();
    for (const r of stagedRecords) {
      combined.set(r.recordId, r);
    }
    if (currentRecord) {
      combined.set(currentRecord.recordId, currentRecord);
    }
    return Array.from(combined.values());
  })();

  const handleCommitToGitHub = async () => {
    if (recordsToSave.length === 0) {
      setError('Generate or stage at least one Śābdabodha record before saving.');
      return;
    }

    const parts = selectedRepoFull.trim().split('/');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      setError('Select or enter a valid repository in owner/repo format.');
      return;
    }

    setError(null);
    setSaveResult(null);
    setIsSaving(true);

    try {
      const res = await fetch('/api/github/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          owner: parts[0],
          repo: parts[1],
          branch: branch.trim() || 'main',
          filePath: filePath.trim(),
          commitMessage: commitMessage.trim(),
          format,
          records: recordsToSave,
        }),
      });

      const payload = (await res.json()) as GitHubSaveResponse & { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || `GitHub save failed (${res.status})`);
      }

      setSaveResult(payload);
      onSaveSuccess?.(recordsToSave.map((r) => r.recordId));
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to commit corrected data to GitHub.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const [isPublishingReadme, setIsPublishingReadme] = useState(false);

  const handlePublishReadme = async () => {
    const parts = selectedRepoFull.trim().split('/');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      setError('Select or enter a valid repository in owner/repo format.');
      return;
    }

    setError(null);
    setSaveResult(null);
    setIsPublishingReadme(true);

    try {
      const res = await fetch('/api/github/save-readme', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          owner: parts[0],
          repo: parts[1],
          branch: branch.trim() || 'main',
          commitMessage: 'Add README.md for Shabdabodha Discourse',
        }),
      });

      const payload = (await res.json()) as GitHubSaveResponse & { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || `Failed to publish README.md (${res.status})`);
      }

      setSaveResult(payload);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to publish README.md to GitHub.'
      );
    } finally {
      setIsPublishingReadme(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-save-title"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <GitHubIcon className="w-5 h-5 text-slate-900" />
            <h2
              id="github-save-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Save Corrected Śābdabodha to GitHub
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close GitHub save dialog"
            className="p-1 text-slate-500 hover:text-slate-900 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm">
          {/* Connection Status */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
            {loadingStatus ? (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Checking GitHub authorization...</span>
              </div>
            ) : authStatus?.connected && authStatus.user ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {authStatus.user.avatarUrl && (
                    <img
                      src={authStatus.user.avatarUrl}
                      alt={authStatus.user.login}
                      className="w-8 h-8 rounded border border-slate-200"
                    />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Connected as @{authStatus.user.login}
                    </div>
                    {authStatus.user.name && (
                      <div className="text-xs text-slate-500">{authStatus.user.name}</div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      GitHub Account Authorization Required
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Connect via GitHub OAuth to commit corrected corpus records or
                      README.md directly to your repository.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleConnectGitHub}
                    disabled={isConnecting}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {isConnecting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <GitHubIcon className="w-3.5 h-3.5" />
                    )}
                    <span>Connect GitHub</span>
                  </button>
                </div>

                {authStatus && !authStatus.oauthConfigured && (
                  <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded p-2.5 leading-relaxed">
                    GitHub OAuth keys (<span className="font-mono-notation">GITHUB_CLIENT_ID</span>{' '}
                    and <span className="font-mono-notation">GITHUB_CLIENT_SECRET</span>) are not
                    set in Settings &rarr; Secrets yet. Add a GitHub OAuth App with callback URL{' '}
                    <span className="font-mono-notation break-all">
                      {window.location.origin}/auth/github/callback
                    </span>
                    .
                  </p>
                )}
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2.5 text-xs text-red-900">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          {saveResult && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-md space-y-2 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>
                  Committed {saveResult.filePath} to {saveResult.repo} ({saveResult.branch})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                {saveResult.htmlUrl && (
                  <a
                    href={saveResult.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-800 hover:underline font-medium"
                  >
                    <span>View {saveResult.filePath}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {saveResult.commitUrl && (
                  <a
                    href={saveResult.commitUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-800 hover:underline font-medium"
                  >
                    <span>View Commit</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Save Configuration */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Records to Commit
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setScope('all-staged')}
                  className={`px-3 py-2 text-xs font-medium rounded border text-left ${
                    scope === 'all-staged'
                      ? 'border-blue-800 bg-blue-50/50 text-blue-950'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  All Corrected + Current ({recordsToSave.length || stagedRecords.length})
                </button>
                <button
                  type="button"
                  disabled={!currentRecord}
                  onClick={() => setScope('current-only')}
                  className={`px-3 py-2 text-xs font-medium rounded border text-left disabled:opacity-50 ${
                    scope === 'current-only'
                      ? 'border-blue-800 bg-blue-50/50 text-blue-950'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Current Analysis Only ({currentRecord ? 1 : 0})
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="gh-repo-select"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Repository (owner/repo)
                </label>
                {repos.length > 0 ? (
                  <select
                    id="gh-repo-select"
                    value={selectedRepoFull}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedRepoFull(val);
                      const found = repos.find((r) => r.fullName === val);
                      if (found) setBranch(found.defaultBranch || 'main');
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                  >
                    {repos.map((r) => (
                      <option key={r.fullName} value={r.fullName}>
                        {r.fullName} {r.private ? '(private)' : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="gh-repo-select"
                    type="text"
                    value={selectedRepoFull}
                    onChange={(e) => setSelectedRepoFull(e.target.value)}
                    placeholder="tapaskhanra1998/shabdabodha-discourse"
                    className="w-full px-3 py-2 text-xs font-mono-notation bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                  />
                )}
                {loadingRepos && (
                  <div className="text-xs text-slate-500 mt-1">Loading repositories...</div>
                )}
              </div>

              <div>
                <label
                  htmlFor="gh-branch-input"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Branch
                </label>
                <div className="relative">
                  <GitBranch className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="gh-branch-input"
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full pl-8 pr-2.5 py-2 text-xs font-mono-notation bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="gh-format-select"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Dataset Format
                </label>
                <select
                  id="gh-format-select"
                  value={format}
                  onChange={(e) => {
                    const next = e.target.value as
                      | 'merge-json'
                      | 'overwrite-json'
                      | 'markdown';
                    setFormat(next);
                    if (next === 'markdown' && filePath.endsWith('.json')) {
                      setFilePath(filePath.replace(/\.json$/, '.md'));
                    } else if (next !== 'markdown' && filePath.endsWith('.md')) {
                      setFilePath(filePath.replace(/\.md$/, '.json'));
                    }
                  }}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                >
                  <option value="merge-json">Merge into JSON Corpus (Append)</option>
                  <option value="overwrite-json">Overwrite JSON File</option>
                  <option value="markdown">Annotated Markdown Document</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="gh-path-input"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Repository File Path
                </label>
                <input
                  id="gh-path-input"
                  type="text"
                  value={filePath}
                  onChange={(e) => setFilePath(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-notation bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="gh-commit-msg"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Commit Message
              </label>
              <input
                id="gh-commit-msg"
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handlePublishReadme}
            disabled={!authStatus?.connected || isPublishingReadme || isSaving}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md hover:bg-slate-100 disabled:opacity-50 transition-colors"
          >
            {isPublishingReadme ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            <span>Publish README.md</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleCommitToGitHub}
              disabled={!authStatus?.connected || isSaving || isPublishingReadme || recordsToSave.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-800 rounded-md hover:bg-blue-900 disabled:opacity-50 transition-colors"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Commit Records</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
