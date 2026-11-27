export type WallEventType =
  | "data_updated"
  | "voice_toast"
  | "timer_start"
  | "timer_clear"
  | "youtube_play"
  | "navigate"
  | "ambient_mode";

export interface WallEvent {
  id: string;
  type: WallEventType;
  title: string;
  subtitle?: string;
  imageUrl?: string | null;
  scope?: "shopping" | "pantry" | "meals" | "chores" | "all";
  payload?: Record<string, unknown>;
  createdAt: string;
}

type Subscriber = (event: WallEvent) => void;

interface WallEventBusState {
  subscribers: Set<Subscriber>;
  recent: WallEvent[];
}

const globalForBus = globalThis as unknown as {
  __casahubWallBus?: WallEventBusState;
};

function getBus(): WallEventBusState {
  if (!globalForBus.__casahubWallBus) {
    globalForBus.__casahubWallBus = {
      subscribers: new Set<Subscriber>(),
      recent: [],
    };
  }
  return globalForBus.__casahubWallBus;
}

export function emitWallEvent(
  input: Omit<WallEvent, "id" | "createdAt">
): WallEvent {
  const bus = getBus();
  const event: WallEvent = {
    ...input,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };

  bus.recent = [event, ...bus.recent].slice(0, 20);
  for (const sub of bus.subscribers) {
    try {
      sub(event);
    } catch {
      // Ignore broken subscriber stream
    }
  }
  return event;
}

export function subscribeWallEvents(listener: Subscriber): () => void {
  const bus = getBus();
  bus.subscribers.add(listener);
  return () => {
    bus.subscribers.delete(listener);
  };
}

export function getRecentWallEvents(): WallEvent[] {
  return getBus().recent;
}
