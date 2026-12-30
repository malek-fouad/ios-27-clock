import type { WorldClockEntry } from '../../types/clock';

export interface CityCatalogItem {
  id: string;
  city: string;
  country: string;
  timeZone: string;
  letter: string;
  searchText: string;
}

const CURATED_CITIES: readonly {
  city: string;
  country: string;
  timeZone: string;
}[] = [
  { city: 'Dubai', country: 'United Arab Emirates', timeZone: 'Asia/Dubai' },
  { city: 'Amsterdam', country: 'Netherlands', timeZone: 'Europe/Amsterdam' },
  { city: 'Anchorage', country: 'United States', timeZone: 'America/Anchorage' },
  { city: 'Athens', country: 'Greece', timeZone: 'Europe/Athens' },
  { city: 'Auckland', country: 'New Zealand', timeZone: 'Pacific/Auckland' },
  { city: 'Bangkok', country: 'Thailand', timeZone: 'Asia/Bangkok' },
  { city: 'Beijing', country: 'China', timeZone: 'Asia/Shanghai' },
  { city: 'Berlin', country: 'Germany', timeZone: 'Europe/Berlin' },
  { city: 'Brussels', country: 'Belgium', timeZone: 'Europe/Brussels' },
  { city: 'Buenos Aires', country: 'Argentina', timeZone: 'America/Argentina/Buenos_Aires' },
  { city: 'Cairo', country: 'Egypt', timeZone: 'Africa/Cairo' },
  { city: 'Chicago', country: 'United States', timeZone: 'America/Chicago' },
  { city: 'Copenhagen', country: 'Denmark', timeZone: 'Europe/Copenhagen' },
  { city: 'Denver', country: 'United States', timeZone: 'America/Denver' },
  { city: 'Dublin', country: 'Ireland', timeZone: 'Europe/Dublin' },
  { city: 'Helsinki', country: 'Finland', timeZone: 'Europe/Helsinki' },
  { city: 'Hong Kong', country: 'China', timeZone: 'Asia/Hong_Kong' },
  { city: 'Honolulu', country: 'United States', timeZone: 'Pacific/Honolulu' },
  { city: 'Istanbul', country: 'Turkey', timeZone: 'Europe/Istanbul' },
  { city: 'Jerusalem', country: 'Israel', timeZone: 'Asia/Jerusalem' },
  { city: 'Jakarta', country: 'Indonesia', timeZone: 'Asia/Jakarta' },
  { city: 'Johannesburg', country: 'South Africa', timeZone: 'Africa/Johannesburg' },
  { city: 'Kolkata', country: 'India', timeZone: 'Asia/Kolkata' },
  { city: 'Kuala Lumpur', country: 'Malaysia', timeZone: 'Asia/Kuala_Lumpur' },
  { city: 'Lagos', country: 'Nigeria', timeZone: 'Africa/Lagos' },
  { city: 'Lisbon', country: 'Portugal', timeZone: 'Europe/Lisbon' },
  { city: 'London', country: 'United Kingdom', timeZone: 'Europe/London' },
  { city: 'Los Angeles', country: 'United States', timeZone: 'America/Los_Angeles' },
  { city: 'Madrid', country: 'Spain', timeZone: 'Europe/Madrid' },
  { city: 'Manila', country: 'Philippines', timeZone: 'Asia/Manila' },
  { city: 'Melbourne', country: 'Australia', timeZone: 'Australia/Melbourne' },
  { city: 'Mexico City', country: 'Mexico', timeZone: 'America/Mexico_City' },
  { city: 'Toronto', country: 'Canada', timeZone: 'America/Toronto' },
  { city: 'Moscow', country: 'Russia', timeZone: 'Europe/Moscow' },
  { city: 'Mumbai', country: 'India', timeZone: 'Asia/Kolkata' },
  { city: 'Nairobi', country: 'Kenya', timeZone: 'Africa/Nairobi' },
  { city: 'New Delhi', country: 'India', timeZone: 'Asia/Kolkata' },
  { city: 'New York', country: 'United States', timeZone: 'America/New_York' },
  { city: 'Oslo', country: 'Norway', timeZone: 'Europe/Oslo' },
  { city: 'Paris', country: 'France', timeZone: 'Europe/Paris' },
  { city: 'Perth', country: 'Australia', timeZone: 'Australia/Perth' },
  { city: 'Phoenix', country: 'United States', timeZone: 'America/Phoenix' },
  { city: 'Prague', country: 'Czechia', timeZone: 'Europe/Prague' },
  { city: 'Reykjavik', country: 'Iceland', timeZone: 'Atlantic/Reykjavik' },
  { city: 'Rio de Janeiro', country: 'Brazil', timeZone: 'America/Sao_Paulo' },
  { city: 'Riyadh', country: 'Saudi Arabia', timeZone: 'Asia/Riyadh' },
  { city: 'Rome', country: 'Italy', timeZone: 'Europe/Rome' },
  { city: 'San Francisco', country: 'United States', timeZone: 'America/Los_Angeles' },
  { city: 'Santiago', country: 'Chile', timeZone: 'America/Santiago' },
  { city: 'São Paulo', country: 'Brazil', timeZone: 'America/Sao_Paulo' },
  { city: 'Seattle', country: 'United States', timeZone: 'America/Los_Angeles' },
  { city: 'Seoul', country: 'South Korea', timeZone: 'Asia/Seoul' },
  { city: 'Shanghai', country: 'China', timeZone: 'Asia/Shanghai' },
  { city: 'Singapore', country: 'Singapore', timeZone: 'Asia/Singapore' },
  { city: 'Stockholm', country: 'Sweden', timeZone: 'Europe/Stockholm' },
  { city: 'Sydney', country: 'Australia', timeZone: 'Australia/Sydney' },
  { city: 'Taipei', country: 'Taiwan', timeZone: 'Asia/Taipei' },
  { city: 'Tokyo', country: 'Japan', timeZone: 'Asia/Tokyo' },
  { city: 'Toronto', country: 'Canada', timeZone: 'America/Toronto' },
  { city: 'Vancouver', country: 'Canada', timeZone: 'America/Vancouver' },
  { city: 'Vienna', country: 'Austria', timeZone: 'Europe/Vienna' },
  { city: 'Warsaw', country: 'Poland', timeZone: 'Europe/Warsaw' },
  { city: 'Zurich', country: 'Switzerland', timeZone: 'Europe/Zurich' },
];

function formatZoneSegment(segment: string): string {
  return segment.replace(/_/g, ' ').trim();
}

function getLetter(city: string): string {
  const ch = city
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .charAt(0)
    .toUpperCase();
  return /[A-Z]/.test(ch) ? ch : '#';
}

function getSupportedZones(): string[] {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.supportedValuesOf === 'function') {
      return Intl.supportedValuesOf('timeZone');
    }
  } catch {
    // fallback below
  }
  return Array.from(new Set(CURATED_CITIES.map((c) => c.timeZone)));
}

function toItem(city: string, country: string, timeZone: string): CityCatalogItem {
  const slug = timeZone.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const citySlug = city.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return {
    id: `wc-${citySlug}-${slug}`,
    city,
    country,
    timeZone,
    letter: getLetter(city),
    searchText: `${city} ${country} ${timeZone.replace(/_/g, ' ')}`.toLowerCase(),
  };
}

let cachedCatalog: readonly CityCatalogItem[] | null = null;

export function buildCityCatalog(): readonly CityCatalogItem[] {
  if (cachedCatalog) return cachedCatalog;

  const byZone = new Map<string, CityCatalogItem>();
  for (const curated of CURATED_CITIES) {
    if (!byZone.has(curated.timeZone)) {
      byZone.set(
        curated.timeZone,
        toItem(curated.city, curated.country, curated.timeZone),
      );
    }
  }

  for (const zone of getSupportedZones()) {
    if (byZone.has(zone)) continue;
    if (!zone.includes('/')) continue;
    const parts = zone.split('/');
    const city = formatZoneSegment(parts[parts.length - 1] ?? zone);
    const region = formatZoneSegment(parts[0] ?? '');
    if (!city) continue;
    byZone.set(zone, toItem(city, region, zone));
  }

  const sorted = Array.from(byZone.values()).sort((a, b) =>
    a.city.localeCompare(b.city, 'en', { sensitivity: 'base' }),
  );
  cachedCatalog = sorted;
  return sorted;
}

export function searchCityCatalog(
  catalog: readonly CityCatalogItem[],
  query: string,
): readonly CityCatalogItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return catalog;
  return catalog.filter((item) => item.searchText.includes(q));
}

export interface CityLetterGroup {
  letter: string;
  items: CityCatalogItem[];
}

export function groupCitiesByLetter(
  cities: readonly CityCatalogItem[],
): CityLetterGroup[] {
  const groups = new Map<string, CityCatalogItem[]>();
  for (const city of cities) {
    const existing = groups.get(city.letter);
    if (existing) {
      existing.push(city);
    } else {
      groups.set(city.letter, [city]);
    }
  }
  return Array.from(groups.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([letter, items]) => ({ letter, items }));
}

export function isDuplicateCity(
  worldClocks: readonly WorldClockEntry[],
  candidateTimeZone: string,
): boolean {
  return worldClocks.some((entry) => entry.timeZone === candidateTimeZone);
}
