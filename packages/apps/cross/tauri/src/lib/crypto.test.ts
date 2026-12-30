import { describe, expect, it } from 'vitest';

import {
  decryptWorkspaceJson,
  encryptWorkspaceJson,
  isEncryptedWorkspace,
} from './crypto';

describe('encrypted workspace backups', () => {
  it('round-trips a workspace through encryption and decryption', async () => {
    const original = JSON.stringify({ schemaVersion: 1, hello: 'world' });
    const encrypted = await encryptWorkspaceJson(original, 'correct horse');
    expect(isEncryptedWorkspace(encrypted)).toBe(true);
    expect(encrypted).not.toContain('hello');
    const decrypted = await decryptWorkspaceJson(encrypted, 'correct horse');
    expect(decrypted).toBe(original);
  });

  it('detects format and rejects non-encrypted input', async () => {
    expect(isEncryptedWorkspace('{"format":"open-pos-encrypted-v1"}')).toBe(
      true
    );
    expect(isEncryptedWorkspace('{"schemaVersion":1}')).toBe(false);
    expect(isEncryptedWorkspace('not json')).toBe(false);
    await expect(decryptWorkspaceJson('{}', 'x')).rejects.toThrow(
      'not an encrypted'
    );
    await expect(decryptWorkspaceJson('broken', 'x')).rejects.toThrow(
      'not an encrypted'
    );
  });

  it('fails with a wrong passphrase and requires one to encrypt', async () => {
    const encrypted = await encryptWorkspaceJson('{"a":1}', 'right');
    await expect(decryptWorkspaceJson(encrypted, 'wrong')).rejects.toThrow(
      'wrong passphrase'
    );
    await expect(encryptWorkspaceJson('{}', '')).rejects.toThrow('required');
  });

  it('produces different ciphertexts for the same input', async () => {
    const first = await encryptWorkspaceJson('{"a":1}', 'pass');
    const second = await encryptWorkspaceJson('{"a":1}', 'pass');
    expect(first).not.toBe(second);
  });
});
