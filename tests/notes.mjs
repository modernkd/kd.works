import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const host = 'http://127.0.0.1:54301';
const admin = {
  Authorization: 'Bearer local-test-only-not-a-real-credential-1234',
  'Content-Type': 'application/json',
};
const headers = { 'Content-Type': 'application/json' };

test('submissions are idempotent and only approved notes are public', async (t) => {
  const id = randomUUID();
  const body = JSON.stringify({
    name: 'Tester',
    email: 'qa@example.com',
    title: id,
    message: 'Local test',
    status: 'approved',
    id,
  });
  const getPublic = async () => (await (await fetch(host + '/notes')).json()).find((x) => x.title === id);
  for (let i = 0; i < 2; i++)
    assert.equal((await fetch(host + '/notes', { method: 'POST', headers, body })).status, 204);
  assert.equal(await getPublic(), undefined);
  assert.equal((await fetch(host + '/admin/notes')).status, 401);
  const items = await (await fetch(host + '/admin/notes', { headers: admin })).json();
  const matches = items.filter((x) => x.title === id);
  assert.equal(matches.length, 1);
  const url = host + '/admin/notes/' + matches[0].id;
  t.after(() => fetch(url, { method: 'DELETE', headers: admin }));
  assert.equal((await fetch(url, { method: 'DELETE' })).status, 401);
  for (const status of ['approved', 'rejected', 'approved']) {
    assert.equal((await fetch(url, { method: 'PATCH', headers: admin, body: JSON.stringify({ status }) })).status, 204);
    const note = await getPublic();
    if (status === 'approved') {
      assert.equal(note.message, 'Local test');
      assert.equal('email' in note, false);
    } else assert.equal(note, undefined);
  }
  assert.equal((await fetch(url, { method: 'DELETE', headers: admin })).status, 204);
  assert.equal(await getPublic(), undefined);
});
