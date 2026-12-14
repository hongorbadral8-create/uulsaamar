import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import {
  claimOrVerifyGuestDevice,
  createGuest,
  deleteGuestById,
  getAllGuests,
  getDb,
  getEventSettings,
  getGuestStats,
  resetGuestDeviceLock,
  submitGuestRsvp,
  updateEventSettings,
} from './src/db/database.ts';
import { issueAdminToken, verifyAdminPasscode, verifyAdminToken } from './src/server/auth.ts';
import { isSafeHttpUrl } from './src/utils/mapsParser.ts';
import { validateGuestInput } from './src/utils/slug.ts';
import type { CompanyName, ProgramItem } from './src/types.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  // Initialize SQLite database & seed data immediately on startup
  getDb();

  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    if (!verifyAdminToken(token)) {
      res.status(401).json({ error: 'Админ эрх баталгаажуулалт шаардлагатай.' });
      return;
    }
    next();
  };

  // Public event settings (for root landing showcase)
  app.get('/api/event', (_req: Request, res: Response) => {
    try {
      const settings = getEventSettings();
      res.json({ settings });
    } catch {
      res.status(500).json({ error: 'Мэдээлэл ачаалахад алдаа гарлаа.' });
    }
  });

  // Personalized guest invitation + 1-device access enforcement
  app.get('/api/invite/:slug', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim();
    const deviceToken = String(req.query.deviceToken || req.headers['x-device-token'] || '').trim();

    if (!slug) {
      res.status(400).json({ error: 'Урилгын код буруу байна.' });
      return;
    }

    if (!deviceToken || deviceToken.length < 8) {
      res.status(400).json({ error: 'Төхөөрөмжийн танигч олдсонгүй.' });
      return;
    }

    const result = claimOrVerifyGuestDevice(slug, deviceToken);
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Уучлаарай, энэ урилга олдсонгүй эсвэл устгагдсан байна.' });
      return;
    }

    if (result.status === 'locked') {
      res.status(403).json({
        locked: true,
        error: 'Энэхүү урилга өөр төхөөрөмж дээр аль хэдийн идэвхжсэн байна',
        company: result.guest.company,
      });
      return;
    }

    const settings = getEventSettings();
    res.json({ guest: result.guest, settings });
  });

  // Guest RSVP submission (1-device + no-duplicate enforcement)
  app.post('/api/invite/:slug/rsvp', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim();
    const { deviceToken, rsvp_status, guest_count, guest_note } = req.body ?? {};

    if (typeof deviceToken !== 'string' || deviceToken.trim().length < 8) {
      res.status(400).json({ error: 'Төхөөрөмжийн танигч шаардлагатай.' });
      return;
    }

    if (rsvp_status !== 'attending' && rsvp_status !== 'declined') {
      res.status(400).json({ error: 'Оролцох төлөв буруу байна.' });
      return;
    }

    const countNum = Number(guest_count ?? 1);
    if (rsvp_status === 'attending' && (!Number.isInteger(countNum) || countNum < 1 || countNum > 10)) {
      res.status(400).json({ error: 'Зочдын тоо 1-ээс 10-ын хооронд байх ёстой.' });
      return;
    }

    const noteStr = typeof guest_note === 'string' ? guest_note : '';
    const result = submitGuestRsvp(slug, deviceToken.trim(), rsvp_status, countNum, noteStr);

    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Урилга олдсонгүй.' });
      return;
    }
    if (result.status === 'locked') {
      res.status(403).json({
        locked: true,
        error: 'Энэхүү урилга өөр төхөөрөмж дээр аль хэдийн идэвхжсэн байна',
      });
      return;
    }
    if (result.status === 'already_submitted') {
      res.status(409).json({
        error: 'Таны хариу аль хэдийн бүртгэгдсэн байна.',
        guest: result.guest,
      });
      return;
    }

    res.json({ guest: result.guest });
  });

  // Admin authentication
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const { passcode } = req.body ?? {};
    if (typeof passcode !== 'string' || !verifyAdminPasscode(passcode)) {
      res.status(401).json({ error: 'Нууц үг буруу байна. Дахин шалгана уу.' });
      return;
    }
    const token = issueAdminToken();
    res.json({ token });
  });

  // Admin: verify session
  app.get('/api/admin/session', requireAdmin, (_req: Request, res: Response) => {
    res.json({ authenticated: true });
  });

  // Admin: list guests + stats
  app.get('/api/admin/guests', requireAdmin, (_req: Request, res: Response) => {
    const guests = getAllGuests();
    const stats = getGuestStats();
    res.json({ guests, stats });
  });

  // Admin: create guest
  app.post('/api/admin/guests', requireAdmin, (req: Request, res: Response) => {
    const { name, company } = req.body ?? {};
    const validation = validateGuestInput(String(name || ''), String(company || ''));
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const guest = createGuest(String(name), company as CompanyName);
    const stats = getGuestStats();
    res.status(201).json({ guest, stats });
  });

  // Admin: reset device lock
  app.post('/api/admin/guests/:id/reset-lock', requireAdmin, (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Зочны дугаар буруу байна.' });
      return;
    }
    const updated = resetGuestDeviceLock(id);
    if (!updated) {
      res.status(404).json({ error: 'Зочин олдсонгүй.' });
      return;
    }
    res.json({ guest: updated });
  });

  // Admin: delete guest
  app.delete('/api/admin/guests/:id', requireAdmin, (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Зочны дугаар буруу байна.' });
      return;
    }
    const deleted = deleteGuestById(id);
    if (!deleted) {
      res.status(404).json({ error: 'Зочин олдсонгүй.' });
      return;
    }
    const stats = getGuestStats();
    res.json({ deleted: true, stats });
  });

  // Admin: get settings
  app.get('/api/admin/settings', requireAdmin, (_req: Request, res: Response) => {
    res.json({ settings: getEventSettings() });
  });

  // Admin: update settings
  app.put('/api/admin/settings', requireAdmin, (req: Request, res: Response) => {
    const body = req.body ?? {};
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
      res.status(400).json({ error: 'Арга хэмжээний нэр, уриа, огноо болон байршлыг бүрэн оруулна уу.' });
      return;
    }

    if (
      google_maps_url &&
      /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(google_maps_url) &&
      !isSafeHttpUrl(google_maps_url)
    ) {
      res.status(400).json({ error: 'Google Maps холбоос зөвхөн http эсвэл https байх ёстой.' });
      return;
    }

    const program_json: ProgramItem[] = rawProgram
      .filter((item: unknown): item is ProgramItem => Boolean(item && typeof item === 'object'))
      .map((item: ProgramItem) => ({
        time: String(item.time || '').trim(),
        title: String(item.title || '').trim(),
        description: String(item.description || '').trim(),
      }))
      .filter((item: ProgramItem) => item.time && item.title);

    const updated = updateEventSettings({
      title,
      typewriter_motto,
      event_date,
      venue_name,
      google_maps_url,
      dress_code,
      program_json,
      ceo_message,
      ceo_name,
    });

    res.json({ settings: updated });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
