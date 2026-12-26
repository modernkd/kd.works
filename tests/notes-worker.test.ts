import { describe, expect, it } from 'vite-plus/test';
import notesWorker from '../worker/notes';

const ADMIN_KEY = 'local-test-only-not-a-real-credential-1234';

interface NoteRow {
  id: number;
  submission_id: string;
  name: string;
  email: string;
  title: string;
  message: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  approved_at: string | null;
}

function createFakeD1() {
  const rows: NoteRow[] = [];
  let nextId = 1;
  const db = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          args = values;
          return stmt;
        },
        async run() {
          if (sql.startsWith('INSERT INTO notes')) {
            const [submission_id, name, email, title, message] = args as string[];
            if (rows.some((r) => r.submission_id === submission_id)) return { meta: { changes: 0 } };
            rows.push({
              id: nextId++,
              submission_id,
              name,
              email,
              title,
              message,
              status: 'pending',
              created_at: new Date().toISOString(),
              approved_at: null,
            });
            return { meta: { changes: 1 } };
          }
          if (sql.startsWith('DELETE FROM notes')) {
            const [id] = args as number[];
            const idx = rows.findIndex((r) => r.id === id);
            if (idx === -1) return { meta: { changes: 0 } };
            rows.splice(idx, 1);
            return { meta: { changes: 1 } };
          }
          if (sql.startsWith('UPDATE notes SET status=?')) {
            const [status, approved_at, id] = args as ['approved' | 'rejected', string | null, number];
            const row = rows.find((r) => r.id === id);
            if (!row) return { meta: { changes: 0 } };
            row.status = status;
            row.approved_at = approved_at;
            return { meta: { changes: 1 } };
          }
          throw new Error('Unhandled SQL run: ' + sql);
        },
        async all() {
          if (sql.includes("WHERE status='approved'")) {
            return {
              results: rows
                .filter((r) => r.status === 'approved')
                .map(({ id, name, title, message, status, created_at }) => ({
                  id,
                  name,
                  title,
                  message,
                  status,
                  created_at,
                })),
            };
          }
          return { results: rows.map((r) => ({ ...r })) };
        },
      };
      return stmt;
    },
  };
  return { db: db as unknown as D1Database, rows };
}

describe('notes worker regressions', () => {
  it('accepts chunked JSON submissions without Content-Length and handles case-insensitive media type', async () => {
    const fake = createFakeD1();
    const env = { DB: fake.db, ADMIN_KEY };
    const res = await notesWorker.fetch(
      new Request('https://notes.test/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'Application/JSON; charset=utf-8' },
        body: JSON.stringify({
          id: 'sub-chunked',
          name: 'Ada',
          email: 'ada@example.com',
          title: 'Hello',
          message: 'Chunked note',
        }),
      }),
      env
    );
    expect(res.status).toBe(204);
    expect(fake.rows).toHaveLength(1);
  });

  it('rejects non-JSON Content-Type prefixes such as application/json-evil', async () => {
    const fake = createFakeD1();
    const body = JSON.stringify({
      id: 'sub-evil',
      name: 'Ada',
      email: 'ada@example.com',
      title: 'Hello',
      message: 'Bad media type',
    });
    const res = await notesWorker.fetch(
      new Request('https://notes.test/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json-evil', 'Content-Length': String(body.length) },
        body,
      }),
      { DB: fake.db, ADMIN_KEY }
    );
    expect(res.status).toBe(415);
    expect(fake.rows).toHaveLength(0);
  });

  it('rejects oversized bodies even when Content-Length is spoofed small', async () => {
    const fake = createFakeD1();
    const body = JSON.stringify({
      id: 'sub-big',
      name: 'Ada',
      email: 'ada@example.com',
      title: 'Big',
      message: 'x'.repeat(70000),
    });
    const res = await notesWorker.fetch(
      new Request('https://notes.test/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': '10' },
        body,
      }),
      { DB: fake.db, ADMIN_KEY }
    );
    expect(res.status).toBe(413);
    expect(fake.rows).toHaveLength(0);
  });

  it('rejects malformed emails and unsafe integer admin IDs', async () => {
    const fake = createFakeD1();
    const env = { DB: fake.db, ADMIN_KEY };
    const badEmail = await notesWorker.fetch(
      new Request('https://notes.test/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'sub-email',
          name: 'Ada',
          email: '@@',
          title: 'Bad',
          message: 'Invalid email',
        }),
      }),
      env
    );
    expect(badEmail.status).toBe(400);

    const unsafeId = await notesWorker.fetch(
      new Request('https://notes.test/admin/notes/99999999999999999999999', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${ADMIN_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'approved' }),
      }),
      env
    );
    expect(unsafeId.status).toBe(404);
  });

  it('keeps submissions idempotent and never exposes email on public GET /notes', async () => {
    const fake = createFakeD1();
    const env = { DB: fake.db, ADMIN_KEY };
    const body = JSON.stringify({
      id: 'sub-idem',
      name: 'Ada',
      email: 'secret@example.com',
      title: 'Hi',
      message: 'Test',
      status: 'approved',
    });
    for (let i = 0; i < 2; i++) {
      const res = await notesWorker.fetch(
        new Request('https://notes.test/notes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        }),
        env
      );
      expect(res.status).toBe(204);
    }
    expect(fake.rows).toHaveLength(1);
    const approve = await notesWorker.fetch(
      new Request('https://notes.test/admin/notes/1', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${ADMIN_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'approved' }),
      }),
      env
    );
    expect(approve.status).toBe(204);
    const pub = (await (await notesWorker.fetch(new Request('https://notes.test/notes'), env)).json()) as Array<
      Record<string, unknown>
    >;
    expect(pub).toHaveLength(1);
    expect('email' in pub[0]).toBe(false);
  });
});
