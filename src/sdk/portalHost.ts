import {
  KADE_SDK_CHANNEL,
  type GameToPortalMessage,
  type PortalToGameMessage,
} from '../types/game';

export interface PortalHostCallbacks {
  onReady: (capabilities: string[]) => void;
  onScoreSubmit: (payload: { score: number; stage?: number; isFinal?: boolean }) => void;
  onSaveState: (data: Record<string, unknown> | null) => void;
  onAchievement: (id: string) => void;
  onRoomCreated: (roomCode: string) => void;
}

export function isValidGameMessage(data: unknown): data is GameToPortalMessage {
  if (!data || typeof data !== 'object') return false;
  const msg = data as Record<string, unknown>;
  if (msg.channel !== KADE_SDK_CHANNEL) return false;
  if (typeof msg.type !== 'string') return false;

  switch (msg.type) {
    case 'KADE:READY':
      return Boolean(msg.payload && typeof (msg.payload as Record<string, unknown>).sdkVersion === 'string');
    case 'KADE:SCORE_SUBMIT': {
      const p = msg.payload as Record<string, unknown> | undefined;
      return Boolean(p && typeof p.score === 'number' && Number.isFinite(p.score));
    }
    case 'KADE:SAVE_STATE': {
      const p = msg.payload as Record<string, unknown> | undefined;
      return Boolean(p && (p.data === null || (typeof p.data === 'object' && !Array.isArray(p.data))));
    }
    case 'KADE:ACHIEVEMENT': {
      const p = msg.payload as Record<string, unknown> | undefined;
      return Boolean(p && typeof p.id === 'string' && p.id.length > 0);
    }
    case 'KADE:ROOM_CREATED': {
      const p = msg.payload as Record<string, unknown> | undefined;
      return Boolean(p && typeof p.roomCode === 'string' && p.roomCode.length > 0);
    }
    default:
      return false;
  }
}

export function sendToGameFrame(
  iframe: HTMLIFrameElement | null,
  message: PortalToGameMessage
): void {
  if (!iframe?.contentWindow) return;
  // Target own origin for same-origin hosted cartridges
  const targetOrigin = window.location.origin === 'null' ? '*' : window.location.origin;
  iframe.contentWindow.postMessage(message, targetOrigin);
}

export function attachPortalHostBridge(
  getIframe: () => HTMLIFrameElement | null,
  callbacks: PortalHostCallbacks
): () => void {
  const handleMessage = (event: MessageEvent) => {
    const iframe = getIframe();
    if (!iframe || !iframe.contentWindow) return;
    // Ensure the message genuinely comes from our active game iframe
    if (event.source !== iframe.contentWindow) return;
    if (!isValidGameMessage(event.data)) return;

    const msg = event.data;
    switch (msg.type) {
      case 'KADE:READY':
        callbacks.onReady(Array.isArray(msg.payload.capabilities) ? msg.payload.capabilities : []);
        break;
      case 'KADE:SCORE_SUBMIT':
        callbacks.onScoreSubmit(msg.payload);
        break;
      case 'KADE:SAVE_STATE':
        callbacks.onSaveState(msg.payload.data);
        break;
      case 'KADE:ACHIEVEMENT':
        callbacks.onAchievement(msg.payload.id);
        break;
      case 'KADE:ROOM_CREATED':
        callbacks.onRoomCreated(msg.payload.roomCode);
        break;
    }
  };

  window.addEventListener('message', handleMessage);
  return () => window.removeEventListener('message', handleMessage);
}

export function detectPrimaryInputMode(): 'touch' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const noHover = window.matchMedia?.('(hover: none)').matches;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const isIPadOS =
    typeof navigator !== 'undefined' &&
    navigator.platform === 'MacIntel' &&
    navigator.maxTouchPoints > 1;
  return coarse || noHover || hasTouch || isIPadOS ? 'touch' : 'desktop';
}
