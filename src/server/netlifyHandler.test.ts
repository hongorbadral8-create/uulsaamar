import test from 'node:test';
import assert from 'node:assert/strict';
import { handleGalaApiRequest, type GalaBlobAdapter } from './netlifyHandler';

function createMemoryAdapter(): GalaBlobAdapter {
  const map = new Map<string, string>();
  return {
    async getJson<T>(key: string): Promise<T | null> {
      const raw = map.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    },
    async setJson(key: string, value: unknown): Promise<void> {
      map.set(key, JSON.stringify(value));
    },
  };
}

test('netlifyHandler handles public event, guest invite, device lock, RSVP, and admin CRUD', async () => {
  const adapter = createMemoryAdapter();

  // 1. Public event settings
  const eventRes = await handleGalaApiRequest(new Request('https://uulsaamar.netlify.app/api/event'), adapter);
  assert.equal(eventRes.status, 200);
  const eventJson = (await eventRes.json()) as { settings: { title: string } };
  assert.ok(eventJson.settings.title.includes('Алтан Оргил'));

  // 2. Seeded invite claim + 1-device lock
  const inviteRes = await handleGalaApiRequest(
    new Request('https://uulsaamar.netlify.app/.netlify/functions/api/invite/uuls-temuulen-demo?deviceToken=device-token-1111'),
    adapter
  );
  assert.equal(inviteRes.status, 200);

  const lockedRes = await handleGalaApiRequest(
    new Request('https://uulsaamar.netlify.app/api/invite/uuls-temuulen-demo?deviceToken=other-device-2222'),
    adapter
  );
  assert.equal(lockedRes.status, 403);

  // 3. RSVP submit + duplicate prevention
  const rsvpRes = await handleGalaApiRequest(
    new Request('https://uulsaamar.netlify.app/api/invite/uuls-temuulen-demo/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceToken: 'device-token-1111',
        rsvp_status: 'attending',
        guest_count: 2,
        guest_note: 'Баяртай уулзъя',
      }),
    }),
    adapter
  );
  assert.equal(rsvpRes.status, 200);

  const dupRsvpRes = await handleGalaApiRequest(
    new Request('https://uulsaamar.netlify.app/api/invite/uuls-temuulen-demo/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceToken: 'device-token-1111',
        rsvp_status: 'declined',
        guest_count: 1,
      }),
    }),
    adapter
  );
  assert.equal(dupRsvpRes.status, 409);

  // 4. Admin login + guest create + settings update
  const badLogin = await handleGalaApiRequest(
    new Request('https://uulsaamar.netlify.app/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: '00000000' }),
    }),
    adapter
  );
  assert.equal(badLogin.status, 401);

  const goodLogin = await handleGalaApiRequest(
    new Request('https://uulsaamar.netlify.app/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: '99168754' }),
    }),
    adapter
  );
  assert.equal(goodLogin.status, 200);
  const { token } = (await goodLogin.json()) as { token: string };
  assert.ok(token.includes('.'));

  const createRes = await handleGalaApiRequest(
    new Request('https://uulsaamar.netlify.app/api/admin/guests', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: 'Г. Номин', company: 'Шар Нарст' }),
    }),
    adapter
  );
  assert.equal(createRes.status, 201);
  const created = (await createRes.json()) as { guest: { slug: string; id: number } };
  assert.ok(created.guest.slug.startsWith('sharnarst-'));
});
