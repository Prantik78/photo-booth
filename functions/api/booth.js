// Cloudflare Pages Function. Needs a KV namespace bound as BOOTH.
const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const ok = a => Array.isArray(a) && a.length === 4 && a.every(s => typeof s === 'string' && s.startsWith('data:image/jpeg') && s.length < 400000);

export async function onRequest({ request, env }) {
  if (!env.BOOTH) return j({ error: 'KV binding BOOTH missing' }, 500);
  const url = new URL(request.url);

  if (request.method === 'GET') {
    if (url.searchParams.has('ping')) return j({ ok: true });
    const id = url.searchParams.get('id');
    const d = id && await env.BOOTH.get('b:' + id, 'json');
    return d ? j(d) : j({ error: 'not found' }, 404);
  }

  if (request.method === 'POST') {
    const b = await request.json().catch(() => ({}));
    if (!ok(b.frames)) return j({ error: 'bad photos' }, 400);

    if (b.role === 'host') {
      const id = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
      await env.BOOTH.put('b:' + id, JSON.stringify({ host: b.frames, guest: null }), { expirationTtl: 60 * 60 * 24 * 7 });
      return j({ id });
    }
    if (b.role === 'guest') {
      const key = 'b:' + b.id, d = await env.BOOTH.get(key, 'json');
      if (!d) return j({ error: 'not found' }, 404);
      if (d.guest) return j({ error: 'already finished' }, 409);
      d.guest = b.frames;
      await env.BOOTH.put(key, JSON.stringify(d), { expirationTtl: 60 * 60 * 24 * 7 });
      return j({ ok: true });
    }
  }
  return j({ error: 'bad request' }, 400);
}
