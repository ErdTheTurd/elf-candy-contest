import { channelName, isGameChannel } from './rooms.js';

/**
 * Supabase Realtime for one Elf Candy Contest room.
 * The key below is the publishable key only. Never put a secret or
 * service_role key in this file.
 */
export const SUPABASE_URL = 'https://vlubgmlvelzqghlotiex.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_nRs2SxPif7sDkQE3kk0tcA_OW2QTHQG';
export const SUPABASE_SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';

const SEND_CAP = 8;

export async function connectRoom({
  roomCode,
  clientId,
  presence,
  onPresence,
  onEvent,
  timeoutMs = 7000,
}) {
  const name = channelName(roomCode);
  if (!isGameChannel(name)) throw new Error('Refusing a channel outside elf-candy-contest:<room>');

  const deadline = Date.now() + timeoutMs;
  let importTimer;
  const sdk = await Promise.race([
    import(SUPABASE_SDK_URL),
    new Promise((_, reject) => {
      importTimer = setTimeout(() => reject(new Error('TIMEOUT')), timeoutMs);
    }),
  ]).finally(() => clearTimeout(importTimer));
  const { createClient } = sdk;
  timeoutMs = Math.max(1, deadline - Date.now());
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    realtime: { params: { eventsPerSecond: 10 } },
  });
  const channel = supabase.channel(name, {
    config: {
      private: false,
      broadcast: { self: false, ack: false },
      presence: { key: clientId },
    },
  });

  channel.on('presence', { event: 'sync' }, () => {
    onPresence(presenceList(channel.presenceState()));
  });
  channel.on('broadcast', { event: '*' }, (message) => {
    const payload = message?.payload;
    if (payload && typeof payload === 'object') onEvent(payload);
  });

  const status = await new Promise((resolve) => {
    const timer = setTimeout(() => resolve('TIMEOUT'), timeoutMs);
    channel.subscribe((next) => {
      if (next === 'SUBSCRIBED' || next === 'CHANNEL_ERROR' || next === 'TIMED_OUT' || next === 'CLOSED') {
        clearTimeout(timer);
        resolve(next);
      }
    });
  });

  if (status !== 'SUBSCRIBED') {
    await supabase.removeChannel(channel);
    throw new Error(status || 'offline');
  }

  const tracked = await channel.track(presence);
  if (tracked !== 'ok') {
    await supabase.removeChannel(channel);
    throw new Error('presence');
  }

  let sentAt = [];
  return {
    send(payload) {
      const now = Date.now();
      sentAt = sentAt.filter((stamp) => now - stamp < 1000);
      if (sentAt.length >= SEND_CAP) return false;
      sentAt.push(now);
      const event = typeof payload?.type === 'string' ? payload.type : 'game';
      try {
        channel.send({ type: 'broadcast', event, payload });
      } catch {
        return false;
      }
    },
    track(next) {
      return channel.track(next);
    },
    async leave() {
      try {
        await channel.untrack();
      } catch {
        /* already gone */
      }
      await supabase.removeChannel(channel);
    },
  };
}

function presenceList(state) {
  if (!state || typeof state !== 'object') return [];
  const members = [];
  for (const [key, metas] of Object.entries(state)) {
    const list = Array.isArray(metas) ? metas : [metas];
    for (const meta of list) {
      if (!meta || typeof meta !== 'object') continue;
      members.push({
        clientId: String(meta.clientId || key),
        name: meta.name,
        look: meta.look,
        joinedAt: Number(meta.joinedAt) || 0,
        ready: Boolean(meta.ready),
      });
    }
  }
  return members;
}
