interface Env {
  DB: D1Database;
  ADMIN_KEY?: string;
}

const MAX_BODY_BYTES = 65536;

function valid(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}

function isJsonContentType(request: Request): boolean {
  const raw = request.headers.get('Content-Type');
  if (!raw) return false;
  const mediaType = raw.split(';')[0]?.trim().toLowerCase();
  return mediaType === 'application/json';
}

async function readBoundedJson(
  request: Request,
  maxBytes: number
): Promise<{ ok: true; value: Record<string, unknown> } | { ok: false; status: 400 | 413 }> {
  const declared = request.headers.get('Content-Length');
  if (declared !== null) {
    const size = Number(declared);
    if (!Number.isFinite(size) || size < 0) return { ok: false, status: 400 };
    if (size > maxBytes) return { ok: false, status: 413 };
  }
  if (!request.body) return { ok: false, status: 400 };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400 };
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(merged));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ok: false, status: 400 };
    return { ok: true, value: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400 };
  }
}

function timingSafeMatch(expected: Uint8Array, supplied: Uint8Array): boolean {
  if (expected.length !== supplied.length) return false;
  if (typeof crypto.subtle.timingSafeEqual === 'function') {
    return crypto.subtle.timingSafeEqual(expected, supplied);
  }
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected[i] ^ supplied[i];
  }
  return diff === 0;
}

async function submit(request: Request, db: D1Database) {
  if (!isJsonContentType(request)) return new Response(null, { status: 415 });
  const parsed = await readBoundedJson(request, MAX_BODY_BYTES);
  if (!parsed.ok) return new Response(null, { status: parsed.status });
  const { name, email, message, title, id } = parsed.value;
  if (
    !valid(name, 255) ||
    !valid(title, 255) ||
    !valid(email, 255) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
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
    if (!timingSafeMatch(expected, supplied)) return new Response(null, { status: 401 });
    if (path === '/admin/notes' && request.method === 'GET') {
      const { results } = await env.DB.prepare(
        'SELECT id,name,email,title,message,status,created_at,approved_at FROM notes ORDER BY created_at DESC,id DESC'
      ).all();
      return Response.json(results);
    }
    const match = /^\/admin\/notes\/([1-9]\d*)$/.exec(path);
    if (!match) return new Response(null, { status: 404 });
    const id = Number(match[1]);
    if (!Number.isSafeInteger(id)) return new Response(null, { status: 404 });
    if (request.method === 'DELETE') {
      await env.DB.prepare('DELETE FROM notes WHERE id=?').bind(id).run();
      return new Response(null, { status: 204 });
    }
    if (request.method === 'PATCH') {
      const update = await readBoundedJson(request, 1024);
      if (!update.ok) return new Response(null, { status: update.status });
      if (update.value.status !== 'approved' && update.value.status !== 'rejected')
        return new Response(null, { status: 400 });
      await env.DB.prepare('UPDATE notes SET status=?,approved_at=? WHERE id=?')
        .bind(update.value.status, update.value.status === 'approved' ? new Date().toISOString() : null, id)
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
