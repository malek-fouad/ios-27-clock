export interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone);
  if (cached) return cached;

  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  formatterCache.set(timeZone, fmt);
  return fmt;
}

export function getLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getZonedDateParts(
  nowMs: number,
  timeZone: string,
): ZonedDateParts {
  const parts = getPartsFormatter(timeZone).formatToParts(new Date(nowMs));
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  const rawHour = read('hour');
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: read('minute'),
    second: read('second'),
  };
}

export function getTimeZoneOffsetMinutes(
  nowMs: number,
  timeZone: string,
): number {
  const parts = getZonedDateParts(nowMs, timeZone);
  const zonedAsUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    0,
  );
  const baseMinuteUtcMs = Math.floor(nowMs / 60_000) * 60_000;
  return Math.round((zonedAsUtcMs - baseMinuteUtcMs) / 60_000);
}

export function formatOffsetLabel(diffMinutes: number): string {
  const sign = diffMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(Math.round(diffMinutes));
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;

  if (mins === 0) {
    const unit = hours === 1 ? 'HR' : 'HRS';
    return `${sign}${hours}${unit}`;
  }
  return `${sign}${hours}:${String(mins).padStart(2, '0')}HRS`;
}

export function formatRelativeDayAndOffset(
  nowMs: number,
  targetTimeZone: string,
  referenceTimeZone: string = getLocalTimeZone(),
): string {
  const target = getZonedDateParts(nowMs, targetTimeZone);
  const ref = getZonedDateParts(nowMs, referenceTimeZone);

  const targetDayUtc = Date.UTC(target.year, target.month - 1, target.day);
  const refDayUtc = Date.UTC(ref.year, ref.month - 1, ref.day);
  const dayDiff = Math.round((targetDayUtc - refDayUtc) / 86_400_000);

  let dayLabel = 'Today';
  if (dayDiff >= 1) dayLabel = 'Tomorrow';
  else if (dayDiff <= -1) dayLabel = 'Yesterday';

  const diffMinutes =
    getTimeZoneOffsetMinutes(nowMs, targetTimeZone) -
    getTimeZoneOffsetMinutes(nowMs, referenceTimeZone);

  return `${dayLabel}, ${formatOffsetLabel(diffMinutes)}`;
}

export function formatWorldClockTime(
  nowMs: number,
  timeZone: string,
  use24Hour: boolean,
): { digits: string; period: string } {
  const { hour, minute } = getZonedDateParts(nowMs, timeZone);
  const mm = String(minute).padStart(2, '0');

  if (use24Hour) {
    return {
      digits: `${String(hour).padStart(2, '0')}:${mm}`,
      period: '',
    };
  }

  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 || 12;
  return {
    digits: `${h12}:${mm}`,
    period,
  };
}

export function isDaytimeHour(hour24: number): boolean {
  return hour24 >= 6 && hour24 < 18;
}

export interface AnalogHandAngles {
  hourDeg: number;
  minuteDeg: number;
  secondDeg: number;
  isDaytime: boolean;
}

export function getAnalogHandAngles(
  nowMs: number,
  timeZone: string,
): AnalogHandAngles {
  const { hour, minute, second } = getZonedDateParts(nowMs, timeZone);
  const secondDeg = second * 6;
  const minuteDeg = (minute + second / 60) * 6;
  const hourDeg = ((hour % 12) + minute / 60 + second / 3600) * 30;
  return {
    hourDeg,
    minuteDeg,
    secondDeg,
    isDaytime: isDaytimeHour(hour),
  };
}
