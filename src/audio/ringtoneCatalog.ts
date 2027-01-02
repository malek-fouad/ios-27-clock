import type { CustomRingtoneMeta } from '../types/clock';

export type RingtoneGroup = 'reflection' | 'modern' | 'classic';

export interface RingtoneEntry {
  id: string;
  name: string;
  group: RingtoneGroup;
  variantLabel?: string;
  featured?: boolean;
  file: string;
  hasAudioFile: boolean;
}

export interface RingtoneManifest {
  version: number;
  generatedAt: string;
  tones: RingtoneEntry[];
}

export const SOUND_ID_NONE = 'none';
export const SOUND_ID_STOP_PLAYING = 'stop-playing';
export const CUSTOM_SOUND_PREFIX = 'custom:';

export function resolvePublicUrl(assetPath: string): string {
  if (/^(https?:|blob:|data:)/i.test(assetPath)) return assetPath;
  const base = (import.meta.env?.BASE_URL as string | undefined) || '/';
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}${assetPath.replace(/^\/+/, '')}`;
}

function entry(
  id: string,
  name: string,
  group: RingtoneGroup,
  extra?: Pick<RingtoneEntry, 'variantLabel' | 'featured'>,
): RingtoneEntry {
  return {
    id,
    name,
    group,
    ...extra,
    file: `/audio/${id}.mp3`,
    hasAudioFile: false,
  };
}

export const DEFAULT_RINGTONE_CATALOG: readonly RingtoneEntry[] = [
  // Reflection (Expandable Disclosure Group)
  entry('reflection-default', 'Reflection', 'reflection', { variantLabel: 'Default' }),
  entry('reflection-buoyant', 'Buoyant', 'reflection', { variantLabel: 'Buoyant' }),
  entry('reflection-dreamer', 'Dreamer', 'reflection', { variantLabel: 'Dreamer' }),
  entry('reflection-pond', 'Pond', 'reflection', { variantLabel: 'Pond' }),
  entry('reflection-pop', 'Pop', 'reflection', { variantLabel: 'Pop' }),
  entry('reflection-reflected', 'Reflected', 'reflection', { variantLabel: 'Reflected' }),
  entry('reflection-surge', 'Surge', 'reflection', { variantLabel: 'Surge' }),

  // New & Modern (Encore Infinitum) — Radial pinned first, rest alphabetical
  entry('radial', 'Radial', 'modern'),
  entry('arpeggio', 'Arpeggio', 'modern'),
  entry('breaking', 'Breaking', 'modern'),
  entry('canopy', 'Canopy', 'modern'),
  entry('chalet', 'Chalet', 'modern'),
  entry('chirp', 'Chirp', 'modern'),
  entry('daybreak', 'Daybreak', 'modern'),
  entry('departure', 'Departure', 'modern'),
  entry('dollop', 'Dollop', 'modern'),
  entry('journey', 'Journey', 'modern'),
  entry('kettle', 'Kettle', 'modern'),
  entry('little-bird', 'Little Bird', 'modern', { featured: true }),
  entry('mercury', 'Mercury', 'modern'),
  entry('milky-way', 'Milky Way', 'modern'),
  entry('quad', 'Quad', 'modern'),
  entry('scavenger', 'Scavenger', 'modern'),
  entry('seedling', 'Seedling', 'modern'),
  entry('shelter', 'Shelter', 'modern'),
  entry('sprinkles', 'Sprinkles', 'modern'),
  entry('steps', 'Steps', 'modern'),
  entry('storytime', 'Storytime', 'modern'),
  entry('tease', 'Tease', 'modern'),
  entry('tilt', 'Tilt', 'modern'),
  entry('unfold', 'Unfold', 'modern'),
  entry('valley', 'Valley', 'modern'),

  // Classic (strictly alphabetical Alarm -> Xylophone)
  entry('alarm', 'Alarm', 'classic'),
  entry('apex', 'Apex', 'classic'),
  entry('ascending', 'Ascending', 'classic'),
  entry('bark', 'Bark', 'classic'),
  entry('beacon', 'Beacon', 'classic'),
  entry('bell-tower', 'Bell Tower', 'classic'),
  entry('blues', 'Blues', 'classic'),
  entry('boing', 'Boing', 'classic'),
  entry('bulletin', 'Bulletin', 'classic'),
  entry('by-the-seaside', 'By The Seaside', 'classic'),
  entry('chimes', 'Chimes', 'classic'),
  entry('circuit', 'Circuit', 'classic'),
  entry('constellation', 'Constellation', 'classic'),
  entry('cosmic', 'Cosmic', 'classic'),
  entry('crickets', 'Crickets', 'classic'),
  entry('crystals', 'Crystals', 'classic'),
  entry('digital', 'Digital', 'classic'),
  entry('doorbell', 'Doorbell', 'classic'),
  entry('duck', 'Duck', 'classic'),
  entry('harp', 'Harp', 'classic'),
  entry('hillside', 'Hillside', 'classic'),
  entry('illuminate', 'Illuminate', 'classic'),
  entry('marimba', 'Marimba', 'classic'),
  entry('motorcycle', 'Motorcycle', 'classic'),
  entry('night-owl', 'Night Owl', 'classic'),
  entry('old-car-horn', 'Old Car Horn', 'classic'),
  entry('old-phone', 'Old Phone', 'classic'),
  entry('opening', 'Opening', 'classic'),
  entry('piano-riff', 'Piano Riff', 'classic'),
  entry('pinball', 'Pinball', 'classic'),
  entry('playtime', 'Playtime', 'classic'),
  entry('presto', 'Presto', 'classic'),
  entry('radar', 'Radar', 'classic'),
  entry('radiate', 'Radiate', 'classic'),
  entry('ripples', 'Ripples', 'classic'),
  entry('robot', 'Robot', 'classic'),
  entry('sci-fi', 'Sci-Fi', 'classic'),
  entry('sencha', 'Sencha', 'classic'),
  entry('signal', 'Signal', 'classic'),
  entry('silk', 'Silk', 'classic'),
  entry('slow-rise', 'Slow Rise', 'classic'),
  entry('sonar', 'Sonar', 'classic'),
  entry('stargaze', 'Stargaze', 'classic'),
  entry('strum', 'Strum', 'classic'),
  entry('summit', 'Summit', 'classic'),
  entry('timba', 'Timba', 'classic'),
  entry('time-passing', 'Time Passing', 'classic'),
  entry('trill', 'Trill', 'classic'),
  entry('twinkle', 'Twinkle', 'classic'),
  entry('uplift', 'Uplift', 'classic'),
  entry('waves', 'Waves', 'classic'),
  entry('xylophone', 'Xylophone', 'classic'),
];

let cachedManifest: readonly RingtoneEntry[] | null = null;
let inflightManifest: Promise<readonly RingtoneEntry[]> | null = null;

export function resetManifestCache(): void {
  cachedManifest = null;
  inflightManifest = null;
}

export async function loadRingtoneManifest(
  fetchImpl: typeof fetch = fetch,
): Promise<readonly RingtoneEntry[]> {
  if (cachedManifest) return cachedManifest;
  if (inflightManifest) return inflightManifest;

  inflightManifest = (async () => {
    try {
      const response = await fetchImpl(resolvePublicUrl('/audio/manifest.json'), {
        cache: 'no-store',
      });
      if (!response.ok) {
        return DEFAULT_RINGTONE_CATALOG;
      }
      const data = (await response.json()) as Partial<RingtoneManifest>;
      if (!Array.isArray(data.tones) || data.tones.length === 0) {
        return DEFAULT_RINGTONE_CATALOG;
      }
      const validated = data.tones.filter(
        (t): t is RingtoneEntry =>
          typeof t === 'object' &&
          t !== null &&
          typeof t.id === 'string' &&
          typeof t.name === 'string' &&
          (t.group === 'reflection' ||
            t.group === 'modern' ||
            t.group === 'classic') &&
          typeof t.file === 'string' &&
          typeof t.hasAudioFile === 'boolean',
      );
      if (validated.length === 0) return DEFAULT_RINGTONE_CATALOG;
      cachedManifest = validated;
      return validated;
    } catch {
      return DEFAULT_RINGTONE_CATALOG;
    } finally {
      inflightManifest = null;
    }
  })();

  return inflightManifest;
}

export type PrimaryRingtoneItem =
  | { kind: 'tone'; entry: RingtoneEntry; displayLabel: string }
  | { kind: 'reflection-group'; entries: RingtoneEntry[] };

function normalizeRingtoneName(entry: RingtoneEntry): RingtoneEntry {
  if (entry.id === 'sci-fi' && entry.name === 'Sci Fi') {
    return { ...entry, name: 'Sci-Fi' };
  }
  return entry;
}

export function getOrderedPrimaryRingtones(
  catalog: readonly RingtoneEntry[],
): PrimaryRingtoneItem[] {
  const result: PrimaryRingtoneItem[] = [];
  const radial = catalog.find((t) => t.id === 'radial');
  if (radial) {
    result.push({
      kind: 'tone',
      entry: radial,
      displayLabel: 'Radial (Default)',
    });
  }

  const reflectionEntries = catalog.filter((t) => t.group === 'reflection');
  const sortable: Array<{ sortKey: string; item: PrimaryRingtoneItem }> = [];

  for (const t of catalog) {
    if (t.group === 'modern' && t.id !== 'radial') {
      sortable.push({
        sortKey: t.name,
        item: { kind: 'tone', entry: t, displayLabel: t.name },
      });
    }
  }

  if (reflectionEntries.length > 0) {
    sortable.push({
      sortKey: 'Reflection',
      item: { kind: 'reflection-group', entries: reflectionEntries },
    });
  }

  sortable.sort((a, b) =>
    a.sortKey.localeCompare(b.sortKey, 'en', { sensitivity: 'base' }),
  );

  for (const s of sortable) {
    result.push(s.item);
  }
  return result;
}

export function getOrderedClassicRingtones(
  catalog: readonly RingtoneEntry[],
): RingtoneEntry[] {
  return catalog
    .filter((t) => t.group === 'classic')
    .map(normalizeRingtoneName)
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

export function getRingtoneDisplayName(
  soundId: string,
  customRingtones: readonly CustomRingtoneMeta[],
  catalog: readonly RingtoneEntry[] = DEFAULT_RINGTONE_CATALOG,
): string {
  if (soundId === SOUND_ID_NONE) return 'None';
  if (soundId === SOUND_ID_STOP_PLAYING) return 'Stop Playing';

  if (soundId.startsWith(CUSTOM_SOUND_PREFIX)) {
    const customId = soundId.slice(CUSTOM_SOUND_PREFIX.length);
    const match = customRingtones.find((c) => c.id === customId);
    return match ? match.name : 'Custom';
  }

  const found = catalog.find((item) => item.id === soundId);
  if (!found) return soundId;
  if (found.group === 'reflection') {
    return found.variantLabel && found.variantLabel !== 'Default'
      ? `Reflection · ${found.variantLabel}`
      : 'Reflection';
  }
  return found.name;
}
