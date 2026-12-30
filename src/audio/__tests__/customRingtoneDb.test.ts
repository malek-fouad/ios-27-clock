import { describe, expect, it } from 'vitest';
import {
  MAX_CUSTOM_RINGTONE_BYTES,
  deleteCustomRingtoneBlob,
  getCustomRingtoneBlob,
  saveCustomRingtoneBlob,
  validateCustomRingtoneFile,
  type CustomRingtoneBlobStore,
} from '../customRingtoneDb';

function createMemoryBlobStore(): CustomRingtoneBlobStore {
  const map = new Map<string, Blob>();
  return {
    async put(id, blob) {
      map.set(id, blob);
    },
    async get(id) {
      return map.get(id) ?? null;
    },
    async delete(id) {
      map.delete(id);
    },
  };
}

describe('customRingtoneDb', () => {
  it('accepts valid <= 30s audio files and cleans the display name', async () => {
    const result = await validateCustomRingtoneFile(
      { name: 'Morning_Chime-v2.mp3', type: 'audio/mpeg', size: 120_000 },
      async () => 29.8,
    );
    expect(result).toEqual({
      ok: true,
      cleanName: 'Morning Chime v2',
      durationSec: 29.8,
    });
  });

  it('rejects audio longer than 30 seconds', async () => {
    const result = await validateCustomRingtoneFile(
      { name: 'too-long.m4a', type: 'audio/mp4', size: 200_000 },
      async () => 30.1,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('30 seconds');
    }
  });

  it('rejects unsupported formats, empty files, and oversized files', async () => {
    const badFormat = await validateCustomRingtoneFile(
      { name: 'photo.png', type: 'image/png', size: 5000 },
      async () => 2,
    );
    expect(badFormat.ok).toBe(false);

    const empty = await validateCustomRingtoneFile(
      { name: 'empty.wav', type: 'audio/wav', size: 0 },
      async () => 2,
    );
    expect(empty.ok).toBe(false);

    const tooBig = await validateCustomRingtoneFile(
      { name: 'huge.mp3', type: 'audio/mpeg', size: MAX_CUSTOM_RINGTONE_BYTES + 1 },
      async () => 5,
    );
    expect(tooBig.ok).toBe(false);
  });

  it('rejects files that fail audio decoding', async () => {
    const result = await validateCustomRingtoneFile(
      { name: 'corrupt.mp3', type: 'audio/mpeg', size: 4096 },
      async () => {
        throw new Error('decode failed');
      },
    );
    expect(result.ok).toBe(false);
  });

  it('saves, reads, and deletes blobs via the store adapter', async () => {
    const store = createMemoryBlobStore();
    const blob = new Blob(['fake-audio'], { type: 'audio/mpeg' });

    await saveCustomRingtoneBlob('id-1', blob, store);
    expect(await getCustomRingtoneBlob('id-1', store)).toBe(blob);

    await deleteCustomRingtoneBlob('id-1', store);
    expect(await getCustomRingtoneBlob('id-1', store)).toBeNull();
  });
});
