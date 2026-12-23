/**
 * Client-side End-to-End Encryption (E2EE) and Encrypted Vault utilities using Web Crypto API.
 * Uses AES-GCM 256-bit encryption with PBKDF2-SHA256 key derivation.
 */

const DEFAULT_SALT = new Uint8Array([70, 97, 114, 101, 83, 104, 97, 114, 101, 83, 97, 108, 116, 50, 48, 50]); // "FareShareSalt202"
const VAULT_PBKDF2_ITERATIONS = 210_000;

export interface EncryptedVaultEnvelope {
  format: 'fareshare-vault-v1';
  alg: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  exportedAt: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveKey(
  passphrase: string,
  salt: Uint8Array = DEFAULT_SALT,
  iterations = 100_000
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveBits', 'deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptText(plainText: string, passphrase: string): Promise<string> {
  if (!plainText) return '';
  try {
    const key = await deriveKey(passphrase);
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const enc = new TextEncoder();
    const encoded = enc.encode(plainText);

    const ciphertext = await window.crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      encoded
    );

    const combined = new Uint8Array(iv.length + ciphertext.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(ciphertext), iv.length);

    return `e2ee:${bytesToBase64(combined)}`;
  } catch (err) {
    console.error('Encryption error:', err);
    return plainText;
  }
}

export async function decryptText(cipherWithPrefix: string, passphrase: string): Promise<string> {
  if (!cipherWithPrefix || !cipherWithPrefix.startsWith('e2ee:')) {
    return cipherWithPrefix;
  }

  try {
    const combined = base64ToBytes(cipherWithPrefix.slice(5));
    const iv = combined.subarray(0, 12);
    const ciphertext = combined.subarray(12);

    const key = await deriveKey(passphrase);
    const decrypted = await window.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      ciphertext
    );

    const dec = new TextDecoder();
    return dec.decode(decrypted);
  } catch (err) {
    console.warn('Decryption failed or invalid passphrase:', err);
    return '🔒 [Encrypted Content - Passphrase Required]';
  }
}

/**
 * Encrypts a JSON-serializable backup payload into a portable AES-256-GCM envelope
 * with a unique random 16-byte salt and 12-byte IV. Never falls back to plaintext.
 */
export async function encryptJsonVault(payload: unknown, passphrase: string): Promise<string> {
  const cleanPass = passphrase.trim();
  if (cleanPass.length < 6) {
    throw new Error('Please choose a backup passphrase of at least 6 characters.');
  }

  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(cleanPass, salt, VAULT_PBKDF2_ITERATIONS);

  const plaintextBytes = new TextEncoder().encode(JSON.stringify(payload));
  const encryptedBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintextBytes
  );

  const envelope: EncryptedVaultEnvelope = {
    format: 'fareshare-vault-v1',
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: VAULT_PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuf)),
    exportedAt: new Date().toISOString(),
  };

  return JSON.stringify(envelope, null, 2);
}

/**
 * Decrypts a portable AES-256-GCM vault envelope created by encryptJsonVault.
 */
export async function decryptJsonVault<T>(rawEnvelope: string, passphrase: string): Promise<T> {
  const cleanPass = passphrase.trim();
  if (!cleanPass) {
    throw new Error('Enter your backup passphrase to decrypt this vault.');
  }

  let parsed: Partial<EncryptedVaultEnvelope>;
  try {
    parsed = JSON.parse(rawEnvelope);
  } catch {
    throw new Error('Backup file is not valid JSON.');
  }

  if (
    parsed.format !== 'fareshare-vault-v1' ||
    !parsed.salt ||
    !parsed.iv ||
    !parsed.ciphertext
  ) {
    throw new Error('Unrecognized encrypted vault format.');
  }

  try {
    const salt = base64ToBytes(parsed.salt);
    const iv = base64ToBytes(parsed.iv);
    const ciphertext = base64ToBytes(parsed.ciphertext);
    const iterations =
      typeof parsed.iterations === 'number' && parsed.iterations >= 50_000
        ? parsed.iterations
        : VAULT_PBKDF2_ITERATIONS;

    const key = await deriveKey(cleanPass, salt, iterations);
    const decryptedBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
    const jsonText = new TextDecoder().decode(decryptedBuf);
    return JSON.parse(jsonText) as T;
  } catch {
    throw new Error('Decryption failed. Check that your backup passphrase is correct.');
  }
}

export function generateGroupKey(): string {
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
