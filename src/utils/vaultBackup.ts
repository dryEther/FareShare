import { Expense, Group, Member, Settlement, User } from '../types';
import { decryptJsonVault, encryptJsonVault } from './crypto';

export interface FareShareBackupPayload {
  version: '3.0';
  exportedAt: string;
  user: User;
  groups: Group[];
  friends: Member[];
  expenses: Expense[];
  settlements: Settlement[];
}

export interface GitHubBackupConfig {
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
  token: string; // Kept strictly in memory — never persisted to localStorage or sent to FareShare's server
}

export function supportsLocalFileSystemAccess(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker === 'function' &&
    typeof (window as unknown as { showOpenFilePicker?: unknown }).showOpenFilePicker === 'function'
  );
}

export function buildBackupPayload(params: {
  user: User;
  groups: Group[];
  friends: Member[];
  expenses: Expense[];
  settlements: Settlement[];
}): FareShareBackupPayload {
  return {
    version: '3.0',
    exportedAt: new Date().toISOString(),
    user: params.user,
    groups: params.groups,
    friends: params.friends,
    expenses: params.expenses,
    settlements: params.settlements,
  };
}

/**
 * Encrypts the full workspace client-side and triggers a portable file download
 * that can be saved locally or to any cloud drive (iCloud, Google Drive, OneDrive, Dropbox).
 */
export async function downloadEncryptedVault(
  payload: FareShareBackupPayload,
  passphrase: string
): Promise<string> {
  const encryptedJson = await encryptJsonVault(payload, passphrase);
  const blob = new Blob([encryptedJson], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const filename = `fareshare-vault-${new Date().toISOString().split('T')[0]}.fareshare.enc.json`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}

/**
 * Parses either an encrypted FareShare vault (AES-256-GCM) or a legacy plaintext JSON backup.
 */
export async function parseBackupContent(
  rawText: string,
  passphrase?: string
): Promise<FareShareBackupPayload> {
  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('The selected file is not a valid FareShare backup.');
  }

  if (parsed?.format === 'fareshare-vault-v1') {
    if (!passphrase || !passphrase.trim()) {
      throw new Error('This backup is encrypted. Please enter your vault passphrase to restore it.');
    }
    const decrypted = await decryptJsonVault<FareShareBackupPayload>(rawText, passphrase);
    return normalizeRestoredPayload(decrypted);
  }

  return normalizeRestoredPayload(parsed);
}

function normalizeRestoredPayload(raw: any): FareShareBackupPayload {
  if (!raw || !Array.isArray(raw.groups) || !Array.isArray(raw.expenses)) {
    throw new Error('Backup file is missing groups or expenses data.');
  }
  return {
    version: '3.0',
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
    user: raw.user,
    groups: Array.isArray(raw.groups) ? raw.groups : [],
    friends: Array.isArray(raw.friends) ? raw.friends : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    settlements: Array.isArray(raw.settlements) ? raw.settlements : [],
  };
}

/**
 * Saves an encrypted vault directly into a user-selected file in any local folder,
 * cloud-synced folder (iCloud Drive, Google Drive Desktop, OneDrive), or local Git repo.
 */
export async function saveEncryptedVaultToPickedFile(
  payload: FareShareBackupPayload,
  passphrase: string,
  existingHandle?: any
): Promise<{ handle: any; fileName: string }> {
  const encryptedJson = await encryptJsonVault(payload, passphrase);
  let handle = existingHandle;
  if (!handle) {
    const picker = (window as unknown as { showSaveFilePicker: (opts: any) => Promise<any> })
      .showSaveFilePicker;
    handle = await picker({
      suggestedName: 'fareshare-vault.enc.json',
      types: [
        {
          description: 'FareShare Encrypted Vault',
          accept: { 'application/json': ['.json'] },
        },
      ],
    });
  }

  const writable = await handle.createWritable();
  await writable.write(encryptedJson);
  await writable.close();
  return { handle, fileName: handle.name || 'fareshare-vault.enc.json' };
}

export async function loadEncryptedVaultFromPickedFile(
  passphrase: string
): Promise<{ payload: FareShareBackupPayload; handle: any; fileName: string }> {
  const picker = (window as unknown as { showOpenFilePicker: (opts: any) => Promise<any[]> })
    .showOpenFilePicker;
  const [handle] = await picker({
    multiple: false,
    types: [
      {
        description: 'FareShare Backup',
        accept: { 'application/json': ['.json'] },
      },
    ],
  });
  const file = await handle.getFile();
  const text = await file.text();
  const payload = await parseBackupContent(text, passphrase);
  return { payload, handle, fileName: file.name };
}

function encodeUtf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeBase64ToUtf8(base64: string): string {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function validateGitHubConfig(cfg: GitHubBackupConfig): {
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
  token: string;
} {
  const owner = cfg.owner.trim();
  const repo = cfg.repo.trim();
  const branch = (cfg.branch || 'main').trim();
  const filePath = (cfg.filePath || 'fareshare-vault.enc.json').trim().replace(/^\/+/, '');
  const token = cfg.token.trim();

  if (!owner || !repo || !/^[A-Za-z0-9._-]+$/.test(owner) || !/^[A-Za-z0-9._-]+$/.test(repo)) {
    throw new Error('Enter a valid GitHub owner and repository name.');
  }
  if (!token) {
    throw new Error('Enter a GitHub Personal Access Token (kept in memory only).');
  }
  if (!filePath || filePath.includes('..')) {
    throw new Error('Enter a valid file path inside the repository.');
  }

  return { owner, repo, branch, filePath, token };
}

/**
 * Encrypts the workspace locally and commits the ciphertext directly from the browser
 * to the user's own GitHub repository via GitHub Contents API.
 */
export async function pushEncryptedVaultToGitHub(
  config: GitHubBackupConfig,
  payload: FareShareBackupPayload,
  passphrase: string
): Promise<{ commitUrl?: string; path: string }> {
  const { owner, repo, branch, filePath, token } = validateGitHubConfig(config);
  const encryptedJson = await encryptJsonVault(payload, passphrase);

  const encodedPath = filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const baseUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`;

  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };

  // Check if file already exists to include its current SHA
  let existingSha: string | undefined;
  const checkRes = await fetch(`${baseUrl}?ref=${encodeURIComponent(branch)}`, { headers });
  if (checkRes.ok) {
    const existing = await checkRes.json().catch(() => ({}));
    if (typeof existing.sha === 'string') existingSha = existing.sha;
  } else if (checkRes.status !== 404) {
    const errBody = await checkRes.json().catch(() => ({}));
    throw new Error(errBody.message || `GitHub lookup failed (${checkRes.status}).`);
  }

  const putRes = await fetch(baseUrl, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: `FareShare encrypted vault backup (${new Date().toISOString()})`,
      content: encodeUtf8ToBase64(encryptedJson),
      branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  const putData = await putRes.json().catch(() => ({}));
  if (!putRes.ok) {
    throw new Error(putData.message || `GitHub push failed (${putRes.status}).`);
  }

  return {
    commitUrl: putData.commit?.html_url,
    path: filePath,
  };
}

/**
 * Pulls and decrypts a FareShare vault directly from the user's GitHub repository.
 */
export async function pullEncryptedVaultFromGitHub(
  config: GitHubBackupConfig,
  passphrase: string
): Promise<FareShareBackupPayload> {
  const { owner, repo, branch, filePath, token } = validateGitHubConfig(config);

  const encodedPath = filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`;

  const res = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data.content !== 'string') {
    throw new Error(data.message || `Could not read backup from GitHub (${res.status}).`);
  }

  const rawText = decodeBase64ToUtf8(data.content);
  return parseBackupContent(rawText, passphrase);
}
