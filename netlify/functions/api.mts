import type { Context } from '@netlify/functions';
import { getStore } from '@netlify/blobs';
import { handleGalaApiRequest, type GalaBlobAdapter } from '../../src/server/netlifyHandler.ts';

const STORE_NAME = 'gala-invitation-data';

export default async (req: Request, _context: Context): Promise<Response> => {
  try {
    const store = getStore({ name: STORE_NAME, consistency: 'strong' });
    const adapter: GalaBlobAdapter = {
      async getJson<T>(key: string): Promise<T | null> {
        const result = await store.get(key, { type: 'json' });
        return (result ?? null) as T | null;
      },
      async setJson(key: string, value: unknown): Promise<void> {
        await store.setJSON(key, value);
      },
    };

    return await handleGalaApiRequest(req, adapter);
  } catch (err) {
    console.error('Netlify API error:', err);
    return new Response(JSON.stringify({ error: 'Серверийн дотоод алдаа гарлаа.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
};
