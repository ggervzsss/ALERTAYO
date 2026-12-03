/**
 * Tiny change-notification bus so every screen re-reads data after a change.
 * Uses BroadcastChannel to keep other tabs of the same browser in sync.
 * A production build would replace this with Supabase Realtime subscriptions.
 */
export type ChangeTopic = "incidents" | "advisories" | "centers" | "outbox" | "drafts" | "reset";

type Listener = (topic: ChangeTopic) => void;

const listeners = new Set<Listener>();
let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (channel || typeof BroadcastChannel === "undefined") return channel;
  channel = new BroadcastChannel("alertayo-changes");
  channel.onmessage = (e: MessageEvent<ChangeTopic>) => {
    for (const l of listeners) l(e.data);
  };
  return channel;
}

export function emitChange(topic: ChangeTopic): void {
  for (const l of listeners) l(topic);
  try {
    getChannel()?.postMessage(topic);
  } catch {
    // Ignore: cross-tab sync is best-effort.
  }
}

export function subscribeToChanges(listener: Listener): () => void {
  getChannel();
  listeners.add(listener);
  return () => listeners.delete(listener);
}
