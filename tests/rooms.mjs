import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

test('room members can share, replay, reload and remove a clip', { timeout: 15000 }, async (t) => {
  const room = randomUUID();
  const host = process.env.ROOM_TEST_HOST || 'ws://127.0.0.1:54300';
  const emoji = '🎙️';
  const sound = 'data:audio/webm;base64,AA==';
  async function connect(name) {
    const socket = new WebSocket(host + '/parties/room/' + room);
    t.after(() => socket.close());
    const send = (type) => socket.send(JSON.stringify({ type, name, emoji, sound }));
    const receive = (type) =>
      new Promise((resolve) => {
        function read(event) {
          const data = JSON.parse(event.data);
          if (data.type !== type) return;
          socket.removeEventListener('message', read);
          resolve(data);
        }
        socket.addEventListener('message', read);
      });
    const initial = receive('roomSounds');
    socket.addEventListener('open', () => send('join'));
    return { send, receive, clips: (await initial).clips };
  }

  const alice = await connect('Alice');
  const bob = await connect('Bob');
  const added = bob.receive('customSoundAdded');
  alice.send('addCustomSound');
  assert.equal((await added).sound, sound);
  const played = alice.receive('soundPlayed');
  bob.send('sound');
  assert.equal((await played).user.name, 'Bob');
  assert.equal((await connect('Carol')).clips[emoji], sound);
  const removed = bob.receive('customSoundDeleted');
  alice.send('deleteCustomSound');
  assert.equal((await removed).emoji, emoji);
  assert.deepEqual((await connect('Dave')).clips, {});
});
