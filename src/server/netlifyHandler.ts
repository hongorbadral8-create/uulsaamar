import crypto from 'node:crypto';
import type {
  CompanyName,
  EventSettings,
  Guest,
  GuestStats,
  ProgramItem,
  RsvpStatus,
} from '../types.ts';
import { isSafeHttpUrl } from '../utils/mapsParser.ts';
import { createGuestSlug, validateGuestInput } from '../utils/slug.ts';
import {
  issueAdminTokenWithSecret,
  verifyAdminTokenWithSecret,
  verifyPasscodeAgainstRecord,
} from './authCore.ts';
import { createDefaultEventSettings, createSeedGuests } from './defaults.ts';

export interface GalaBlobAdapter {
  getJson<T>(key: string): Promise<T | null>;
  setJson(key: string, value: unknown): Promise<void>;
}

const SETTINGS_KEY = 'event_settings';
const GUESTS_KEY = 'guests';
const SESSION_SECRET_KEY = 'session_secret';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function computeStats(guests: Guest[]): GuestStats {
  let attending_count = 0;
  let declined_count = 0;
  let pending_count = 0;
  let total_headcount = 0;

  for (const g of guests) {
    if (g.rsvp_status === 'attending') {
      attending_count += 1;
      total_headcount += g.guest_count;
    } else if (g.rsvp_status === 'declined') {
      declined_count += 1;
    } else {
      pending_count += 1;
    }
  }

  return {
    total_invited: guests.length,
    attending_count,
    declined_count,
    pending_count,
    total_headcount,
  };
}

async function loadSettings(adapter: GalaBlobAdapter): Promise<EventSettings> {
  const existing = await adapter.getJson<EventSettings>(SETTINGS_KEY);
  if (existing && typeof existing === 'object' && existing.title) {
    return existing;
  }
  const initial = createDefaultEventSettings();
  await adapter.setJson(SETTINGS_KEY, initial);
  return initial;
}

async function loadGuests(adapter: GalaBlobAdapter): Promise<Guest[]> {
  const existing = await adapter.getJson<Guest[]>(GUESTS_KEY);
  if (Array.isArray(existing)) {
    return existing;
  }
  const seeded = createSeedGuests();
  await adapter.setJson(GUESTS_KEY, seeded);
  return seeded;
}

async function getOrCreateSessionSecret(adapter: GalaBlobAdapter): Promise<string> {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;

  const existing = await adapter.getJson<string>(SESSION_SECRET_KEY);
  if (typeof existing === 'string' && existing.length >= 32) {
    return existing;
  }

  const generated = crypto.randomBytes(32).toString('hex');
  await adapter.setJson(SESSION_SECRET_KEY, generated);
  return generated;
}

async function readJsonBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = await req.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function normalizeApiPath(pathname: string): string {
  const stripped = pathname.replace(/^\/(?:\.netlify\/functions\/api|api)(?=\/|$)/, '');
  if (!stripped || stripped === '/') return '/';
  return stripped.startsWith('/') ? stripped : `/${stripped}`;
}

export async function handleGalaApiRequest(
  req: Request,
  adapter: GalaBlobAdapter
): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const url = new URL(req.url);
  const subPath = normalizeApiPath(url.pathname);
  const method = req.method.toUpperCase();

  // Public event settings
  if (method === 'GET' && subPath === '/event') {
    const settings = await loadSettings(adapter);
    return jsonResponse({ settings });
  }

  // Personalized guest invitation + 1-device access enforcement
  const inviteMatch = subPath.match(/^\/invite\/([^/]+)$/);
  if (method === 'GET' && inviteMatch) {
    const slug = decodeURIComponent(inviteMatch[1] || '').trim();
    const deviceToken = String(
      url.searchParams.get('deviceToken') || req.headers.get('x-device-token') || ''
    ).trim();

    if (!slug) {
      return jsonResponse({ error: 'Урилгын код буруу байна.' }, 400);
    }
    if (!deviceToken || deviceToken.length < 8) {
      return jsonResponse({ error: 'Төхөөрөмжийн танигч олдсонгүй.' }, 400);
    }

    const guests = await loadGuests(adapter);
    const idx = guests.findIndex((g) => g.slug === slug);
    if (idx === -1) {
      return jsonResponse(
        { error: 'Уучлаарай, энэ урилга олдсонгүй эсвэл устгагдсан байна.' },
        404
      );
    }

    const current = guests[idx];
    if (!current.device_token) {
      const updated: Guest = {
        ...current,
        device_token: deviceToken,
        opened_at: new Date().toISOString(),
      };
      guests[idx] = updated;
      await adapter.setJson(GUESTS_KEY, guests);
      const settings = await loadSettings(adapter);
      return jsonResponse({ guest: updated, settings });
    }

    if (current.device_token !== deviceToken) {
      return jsonResponse(
        {
          locked: true,
          error: 'Энэхүү урилга өөр төхөөрөмж дээр аль хэдийн идэвхжсэн байна',
          company: current.company,
        },
        403
      );
    }

    const settings = await loadSettings(adapter);
    return jsonResponse({ guest: current, settings });
  }

  // Guest RSVP submission
  const rsvpMatch = subPath.match(/^\/invite\/([^/]+)\/rsvp$/);
  if (method === 'POST' && rsvpMatch) {
    const slug = decodeURIComponent(rsvpMatch[1] || '').trim();
    const body = await readJsonBody(req);
    const { deviceToken, rsvp_status, guest_count, guest_note } = body;

    if (typeof deviceToken !== 'string' || deviceToken.trim().length < 8) {
      return jsonResponse({ error: 'Төхөөрөмжийн танигч шаардлагатай.' }, 400);
    }
    if (rsvp_status !== 'attending' && rsvp_status !== 'declined') {
      return jsonResponse({ error: 'Оролцох төлөв буруу байна.' }, 400);
    }

    const countNum = Number(guest_count ?? 1);
    if (rsvp_status === 'attending' && (!Number.isInteger(countNum) || countNum < 1 || countNum > 10)) {
      return jsonResponse({ error: 'Зочдын тоо 1-ээс 10-ын хооронд байх ёстой.' }, 400);
    }

    const guests = await loadGuests(adapter);
    const idx = guests.findIndex((g) => g.slug === slug);
    if (idx === -1) {
      return jsonResponse({ error: 'Урилга олдсонгүй.' }, 404);
    }

    const existing = guests[idx];
    const tokenTrimmed = deviceToken.trim();
    if (existing.device_token && existing.device_token !== tokenTrimmed) {
      return jsonResponse(
        {
          locked: true,
          error: 'Энэхүү урилга өөр төхөөрөмж дээр аль хэдийн идэвхжсэн байна',
        },
        403
      );
    }

    if (existing.rsvp_status !== 'pending') {
      return jsonResponse(
        {
          error: 'Таны хариу аль хэдийн бүртгэгдсэн байна.',
          guest: existing,
        },
        409
      );
    }

    const safeCount =
      rsvp_status === 'attending' ? Math.max(1, Math.min(10, Math.floor(countNum))) : 0;
    const noteStr = typeof guest_note === 'string' ? guest_note.trim().slice(0, 250) : '';
    const now = new Date().toISOString();

    const updated: Guest = {
      ...existing,
      rsvp_status: rsvp_status as Exclude<RsvpStatus, 'pending'>,
      guest_count: safeCount,
      guest_note: noteStr,
      device_token: existing.device_token ?? tokenTrimmed,
      opened_at: existing.opened_at ?? now,
    };

    guests[idx] = updated;
    await adapter.setJson(GUESTS_KEY, guests);
    return jsonResponse({ guest: updated });
  }

  // Admin login
  if (method === 'POST' && subPath === '/admin/login') {
    const body = await readJsonBody(req);
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    if (!verifyPasscodeAgainstRecord(passcode)) {
      return jsonResponse({ error: 'Нууц үг буруу байна. Дахин шалгана уу.' }, 401);
    }
    const secret = await getOrCreateSessionSecret(adapter);
    const token = issueAdminTokenWithSecret(secret);
    return jsonResponse({ token });
  }

  // Auth gate for all other /admin/* routes
  if (subPath.startsWith('/admin')) {
    const authHeader = req.headers.get('authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const secret = await getOrCreateSessionSecret(adapter);
    if (!verifyAdminTokenWithSecret(token, secret)) {
      return jsonResponse({ error: 'Админ эрх баталгаажуулалт шаардлагатай.' }, 401);
    }

    if (method === 'GET' && subPath === '/admin/session') {
      return jsonResponse({ authenticated: true });
    }

    if (method === 'GET' && subPath === '/admin/guests') {
      const guests = await loadGuests(adapter);
      const sorted = [...guests].sort((a, b) => b.id - a.id);
      return jsonResponse({ guests: sorted, stats: computeStats(sorted) });
    }

    if (method === 'POST' && subPath === '/admin/guests') {
      const body = await readJsonBody(req);
      const name = String(body.name || '');
      const company = String(body.company || '');
      const validation = validateGuestInput(name, company);
      if (!validation.valid) {
        return jsonResponse({ error: validation.error }, 400);
      }

      const guests = await loadGuests(adapter);
      let slug = createGuestSlug(name, company);
      while (guests.some((g) => g.slug === slug)) {
        slug = createGuestSlug(name, company);
      }

      const nextId = guests.reduce((maxId, g) => Math.max(maxId, g.id), 0) + 1;
      const guest: Guest = {
        id: nextId,
        name: name.trim(),
        company: company as CompanyName,
        slug,
        rsvp_status: 'pending',
        guest_count: 1,
        guest_note: '',
        device_token: null,
        opened_at: null,
        created_at: new Date().toISOString(),
      };

      const nextGuests = [guest, ...guests];
      await adapter.setJson(GUESTS_KEY, nextGuests);
      return jsonResponse({ guest, stats: computeStats(nextGuests) }, 201);
    }

    const resetMatch = subPath.match(/^\/admin\/guests\/(\d+)\/reset-lock$/);
    if (method === 'POST' && resetMatch) {
      const id = Number(resetMatch[1]);
      if (!Number.isInteger(id) || id <= 0) {
        return jsonResponse({ error: 'Зочны дугаар буруу байна.' }, 400);
      }
      const guests = await loadGuests(adapter);
      const idx = guests.findIndex((g) => g.id === id);
      if (idx === -1) {
        return jsonResponse({ error: 'Зочин олдсонгүй.' }, 404);
      }
      const updated: Guest = { ...guests[idx], device_token: null, opened_at: null };
      guests[idx] = updated;
      await adapter.setJson(GUESTS_KEY, guests);
      return jsonResponse({ guest: updated });
    }

    const deleteMatch = subPath.match(/^\/admin\/guests\/(\d+)$/);
    if (method === 'DELETE' && deleteMatch) {
      const id = Number(deleteMatch[1]);
      if (!Number.isInteger(id) || id <= 0) {
        return jsonResponse({ error: 'Зочны дугаар буруу байна.' }, 400);
      }
      const guests = await loadGuests(adapter);
      const filtered = guests.filter((g) => g.id !== id);
      if (filtered.length === guests.length) {
        return jsonResponse({ error: 'Зочин олдсонгүй.' }, 404);
      }
      await adapter.setJson(GUESTS_KEY, filtered);
      return jsonResponse({ deleted: true, stats: computeStats(filtered) });
    }

    if (method === 'GET' && subPath === '/admin/settings') {
      const settings = await loadSettings(adapter);
      return jsonResponse({ settings });
    }

    if (method === 'PUT' && subPath === '/admin/settings') {
      const body = await readJsonBody(req);
      const title = String(body.title || '').trim();
      const typewriter_motto = String(body.typewriter_motto || '').trim();
      const event_date = String(body.event_date || '').trim();
      const venue_name = String(body.venue_name || '').trim();
      const google_maps_url = String(body.google_maps_url || '').trim();
      const dress_code = String(body.dress_code || '').trim();
      const ceo_message = String(body.ceo_message || '').trim();
      const ceo_name = String(body.ceo_name || 'Ерөнхий захирал').trim();
      const rawProgram = Array.isArray(body.program_json) ? body.program_json : [];

      if (!title || !typewriter_motto || !event_date || !venue_name) {
        return jsonResponse(
          { error: 'Арга хэмжээний нэр, уриа, огноо болон байршлыг бүрэн оруулна уу.' },
          400
        );
      }

      if (
        google_maps_url &&
        /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(google_maps_url) &&
        !isSafeHttpUrl(google_maps_url)
      ) {
        return jsonResponse(
          { error: 'Google Maps холбоос зөвхөн http эсвэл https байх ёстой.' },
          400
        );
      }

      const program_json: ProgramItem[] = rawProgram
        .filter((item: unknown): item is ProgramItem => Boolean(item && typeof item === 'object'))
        .map((item: ProgramItem) => ({
          time: String(item.time || '').trim(),
          title: String(item.title || '').trim(),
          description: String(item.description || '').trim(),
        }))
        .filter((item: ProgramItem) => item.time && item.title);

      const updated: EventSettings = {
        id: 1,
        title,
        typewriter_motto,
        event_date,
        venue_name,
        google_maps_url,
        dress_code,
        program_json,
        ceo_message,
        ceo_name,
      };
      await adapter.setJson(SETTINGS_KEY, updated);
      return jsonResponse({ settings: updated });
    }
  }

  return jsonResponse({ error: 'Хүсэлтийн зам олдсонгүй.' }, 404);
}
