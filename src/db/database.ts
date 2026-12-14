import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import type { CompanyName, EventSettings, Guest, GuestStats, ProgramItem, RsvpStatus } from '../types.ts';
import { createGuestSlug } from '../utils/slug.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'gala.db');

let dbInstance: DatabaseSync | null = null;

const DEFAULT_PROGRAM: ProgramItem[] = [
  {
    time: '18:30',
    title: 'Хүндэтгэлийн улаан хивс ба угталт',
    description: 'Зочдыг угтах оргилуун дарсны ёслол, дурсгалын гэрэл зураг болон амьд хийлийн аялгуу.',
  },
  {
    time: '19:15',
    title: 'Хоёр оргилын нэгдэл — Нээлтийн ёслол',
    description: 'Уулс Заамар болон Шар Нарст ХХК-ийн шинэ жилийн нээлтийн хүндэтгэлийн ёслол, баярын хундага өргөх мөч.',
  },
  {
    time: '20:00',
    title: 'Баярын оройн зоог ба Алтан шагнал гардуулалт',
    description: 'Оны шилдэг уурхайчид, инженерүүд болон хамт олныг алдаршуулах хүндэтгэлийн ёслол.',
  },
  {
    time: '21:15',
    title: 'Оддын үдэш — Урлаг, амьд хөгжмийн тоглолт',
    description: 'Урилгаар оролцох уран бүтээлчдийн тоглолт, гэнэтийн бэлэг болон азтан шалгаруулах хөтөлбөр.',
  },
  {
    time: '22:30',
    title: 'Алтан шинэ жилийн бүжиг ба үдшийн цэнгүүн',
    description: 'DJ үдэшлэг, баярын оргилуун дарс болон дурсамжит шинэ жилийн үдэш.',
  },
];

const DEFAULT_AUTH_SALT = '0ec6d762ce327351aafcf6290d1ae4b3';
const DEFAULT_AUTH_HASH =
  'b123f8938da190cc11dbc984e5fc40ed1f754379fb4a092541c2cda0963465ab6aa8c341f84e1e1cad59bc5dc06f0b208fed2245e35e415ce2292a29a8d9dfe3';

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS guests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      company TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      rsvp_status TEXT NOT NULL DEFAULT 'pending',
      guest_count INTEGER NOT NULL DEFAULT 1,
      guest_note TEXT NOT NULL DEFAULT '',
      device_token TEXT DEFAULT NULL,
      opened_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS event_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      title TEXT NOT NULL,
      typewriter_motto TEXT NOT NULL,
      event_date TEXT NOT NULL,
      venue_name TEXT NOT NULL,
      google_maps_url TEXT NOT NULL,
      dress_code TEXT NOT NULL,
      program_json TEXT NOT NULL,
      ceo_message TEXT NOT NULL,
      ceo_name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_auth (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      salt TEXT NOT NULL,
      passcode_hash TEXT NOT NULL
    );
  `);

  // Seed admin_auth if missing
  const authRow = db.prepare('SELECT id FROM admin_auth WHERE id = 1').get();
  if (!authRow) {
    db.prepare('INSERT INTO admin_auth (id, salt, passcode_hash) VALUES (1, ?, ?)').run(
      DEFAULT_AUTH_SALT,
      DEFAULT_AUTH_HASH
    );
  }

  // Seed event_settings if missing
  const settingsRow = db.prepare('SELECT id FROM event_settings WHERE id = 1').get();
  if (!settingsRow) {
    db.prepare(`
      INSERT INTO event_settings (
        id, title, typewriter_motto, event_date, venue_name, google_maps_url,
        dress_code, program_json, ceo_message, ceo_name
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'Алтан Оргил — Шинэ Жилийн Цэнгүүн',
      'Хоёр оргилын нэгдэл — Алтан амжилтын шинэ жил',
      '2026-12-28T18:30:00',
      'Шангри-Ла Зочид Буудал, Их Танхим (Grand Ballroom)',
      'https://www.google.com/maps/search/?api=1&query=47.9126,106.9248',
      'Алтан шаргал, гүн номин ногоон эсвэл сонгодог хар өнгийн үдшийн гоёл (Black Tie & Gold Accent)',
      JSON.stringify(DEFAULT_PROGRAM),
      'Эрхэм хүндэт хамт олон, эрхэм зочид та бүхэнд айлчлан ирж буй шинэ оны мэндийг өргөн дэвшүүлье. Уулс Заамар болон Шар Нарст ХХК-ийн хамт олны хөдөлмөр зүтгэл, эв нэгдэл биднийг шинэ оргилд хүргэлээ. Алтан амжилт, шинэ зорилгоо хамтдаа тэмдэглэх шидэт өвлийн баярын үдэшт хүрэлцэн ирэхийг урьж байна.',
      'Уулс Заамар, Шар Нарст ХХК-ийн Захирал'
    );
  }

  // Seed sample guests if table is empty
  const guestCountRow = db.prepare('SELECT COUNT(*) as total FROM guests').get() as { total: number };
  if (guestCountRow.total === 0) {
    const now = new Date().toISOString();
    const insert = db.prepare(`
      INSERT INTO guests (name, company, slug, rsvp_status, guest_count, guest_note, created_at)
      VALUES (?, ?, ?, 'pending', 1, '', ?)
    `);
    insert.run('Б. Тэмүүлэн', 'Уулс Заамар', 'uuls-temuulen-demo', now);
    insert.run('Д. Сарангэрэл', 'Шар Нарст', 'sharnarst-sarangerel-demo', now);
    insert.run('Э. Бат-Оргил', 'Уулс Заамар', 'uuls-bat-orgil-2027', now);
  }

  dbInstance = db;
  return db;
}

export function getAdminAuthRecord(): { salt: string; passcode_hash: string } {
  const db = getDb();
  const row = db.prepare('SELECT salt, passcode_hash FROM admin_auth WHERE id = 1').get() as {
    salt: string;
    passcode_hash: string;
  };
  return row;
}

export function getEventSettings(): EventSettings {
  const db = getDb();
  const row = db.prepare('SELECT * FROM event_settings WHERE id = 1').get() as {
    id: number;
    title: string;
    typewriter_motto: string;
    event_date: string;
    venue_name: string;
    google_maps_url: string;
    dress_code: string;
    program_json: string;
    ceo_message: string;
    ceo_name: string;
  };

  let parsedProgram: ProgramItem[] = DEFAULT_PROGRAM;
  try {
    const raw = JSON.parse(row.program_json);
    if (Array.isArray(raw)) {
      parsedProgram = raw;
    }
  } catch {
    parsedProgram = DEFAULT_PROGRAM;
  }

  return {
    ...row,
    program_json: parsedProgram,
  };
}

export function updateEventSettings(input: Omit<EventSettings, 'id'>): EventSettings {
  const db = getDb();
  db.prepare(`
    UPDATE event_settings
    SET title = ?,
        typewriter_motto = ?,
        event_date = ?,
        venue_name = ?,
        google_maps_url = ?,
        dress_code = ?,
        program_json = ?,
        ceo_message = ?,
        ceo_name = ?
    WHERE id = 1
  `).run(
    input.title.trim(),
    input.typewriter_motto.trim(),
    input.event_date.trim(),
    input.venue_name.trim(),
    input.google_maps_url.trim(),
    input.dress_code.trim(),
    JSON.stringify(input.program_json),
    input.ceo_message.trim(),
    input.ceo_name.trim()
  );
  return getEventSettings();
}

export function getAllGuests(): Guest[] {
  const db = getDb();
  return db.prepare('SELECT * FROM guests ORDER BY id DESC').all() as unknown as Guest[];
}

export function getGuestStats(): GuestStats {
  const db = getDb();
  const row = db.prepare(`
    SELECT
      COUNT(*) AS total_invited,
      SUM(CASE WHEN rsvp_status = 'attending' THEN 1 ELSE 0 END) AS attending_count,
      SUM(CASE WHEN rsvp_status = 'declined' THEN 1 ELSE 0 END) AS declined_count,
      SUM(CASE WHEN rsvp_status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
      SUM(CASE WHEN rsvp_status = 'attending' THEN guest_count ELSE 0 END) AS total_headcount
    FROM guests
  `).get() as Record<string, number | null>;

  return {
    total_invited: Number(row.total_invited ?? 0),
    attending_count: Number(row.attending_count ?? 0),
    declined_count: Number(row.declined_count ?? 0),
    pending_count: Number(row.pending_count ?? 0),
    total_headcount: Number(row.total_headcount ?? 0),
  };
}

export function createGuest(name: string, company: CompanyName): Guest {
  const db = getDb();
  let slug = createGuestSlug(name, company);
  while (db.prepare('SELECT id FROM guests WHERE slug = ?').get(slug)) {
    slug = createGuestSlug(name, company);
  }
  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO guests (name, company, slug, rsvp_status, guest_count, guest_note, created_at)
       VALUES (?, ?, ?, 'pending', 1, '', ?)`
    )
    .run(name.trim(), company, slug, now);

  return db.prepare('SELECT * FROM guests WHERE id = ?').get(info.lastInsertRowid) as unknown as Guest;
}

export function getGuestBySlug(slug: string): Guest | undefined {
  const db = getDb();
  return db.prepare('SELECT * FROM guests WHERE slug = ?').get(slug) as unknown as Guest | undefined;
}

export function claimOrVerifyGuestDevice(
  slug: string,
  deviceToken: string
): { status: 'ok'; guest: Guest } | { status: 'not_found' } | { status: 'locked'; guest: Guest } {
  const db = getDb();
  const existing = getGuestBySlug(slug);
  if (!existing) {
    return { status: 'not_found' };
  }

  if (!existing.device_token) {
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE guests
       SET device_token = ?, opened_at = ?
       WHERE slug = ? AND device_token IS NULL`
    ).run(deviceToken, now, slug);
  }

  const current = getGuestBySlug(slug)!;
  if (current.device_token !== deviceToken) {
    return { status: 'locked', guest: current };
  }

  return { status: 'ok', guest: current };
}

export function submitGuestRsvp(
  slug: string,
  deviceToken: string,
  rsvpStatus: Exclude<RsvpStatus, 'pending'>,
  guestCount: number,
  guestNote: string
):
  | { status: 'ok'; guest: Guest }
  | { status: 'not_found' }
  | { status: 'locked' }
  | { status: 'already_submitted'; guest: Guest } {
  const db = getDb();
  const existing = getGuestBySlug(slug);
  if (!existing) {
    return { status: 'not_found' };
  }

  if (existing.device_token && existing.device_token !== deviceToken) {
    return { status: 'locked' };
  }

  if (existing.rsvp_status !== 'pending') {
    return { status: 'already_submitted', guest: existing };
  }

  const safeCount = rsvpStatus === 'attending' ? Math.max(1, Math.min(10, Math.floor(guestCount))) : 0;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE guests
    SET rsvp_status = ?,
        guest_count = ?,
        guest_note = ?,
        device_token = COALESCE(device_token, ?),
        opened_at = COALESCE(opened_at, ?)
    WHERE slug = ? AND rsvp_status = 'pending'
  `).run(rsvpStatus, safeCount, guestNote.trim().slice(0, 250), deviceToken, now, slug);

  const updated = getGuestBySlug(slug)!;
  return { status: 'ok', guest: updated };
}

export function resetGuestDeviceLock(id: number): Guest | undefined {
  const db = getDb();
  db.prepare('UPDATE guests SET device_token = NULL, opened_at = NULL WHERE id = ?').run(id);
  return db.prepare('SELECT * FROM guests WHERE id = ?').get(id) as unknown as Guest | undefined;
}

export function deleteGuestById(id: number): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM guests WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}
