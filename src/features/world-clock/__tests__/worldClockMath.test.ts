import { describe, expect, it } from 'vitest';
import {
  buildCityCatalog,
  groupCitiesByLetter,
  isDuplicateCity,
  searchCityCatalog,
} from '../cityCatalog';
import {
  formatRelativeDayAndOffset,
  formatWorldClockTime,
  getAnalogHandAngles,
  getTimeZoneOffsetMinutes,
  isDaytimeHour,
} from '../worldClockMath';

describe('worldClockMath', () => {
  it('returns Today, +0HRS for the same timezone', () => {
    const now = Date.UTC(2026, 0, 15, 18, 0, 0);
    expect(
      formatRelativeDayAndOffset(now, 'America/Toronto', 'America/Toronto'),
    ).toBe('Today, +0HRS');
  });

  it('handles eastward Tomorrow rollover and singular/plural hour labels', () => {
    // 2026-01-15 18:00 UTC = 13:00 EST (Toronto) = 03:00 JST next day (Tokyo)
    const now = Date.UTC(2026, 0, 15, 18, 0, 0);
    expect(
      formatRelativeDayAndOffset(now, 'Asia/Tokyo', 'America/Toronto'),
    ).toBe('Tomorrow, +14HRS');
    expect(
      formatRelativeDayAndOffset(now, 'Europe/Paris', 'Europe/London'),
    ).toBe('Today, +1HR');
    expect(
      formatRelativeDayAndOffset(now, 'Europe/London', 'Europe/Paris'),
    ).toBe('Today, -1HR');
  });

  it('handles westward Yesterday rollover', () => {
    // 2026-01-15 01:00 UTC = 01:00 GMT (London) = 17:00 PST prev day (Los Angeles)
    const now = Date.UTC(2026, 0, 15, 1, 0, 0);
    expect(
      formatRelativeDayAndOffset(now, 'America/Los_Angeles', 'Europe/London'),
    ).toBe('Yesterday, -8HRS');
  });

  it('formats fractional hour offsets cleanly (+5:30HRS)', () => {
    const now = Date.UTC(2026, 0, 15, 12, 0, 0);
    expect(formatRelativeDayAndOffset(now, 'Asia/Kolkata', 'UTC')).toBe(
      'Today, +5:30HRS',
    );
  });

  it('reflects DST shifts accurately for America/New_York vs UTC', () => {
    const winter = Date.UTC(2026, 0, 15, 12, 0, 0);
    const summer = Date.UTC(2026, 6, 15, 12, 0, 0);
    expect(getTimeZoneOffsetMinutes(winter, 'America/New_York')).toBe(-300);
    expect(getTimeZoneOffsetMinutes(summer, 'America/New_York')).toBe(-240);
    expect(
      formatRelativeDayAndOffset(winter, 'America/New_York', 'UTC'),
    ).toBe('Today, -5HRS');
    expect(
      formatRelativeDayAndOffset(summer, 'America/New_York', 'UTC'),
    ).toBe('Today, -4HRS');
  });

  it('formats 12h and 24h digital times properly', () => {
    const midnight = Date.UTC(2026, 0, 15, 0, 5, 0);
    const afternoon = Date.UTC(2026, 0, 15, 13, 30, 0);
    expect(formatWorldClockTime(midnight, 'UTC', false)).toEqual({
      digits: '12:05',
      period: 'AM',
    });
    expect(formatWorldClockTime(midnight, 'UTC', true)).toEqual({
      digits: '00:05',
      period: '',
    });
    expect(formatWorldClockTime(afternoon, 'UTC', false)).toEqual({
      digits: '1:30',
      period: 'PM',
    });
    expect(formatWorldClockTime(afternoon, 'UTC', true)).toEqual({
      digits: '13:30',
      period: '',
    });
  });

  it('enforces exact 06:00–17:59 daytime boundaries', () => {
    expect(isDaytimeHour(5)).toBe(false);
    expect(isDaytimeHour(6)).toBe(true);
    expect(isDaytimeHour(17)).toBe(true);
    expect(isDaytimeHour(18)).toBe(false);

    const morning = Date.UTC(2026, 0, 15, 6, 0, 0);
    const evening = Date.UTC(2026, 0, 15, 18, 0, 0);
    expect(getAnalogHandAngles(morning, 'UTC').isDaytime).toBe(true);
    expect(getAnalogHandAngles(evening, 'UTC').isDaytime).toBe(false);
  });
});

describe('cityCatalog', () => {
  it('builds a deduplicated alphabetical catalog searchable by city or country', () => {
    const catalog = buildCityCatalog();
    expect(catalog.length).toBeGreaterThan(20);

    const zones = new Set(catalog.map((c) => c.timeZone));
    expect(zones.size).toBe(catalog.length);

    const cairoMatches = searchCityCatalog(catalog, 'cairo');
    expect(cairoMatches.some((c) => c.timeZone === 'Africa/Cairo')).toBe(true);

    const groups = groupCitiesByLetter(catalog);
    expect(groups.length).toBeGreaterThan(5);
    expect(groups[0]?.letter.localeCompare(groups[1]?.letter ?? 'Z')).toBeLessThan(0);
  });

  it('detects duplicate time zones', () => {
    const existing = [
      { id: '1', city: 'London', country: 'United Kingdom', timeZone: 'Europe/London' },
    ];
    expect(isDuplicateCity(existing, 'Europe/London')).toBe(true);
    expect(isDuplicateCity(existing, 'Africa/Cairo')).toBe(false);
  });
});
