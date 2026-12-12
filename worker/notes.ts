interface Env {
  DB: D1Database;
  ADMIN_KEY?: string;
}

function valid(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}

async function submit(request: Request, db: D1Database) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return new Response(null, { status: 415 });
  const size = Number(request.headers.get('Content-Length') ?? NaN);
  if (!Number.isFinite(size) || size > 65536) return new Response(null, { status: 413 });
  const data = await request.json<Record<string, unknown>>().catch(() => null);
  if (!data) return new Response(null, { status: 400 });
  const { name, email, message, title, id } = data;
  if (
    !valid(name, 255) ||
    !valid(title, 255) ||
    !valid(email, 255) ||
    !/^\S+@\S+$/.test(email) ||
    !valid(message, 10000) ||
    !valid(id, 64) ||
    !/^[a-zA-Z0-9-]+$/.test(id)
  )
    return new Response(null, { status: 400 });
  await db
    .prepare(
      'INSERT INTO notes(submission_id,name,email,title,message) VALUES (?,?,?,?,?) ON CONFLICT(submission_id) DO NOTHING'
    )
    .bind(id, name.trim(), email.trim(), title.trim(), message.trim())
    .run();
  return new Response(null, { status: 204 });
}

async function route(request: Request, env: Env) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  const path = new URL(request.url).pathname;
  if (path === '/notes' && request.method === 'POST') return submit(request, env.DB);
  if (path === '/notes' && request.method === 'GET') {
    const { results } = await env.DB.prepare(
      "SELECT id,name,title,message,status,created_at FROM notes WHERE status='approved' ORDER BY created_at DESC,id DESC"
    ).all();
    return Response.json(results);
  }
  if (path === '/admin/notes' || path.startsWith('/admin/notes/')) {
    if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 32) return new Response(null, { status: 503 });
    const encoder = new TextEncoder();
    const expected = encoder.encode('Bearer ' + env.ADMIN_KEY);
    const supplied = encoder.encode(request.headers.get('Authorization') ?? '');
    if (expected.length !== supplied.length || !crypto.subtle.timingSafeEqual(expected, supplied))
      return new Response(null, { status: 401 });
    if (path === '/admin/notes' && request.method === 'GET') {
      const { results } = await env.DB.prepare(
        'SELECT id,name,email,title,message,status,created_at,approved_at FROM notes ORDER BY created_at DESC,id DESC'
      ).all();
      return Response.json(results);
    }
    const match = /^\/admin\/notes\/([1-9]\d*)$/.exec(path);
    if (!match) return new Response(null, { status: 404 });
    const id = Number(match[1]);
    if (request.method === 'DELETE') {
      await env.DB.prepare('DELETE FROM notes WHERE id=?').bind(id).run();
      return new Response(null, { status: 204 });
    }
    if (request.method === 'PATCH') {
      const update = await request.json<{ status: string }>().catch(() => null);
      if (update?.status !== 'approved' && update?.status !== 'rejected') return new Response(null, { status: 400 });
      await env.DB.prepare('UPDATE notes SET status=?,approved_at=? WHERE id=?')
        .bind(update.status, update.status === 'approved' ? new Date().toISOString() : null, id)
        .run();
      return new Response(null, { status: 204 });
    }
  }
  return new Response(null, { status: 404 });
}

export default {
  async fetch(request: Request, env: Env) {
    const origin = request.headers.get('Origin');
    if (
      origin &&
      !['https://kd.works', 'https://www.kd.works'].includes(origin) &&
      !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
    )
      return new Response(null, { status: 403 });
    const response = await route(request, env).catch(() => new Response(null, { status: 500 }));
    if (origin) response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Vary', 'Origin');
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    return response;
  },
};
