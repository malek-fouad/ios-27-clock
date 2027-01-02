import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RINGTONE_CATALOG,
  getOrderedClassicRingtones,
  getOrderedPrimaryRingtones,
  getRingtoneDisplayName,
} from '../ringtoneCatalog';

describe('ringtoneCatalog ordering', () => {
  it('pins Radial (Default) first and places Reflection between Quad and Scavenger without duplicates', () => {
    const ordered = getOrderedPrimaryRingtones(DEFAULT_RINGTONE_CATALOG);
    const labels = ordered.map((item) =>
      item.kind === 'reflection-group' ? 'Reflection' : item.displayLabel,
    );

    expect(labels[0]).toBe('Radial (Default)');
    expect(labels[1]).toBe('Arpeggio');
    expect(labels[labels.length - 1]).toBe('Valley');

    const quadIdx = labels.indexOf('Quad');
    const reflectionIdx = labels.indexOf('Reflection');
    const scavengerIdx = labels.indexOf('Scavenger');
    expect(quadIdx).toBeGreaterThan(-1);
    expect(reflectionIdx).toBe(quadIdx + 1);
    expect(scavengerIdx).toBe(reflectionIdx + 1);

    expect(labels.filter((l) => l === 'Reflection')).toHaveLength(1);
    expect(labels.filter((l) => l.startsWith('Radial'))).toHaveLength(1);
    expect(getRingtoneDisplayName('radial', [], DEFAULT_RINGTONE_CATALOG)).toBe(
      'Radial',
    );
  });

  it('orders Classic ringtones strictly alphabetically from Alarm to Xylophone with Radar in place and Sci-Fi hyphenated', () => {
    const classic = getOrderedClassicRingtones(DEFAULT_RINGTONE_CATALOG);
    const names = classic.map((t) => t.name);

    expect(names[0]).toBe('Alarm');
    expect(names[names.length - 1]).toBe('Xylophone');
    expect(names).toHaveLength(52);
    expect(names).toContain('Sci-Fi');
    expect(names).not.toContain('Sci Fi');

    const prestoIdx = names.indexOf('Presto');
    const radarIdx = names.indexOf('Radar');
    const radiateIdx = names.indexOf('Radiate');
    expect(prestoIdx).toBeGreaterThan(-1);
    expect(radarIdx).toBe(prestoIdx + 1);
    expect(radiateIdx).toBe(radarIdx + 1);
  });

  it('normalizes legacy Sci Fi label from manifest entries', () => {
    const classic = getOrderedClassicRingtones([
      {
        id: 'sci-fi',
        name: 'Sci Fi',
        group: 'classic',
        file: '/audio/sci-fi.mp3',
        hasAudioFile: true,
      },
      {
        id: 'alarm',
        name: 'Alarm',
        group: 'classic',
        file: '/audio/alarm.mp3',
        hasAudioFile: true,
      },
    ]);
    expect(classic.map((t) => t.name)).toEqual(['Alarm', 'Sci-Fi']);
  });
});
