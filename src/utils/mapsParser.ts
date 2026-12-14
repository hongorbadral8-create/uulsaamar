export interface ParsedGoogleMap {
  embedUrl: string;
  openUrl: string;
  isValid: boolean;
  label: string;
}

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Validates that a user-provided URL uses http/https (blocks javascript:, data:, etc.).
 */
export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Extracts coordinates or query strings from a Google Maps URL, raw lat/lng, or venue name,
 * returning both a safe embeddable iframe URL and a direct Google Maps navigation URL.
 */
export function parseGoogleMapsUrl(rawInput: string, fallbackVenue = 'Улаанбаатар'): ParsedGoogleMap {
  const trimmed = (rawInput || '').trim();
  const safeVenue = (fallbackVenue || 'Улаанбаатар').trim();

  if (!trimmed) {
    const query = encodeURIComponent(safeVenue);
    return {
      embedUrl: `https://maps.google.com/maps?q=${query}&t=&z=15&ie=UTF8&iwloc=&output=embed`,
      openUrl: `https://www.google.com/maps/search/?api=1&query=${query}`,
      isValid: false,
      label: safeVenue,
    };
  }

  // Handle raw "lat, lng" coordinate strings directly
  const rawCoordMatch = trimmed.match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (rawCoordMatch) {
    const coords = `${rawCoordMatch[1]},${rawCoordMatch[2]}`;
    return {
      embedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(coords)}&t=&z=15&ie=UTF8&iwloc=&output=embed`,
      openUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coords)}`,
      isValid: true,
      label: coords,
    };
  }

  // Handle full URLs
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    if (!isSafeHttpUrl(trimmed)) {
      const query = encodeURIComponent(safeVenue);
      return {
        embedUrl: `https://maps.google.com/maps?q=${query}&t=&z=15&ie=UTF8&iwloc=&output=embed`,
        openUrl: `https://www.google.com/maps/search/?api=1&query=${query}`,
        isValid: false,
        label: safeVenue,
      };
    }

    try {
      const url = new URL(trimmed);

      // 1) Already an embed URL
      if (url.pathname.includes('/maps/embed') || url.searchParams.get('output') === 'embed') {
        return {
          embedUrl: url.toString(),
          openUrl: url.toString().replace(/([?&])output=embed(&|$)/, '$1').replace(/[?&]$/, ''),
          isValid: true,
          label: safeVenue,
        };
      }

      // 2) ?q=... or ?query=... or ?ll=...
      const queryParam =
        url.searchParams.get('query') ||
        url.searchParams.get('q') ||
        url.searchParams.get('destination') ||
        url.searchParams.get('ll');
      if (queryParam) {
        const q = encodeURIComponent(queryParam.trim());
        return {
          embedUrl: `https://maps.google.com/maps?q=${q}&t=&z=15&ie=UTF8&iwloc=&output=embed`,
          openUrl: trimmed,
          isValid: true,
          label: queryParam.trim(),
        };
      }

      // 3) /maps/place/<PlaceName>/@<lat>,<lng>
      const atCoordMatch = url.pathname.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
      const placeMatch = url.pathname.match(/\/maps\/place\/([^/]+)/);
      if (atCoordMatch) {
        const coords = `${atCoordMatch[1]},${atCoordMatch[2]}`;
        const placeName = placeMatch ? decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')) : coords;
        const embedTarget = placeMatch ? `${placeName} ${coords}` : coords;
        return {
          embedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(embedTarget)}&t=&z=15&ie=UTF8&iwloc=&output=embed`,
          openUrl: trimmed,
          isValid: true,
          label: placeName,
        };
      }

      if (placeMatch) {
        const placeName = decodeURIComponent(placeMatch[1].replace(/\+/g, ' '));
        return {
          embedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(placeName)}&t=&z=15&ie=UTF8&iwloc=&output=embed`,
          openUrl: trimmed,
          isValid: true,
          label: placeName,
        };
      }

      // 4) Short URLs (maps.app.goo.gl / goo.gl/maps) — preserve direct navigation link and embed fallback venue
      const query = encodeURIComponent(safeVenue);
      return {
        embedUrl: `https://maps.google.com/maps?q=${query}&t=&z=15&ie=UTF8&iwloc=&output=embed`,
        openUrl: trimmed,
        isValid: true,
        label: safeVenue,
      };
    } catch {
      // Fall through to text query
    }
  }

  // Plain address / place name string
  const query = encodeURIComponent(trimmed);
  return {
    embedUrl: `https://maps.google.com/maps?q=${query}&t=&z=15&ie=UTF8&iwloc=&output=embed`,
    openUrl: `https://www.google.com/maps/search/?api=1&query=${query}`,
    isValid: true,
    label: trimmed,
  };
}
