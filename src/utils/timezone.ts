// Global timezone & location utilities for note codes, drafts, backups, and creation context.

const CONFIGURED_TZ_STORAGE_KEY = "usmle_colab_active_timezone_v1";

const FALLBACK_TIMEZONES = [
  "UTC",
  "America/Sao_Paulo",
  "America/Manaus",
  "America/Fortaleza",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Mexico_City",
  "America/Argentina/Buenos_Aires",
  "America/Bogota",
  "America/Lima",
  "America/Santiago",
  "Europe/London",
  "Europe/Lisbon",
  "Europe/Madrid",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Rome",
  "Europe/Zurich",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Shanghai",
  "Australia/Sydney",
  "Pacific/Auckland",
];

export function isValidIanaTimezone(tz: string): boolean {
  const clean = (tz || "").trim();
  if (!clean) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: clean }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function detectDeviceTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && isValidIanaTimezone(tz)) return tz;
  } catch {
    // Fallback below
  }
  return "UTC";
}

export function getConfiguredTimezone(): string {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(CONFIGURED_TZ_STORAGE_KEY);
      if (saved && isValidIanaTimezone(saved)) return saved;
    } catch {
      // Ignore storage errors
    }
  }
  return detectDeviceTimezone();
}

export function setConfiguredTimezone(tz: string): string {
  const valid = isValidIanaTimezone(tz) ? tz.trim() : detectDeviceTimezone();
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CONFIGURED_TZ_STORAGE_KEY, valid);
    } catch {
      // Ignore storage errors
    }
  }
  return valid;
}

export function getAvailableTimezones(): string[] {
  try {
    const intlAny = Intl as unknown as {
      supportedValuesOf?: (key: string) => string[];
    };
    if (typeof intlAny.supportedValuesOf === "function") {
      const list = intlAny.supportedValuesOf("timeZone");
      if (Array.isArray(list) && list.length > 0) return list;
    }
  } catch {
    // Fallback
  }
  const detected = detectDeviceTimezone();
  return Array.from(new Set([detected, ...FALLBACK_TIMEZONES])).sort();
}

export function getTimezoneOffsetLabel(tz?: string, date = new Date()): string {
  const zone = tz && isValidIanaTimezone(tz) ? tz : getConfiguredTimezone();
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      timeZoneName: "shortOffset",
    }).formatToParts(date);
    const offset = parts.find((p) => p.type === "timeZoneName")?.value;
    if (offset) return offset.replace("GMT", "UTC");
  } catch {
    // Ignore
  }
  return "UTC";
}

export function getDatePartsInTimezone(
  inputDate?: Date | string | number,
  tz?: string
): {
  year: string;
  shortYear: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
  zone: string;
} {
  const zone = tz && isValidIanaTimezone(tz) ? tz : getConfiguredTimezone();
  const d =
    inputDate instanceof Date
      ? inputDate
      : inputDate !== undefined
      ? new Date(inputDate)
      : new Date();
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;

  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(safeDate);
    const get = (t: string, fb: string) =>
      parts.find((p) => p.type === t)?.value || fb;
    const year = get("year", String(safeDate.getFullYear()));
    const month = get("month", String(safeDate.getMonth() + 1).padStart(2, "0"));
    const day = get("day", String(safeDate.getDate()).padStart(2, "0"));
    const rawHour = get("hour", String(safeDate.getHours()).padStart(2, "0"));
    const hour = rawHour === "24" ? "00" : rawHour.padStart(2, "0");
    const minute = get("minute", String(safeDate.getMinutes()).padStart(2, "0"));
    const second = get("second", String(safeDate.getSeconds()).padStart(2, "0"));
    return {
      year,
      shortYear: year.slice(-2),
      month,
      day,
      hour,
      minute,
      second,
      zone,
    };
  } catch {
    const pad2 = (n: number) => String(n).padStart(2, "0");
    const year = String(safeDate.getFullYear());
    return {
      year,
      shortYear: year.slice(-2),
      month: pad2(safeDate.getMonth() + 1),
      day: pad2(safeDate.getDate()),
      hour: pad2(safeDate.getHours()),
      minute: pad2(safeDate.getMinutes()),
      second: pad2(safeDate.getSeconds()),
      zone: "local",
    };
  }
}

export function formatDateTimeInTimezone(
  input?: Date | string | number,
  tz?: string,
  options?: {
    includeSeconds?: boolean;
    includeTimezone?: boolean;
    dateOnly?: boolean;
    timeOnly?: boolean;
  }
): string {
  if (!input) return "";
  const p = getDatePartsInTimezone(input, tz);
  const datePart = `${p.year}-${p.month}-${p.day}`;
  const timePart = options?.includeSeconds
    ? `${p.hour}:${p.minute}:${p.second}`
    : `${p.hour}:${p.minute}`;

  let out = `${datePart} ${timePart}`;
  if (options?.dateOnly) out = datePart;
  else if (options?.timeOnly) out = timePart;

  if (options?.includeTimezone) {
    out += ` (${getTimezoneOffsetLabel(p.zone)})`;
  }
  return out;
}

export function formatBackupTimestampLabel(
  date: Date = new Date(),
  tz?: string
): string {
  const p = getDatePartsInTimezone(date, tz);
  return `${p.year}-${p.month}-${p.day}_${p.hour}-${p.minute}`;
}

export async function detectCurrentLocationLabel(): Promise<{
  label: string;
  latitude?: number;
  longitude?: number;
  inferredTimezone?: string;
}> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new Error("Geolocation unavailable in this browser.");
  }

  const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 7000,
      maximumAge: 120_000,
    });
  });

  const lat = pos.coords.latitude;
  const lon = pos.coords.longitude;
  const coordFallback = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  const inferredTimezone = detectDeviceTimezone();

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lon)}&zoom=12`,
      {
        signal: controller.signal,
        headers: {
          Accept: "application/json",
        },
      }
    );
    window.clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as {
        address?: {
          city?: string;
          town?: string;
          village?: string;
          municipality?: string;
          state?: string;
          country_code?: string;
        };
      };
      const a = data.address;
      const city = a?.city || a?.town || a?.village || a?.municipality || "";
      const state = a?.state || "";
      const country = a?.country_code ? a.country_code.toUpperCase() : "";
      const parts = [city, state, country].filter(Boolean);
      if (parts.length > 0) {
        return {
          label: parts.join(", "),
          latitude: lat,
          longitude: lon,
          inferredTimezone,
        };
      }
    }
  } catch {
    // Offline or reverse-geocode blocked — gracefully fall back to coordinates
  }

  return {
    label: coordFallback,
    latitude: lat,
    longitude: lon,
    inferredTimezone,
  };
}
