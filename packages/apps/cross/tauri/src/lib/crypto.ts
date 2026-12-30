const FORMAT = 'open-pos-encrypted-v1';
const ITERATIONS = 100_000;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function deriveKey(
  passphrase: string,
  salt: Uint8Array
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function isEncryptedWorkspace(payload: string): boolean {
  try {
    const value = JSON.parse(payload) as { format?: string };
    return value?.format === FORMAT;
  } catch {
    return false;
  }
}

export async function encryptWorkspaceJson(
  json: string,
  passphrase: string
): Promise<string> {
  if (!passphrase) throw new Error('A passphrase is required.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    new TextEncoder().encode(json)
  );
  return JSON.stringify(
    {
      format: FORMAT,
      kdf: { iterations: ITERATIONS, hash: 'SHA-256' },
      salt: toBase64(salt),
      iv: toBase64(iv),
      data: toBase64(new Uint8Array(encrypted)),
    },
    null,
    2
  );
}

export async function decryptWorkspaceJson(
  payload: string,
  passphrase: string
): Promise<string> {
  let envelope: {
    format?: string;
    salt?: string;
    iv?: string;
    data?: string;
  };
  try {
    envelope = JSON.parse(payload);
  } catch {
    throw new Error('This file is not an encrypted Open POS backup.');
  }
  if (
    envelope.format !== FORMAT ||
    !envelope.salt ||
    !envelope.iv ||
    !envelope.data
  ) {
    throw new Error('This file is not an encrypted Open POS backup.');
  }
  try {
    const key = await deriveKey(passphrase, fromBase64(envelope.salt));
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(envelope.iv) as BufferSource },
      key,
      fromBase64(envelope.data) as BufferSource
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    throw new Error(
      'Decryption failed — wrong passphrase or corrupted backup.'
    );
  }
}
