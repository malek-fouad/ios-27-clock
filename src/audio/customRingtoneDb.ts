export const CUSTOM_AUDIO_DB_NAME = 'ios-clock-audio-v1';
export const CUSTOM_AUDIO_STORE = 'ringtones';
export const MAX_CUSTOM_RINGTONE_SECONDS = 30;
export const MAX_CUSTOM_RINGTONE_BYTES = 15 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set(['.mp3', '.m4a', '.wav']);
const ALLOWED_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
]);

export interface CustomRingtoneBlobStore {
  put: (id: string, blob: Blob) => Promise<void>;
  get: (id: string) => Promise<Blob | null>;
  delete: (id: string) => Promise<void>;
}

export interface FileLikeMeta {
  name: string;
  type: string;
  size: number;
}

export type CustomRingtoneValidationResult =
  | { ok: true; cleanName: string; durationSec: number }
  | { ok: false; error: string };

function getExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  if (dot < 0) return '';
  return filename.slice(dot).toLowerCase();
}

export function cleanRingtoneName(filename: string): string {
  const dot = filename.lastIndexOf('.');
  const base = dot > 0 ? filename.slice(0, dot) : filename;
  const trimmed = base.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return trimmed || 'Custom Tone';
}

export async function validateCustomRingtoneFile(
  file: FileLikeMeta,
  decodeDuration: () => Promise<number>,
): Promise<CustomRingtoneValidationResult> {
  const ext = getExtension(file.name);
  const mime = file.type.toLowerCase();
  const hasValidType =
    (mime !== '' && ALLOWED_MIMES.has(mime)) || ALLOWED_EXTENSIONS.has(ext);

  if (!hasValidType) {
    return {
      ok: false,
      error: 'Unsupported format. Choose an .mp3, .m4a, or .wav file.',
    };
  }

  if (file.size <= 0) {
    return { ok: false, error: 'Selected audio file is empty.' };
  }

  if (file.size > MAX_CUSTOM_RINGTONE_BYTES) {
    return { ok: false, error: 'Audio file must be 15 MB or smaller.' };
  }

  let durationSec: number;
  try {
    durationSec = await decodeDuration();
  } catch {
    return {
      ok: false,
      error: 'Could not decode this audio file. Try another .mp3, .m4a, or .wav.',
    };
  }

  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return { ok: false, error: 'Could not determine audio duration.' };
  }

  if (durationSec > MAX_CUSTOM_RINGTONE_SECONDS) {
    return {
      ok: false,
      error: `Custom ringtones must be ${MAX_CUSTOM_RINGTONE_SECONDS} seconds or shorter (got ${durationSec.toFixed(1)}s).`,
    };
  }

  return {
    ok: true,
    cleanName: cleanRingtoneName(file.name),
    durationSec: Number(durationSec.toFixed(2)),
  };
}

export async function decodeBlobDurationSeconds(blob: Blob): Promise<number> {
  if (typeof AudioContext === 'undefined') {
    throw new Error('Web Audio API unavailable');
  }
  const buffer = await blob.arrayBuffer();
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(buffer.slice(0));
    return decoded.duration;
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

function openAudioDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(CUSTOM_AUDIO_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CUSTOM_AUDIO_STORE)) {
        db.createObjectStore(CUSTOM_AUDIO_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export const indexedDbRingtoneStore: CustomRingtoneBlobStore = {
  async put(id: string, blob: Blob): Promise<void> {
    const db = await openAudioDatabase();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(CUSTOM_AUDIO_STORE, 'readwrite');
        tx.objectStore(CUSTOM_AUDIO_STORE).put(blob, id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to save blob'));
      });
    } finally {
      db.close();
    }
  },

  async get(id: string): Promise<Blob | null> {
    const db = await openAudioDatabase();
    try {
      return await new Promise<Blob | null>((resolve, reject) => {
        const tx = db.transaction(CUSTOM_AUDIO_STORE, 'readonly');
        const req = tx.objectStore(CUSTOM_AUDIO_STORE).get(id);
        req.onsuccess = () => {
          resolve(req.result instanceof Blob ? req.result : null);
        };
        req.onerror = () => reject(req.error ?? new Error('Failed to read blob'));
      });
    } finally {
      db.close();
    }
  },

  async delete(id: string): Promise<void> {
    const db = await openAudioDatabase();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(CUSTOM_AUDIO_STORE, 'readwrite');
        tx.objectStore(CUSTOM_AUDIO_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(tx.error ?? new Error('Failed to delete blob'));
      });
    } finally {
      db.close();
    }
  },
};

export async function saveCustomRingtoneBlob(
  id: string,
  blob: Blob,
  store: CustomRingtoneBlobStore = indexedDbRingtoneStore,
): Promise<void> {
  await store.put(id, blob);
}

export async function getCustomRingtoneBlob(
  id: string,
  store: CustomRingtoneBlobStore = indexedDbRingtoneStore,
): Promise<Blob | null> {
  return store.get(id);
}

export async function deleteCustomRingtoneBlob(
  id: string,
  store: CustomRingtoneBlobStore = indexedDbRingtoneStore,
): Promise<void> {
  await store.delete(id);
}
