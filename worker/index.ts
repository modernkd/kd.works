import { Server, routePartykitRequest, type Connection, type WSMessage } from 'partyserver';
import { soundMap } from '../src/lib/soundMap';

type User = { id: string; name: string };
interface Env extends Cloudflare.Env {
  CLIPS: R2Bucket;
}

export class Room extends Server<Env> {
  static options = { hibernate: true };
  private clips = new Map<string, string>();
  private writes = Promise.resolve();

  private get key() {
    return this.ctx.id.toString() + '.json';
  }

  async onStart() {
    const saved = await this.env.CLIPS.get(this.key);
    if (saved) this.clips = new Map(await saved.json<[string, string][]>());
  }

  onMessage(sender: Connection<User>, message: WSMessage) {
    if (typeof message !== 'string' || message.length > 1400000) return;
    let data;
    try {
      data = JSON.parse(message);
    } catch {
      return;
    }
    if (!data || typeof data !== 'object') return;
    const { type, emoji, sound, name } = data;
    if (type === 'join') {
      if (sender.state || typeof name !== 'string' || !name.trim()) return;
      const user = { id: sender.id, name: name.trim().slice(0, 64) };
      sender.setState(user);
      const users = Array.from(this.getConnections<User>(), (c) => c.state).filter(Boolean);
      sender.send(JSON.stringify({ type: 'usersList', users }));
      sender.send(JSON.stringify({ type: 'roomSounds', clips: Object.fromEntries(this.clips) }));
      this.broadcast(JSON.stringify({ type: 'userJoined', user }), [sender.id]);
      return;
    }
    const user = sender.state;
    if (!user || typeof emoji !== 'string' || !emoji.trim() || emoji.length > 64 || emoji in Object.prototype) return;
    if (type === 'sound') {
      const audio = this.clips.get(emoji) ?? soundMap[emoji];
      if (audio) this.broadcast(JSON.stringify({ type: 'soundPlayed', user, emoji, sound: audio }));
      return;
    }
    if (!['deleteCustomSound', 'addCustomSound', 'editCustomSound'].includes(type)) return;
    const deleting = type === 'deleteCustomSound';
    if (!deleting && (typeof sound !== 'string' || !/^data:audio\/[\w.+-]+;base64,[A-Za-z0-9+/]+={0,2}$/.test(sound)))
      return;
    // Serialize writes so simultaneous edits cannot overwrite another user's clip.
    this.writes = this.writes
      .then(async () => {
        const next = new Map(this.clips);
        if (deleting) {
          if (!next.delete(emoji)) return;
        } else next.set(emoji, sound);
        const body = JSON.stringify([...next]);
        if (new TextEncoder().encode(body).byteLength > 4000000 || next.size > 64) {
          if (sender.readyState === WebSocket.OPEN) sender.send(JSON.stringify({ type: 'roomFull' }));
          return;
        }
        if (next.size) await this.env.CLIPS.put(this.key, body);
        else await this.env.CLIPS.delete(this.key);
        this.clips = next;
        const event = deleting
          ? { type: 'customSoundDeleted', emoji }
          : {
              type: type === 'editCustomSound' ? 'customSoundUpdated' : 'customSoundAdded',
              user,
              emoji,
              sound,
            };
        this.broadcast(JSON.stringify(event));
      })
      .catch(() => {
        if (sender.readyState === WebSocket.OPEN) sender.send(JSON.stringify({ type: 'saveFailed' }));
      });
    return this.writes;
  }

  onClose(connection: Connection<User>) {
    if (connection.state) this.broadcast(JSON.stringify({ type: 'userLeft', user: connection.state }), [connection.id]);
  }
}

export default {
  async fetch(request: Request, env: Env) {
    const origin = request.headers.get('Origin');
    if (
      origin &&
      !/^https:\/\/(www\.)?kd\.works$/.test(origin) &&
      !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
    )
      return new Response('Forbidden', { status: 403 });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return new Response('WebSocket required', { status: 426 });
    return (await routePartykitRequest(request, env)) ?? new Response('Not found', { status: 404 });
  },
};
