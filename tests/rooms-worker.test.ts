import { describe, expect, it } from 'vite-plus/test';
import { Room } from '../worker/index';

type User = { id: string; name: string };

function createFakeEnv() {
  const store = new Map<string, string>();
  let failWrites = false;
  const r2 = {
    async get(key: string) {
      const value = store.get(key);
      if (value === undefined) return null;
      return { json: async () => JSON.parse(value) };
    },
    async put(key: string, body: string) {
      if (failWrites) throw new Error('R2 write failed');
      store.set(key, body);
    },
    async delete(key: string) {
      if (failWrites) throw new Error('R2 delete failed');
      store.delete(key);
    },
  };
  return {
    env: { CLIPS: r2 } as unknown as Cloudflare.Env & { CLIPS: R2Bucket },
    store,
    setFailWrites(v: boolean) {
      failWrites = v;
    },
  };
}

function createFakeConnection(id: string) {
  let state: User | undefined;
  const sent: string[] = [];
  const conn = {
    id,
    readyState: 1,
    get state() {
      return state;
    },
    setState(next: User) {
      state = next;
    },
    send(msg: string) {
      sent.push(msg);
    },
    sent,
  };
  return conn;
}

function createRoom(fakeEnv: ReturnType<typeof createFakeEnv>, roomId = 'room-1') {
  const room = Object.create(Room.prototype) as {
    env: Cloudflare.Env & { CLIPS: R2Bucket };
    ctx: { id: { toString(): string } };
    clips: Map<string, string>;
    writes: Promise<void>;
    getConnections: () => ReturnType<typeof createFakeConnection>[];
    broadcast: (msg: string, without?: string[]) => void;
    onStart: () => Promise<void>;
    onMessage: (sender: never, message: string) => Promise<void> | void;
  };
  const connections: ReturnType<typeof createFakeConnection>[] = [];
  room.env = fakeEnv.env;
  room.ctx = { id: { toString: () => roomId } };
  room.clips = new Map();
  room.writes = Promise.resolve();
  room.getConnections = () => connections;
  room.broadcast = (msg: string, without?: string[]) => {
    for (const c of connections) {
      if (without?.includes(c.id)) continue;
      if (c.readyState === 1) c.send(msg);
    }
  };
  return { room, connections };
}

describe('partyserver room regressions', () => {
  it('rejects whitespace-only and prototype emoji keys', async () => {
    const fakeEnv = createFakeEnv();
    const { room, connections } = createRoom(fakeEnv);
    const alice = createFakeConnection('alice');
    connections.push(alice);
    await room.onStart();
    await room.onMessage(alice as never, JSON.stringify({ type: 'join', name: 'Alice' }));

    const sound = 'data:audio/webm;base64,AA==';
    for (const emoji of ['   ', '', '__proto__', 'constructor', 'toString']) {
      await room.onMessage(alice as never, JSON.stringify({ type: 'addCustomSound', emoji, sound }));
    }
    expect(fakeEnv.store.size).toBe(0);
    expect((room as unknown as { clips: Map<string, string> }).clips.size).toBe(0);
  });

  it('serializes writes, rolls back on R2 failure, and deletes R2 object when empty', async () => {
    const fakeEnv = createFakeEnv();
    const { room, connections } = createRoom(fakeEnv);
    const alice = createFakeConnection('alice');
    connections.push(alice);
    await room.onStart();
    await room.onMessage(alice as never, JSON.stringify({ type: 'join', name: 'Alice' }));

    const sound = 'data:audio/webm;base64,AA==';
    fakeEnv.setFailWrites(true);
    await room.onMessage(alice as never, JSON.stringify({ type: 'addCustomSound', emoji: '🎉', sound }));
    expect(fakeEnv.store.size).toBe(0);
    expect(alice.sent.some((m) => JSON.parse(m).type === 'saveFailed')).toBe(true);

    fakeEnv.setFailWrites(false);
    await Promise.all([
      room.onMessage(alice as never, JSON.stringify({ type: 'addCustomSound', emoji: '🎉', sound })),
      room.onMessage(alice as never, JSON.stringify({ type: 'addCustomSound', emoji: '🔔', sound })),
    ]);
    expect(JSON.parse(fakeEnv.store.get('room-1.json') ?? '[]')).toHaveLength(2);

    await room.onMessage(alice as never, JSON.stringify({ type: 'deleteCustomSound', emoji: '🎉' }));
    await room.onMessage(alice as never, JSON.stringify({ type: 'deleteCustomSound', emoji: '🔔' }));
    expect(fakeEnv.store.has('room-1.json')).toBe(false);
  });

  it('does not send roomFull frames to a closed socket', async () => {
    const fakeEnv = createFakeEnv();
    const { room, connections } = createRoom(fakeEnv);
    const alice = createFakeConnection('alice');
    connections.push(alice);
    await room.onStart();
    await room.onMessage(alice as never, JSON.stringify({ type: 'join', name: 'Alice' }));

    const sound = 'data:audio/webm;base64,AA==';
    for (let i = 0; i < 64; i++) {
      await room.onMessage(alice as never, JSON.stringify({ type: 'addCustomSound', emoji: `s${i}`, sound }));
    }
    const before = alice.sent.length;
    const p = room.onMessage(alice as never, JSON.stringify({ type: 'addCustomSound', emoji: 's64', sound }));
    alice.readyState = 3;
    await p;
    expect(alice.sent.length).toBe(before);
  });
});
