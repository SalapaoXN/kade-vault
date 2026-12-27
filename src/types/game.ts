export type ControlType = 'touch' | 'keyboard' | 'mouse' | 'gamepad';

export type RenderEngine =
  | 'canvas-2d'
  | 'webgl-3d'
  | 'threejs'
  | 'phaser'
  | 'godot-web'
  | 'unity-webgl'
  | 'wasm';

export type PlayerMode = 'single' | 'local-coop' | 'online-multiplayer';

export type NetworkCapability =
  | 'offline'
  | 'seed-challenge'
  | 'realtime-ws'
  | 'p2p-webrtc';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
}

export interface GameCatalogEntry {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  genres: string[];
  controls: ControlType[];
  controlGuide: {
    touch: string[];
    desktop: string[];
  };
  renderEngine: RenderEngine;
  playerModes: PlayerMode[];
  networkCapability: NetworkCapability;
  aspectRatio: '16:9' | '4:3' | '3:4' | 'responsive';
  touchOptimized: boolean;
  entryUrl: string;
  coverImage: string;
  accentColor: string;
  version: string;
  sdkVersion: '1.0';
  featured?: boolean;
  achievements: AchievementDef[];
}

export interface GameCatalogDocument {
  schemaVersion: 1;
  updatedAt: string;
  games: GameCatalogEntry[];
}

export interface GameProgressRecord {
  highScore: number;
  bestStage: number;
  playCount: number;
  lastPlayedAt: string | null;
  unlockedAchievements: string[];
  savedState: Record<string, unknown> | null;
  savedAt: string | null;
}

export interface PortalProfile {
  schemaVersion: 1;
  muted: boolean;
  favorites: string[];
  recentSlugs: string[];
  games: Record<string, GameProgressRecord>;
}

/* ==========================================================================
   KadeSDK v1 Protocol Messages (postMessage)
   ========================================================================== */

export const KADE_SDK_CHANNEL = 'kade-sdk/v1';

export type GameToPortalMessage =
  | {
      channel: typeof KADE_SDK_CHANNEL;
      type: 'KADE:READY';
      payload: {
        sdkVersion: string;
        capabilities?: string[];
      };
    }
  | {
      channel: typeof KADE_SDK_CHANNEL;
      type: 'KADE:SCORE_SUBMIT';
      payload: {
        score: number;
        stage?: number;
        isFinal?: boolean;
      };
    }
  | {
      channel: typeof KADE_SDK_CHANNEL;
      type: 'KADE:SAVE_STATE';
      payload: {
        data: Record<string, unknown> | null;
      };
    }
  | {
      channel: typeof KADE_SDK_CHANNEL;
      type: 'KADE:ACHIEVEMENT';
      payload: {
        id: string;
      };
    }
  | {
      channel: typeof KADE_SDK_CHANNEL;
      type: 'KADE:ROOM_CREATED';
      payload: {
        roomCode: string;
      };
    };

export type PortalToGameMessage =
  | {
      channel: typeof KADE_SDK_CHANNEL;
      type: 'KADE:INIT';
      payload: {
        slug: string;
        muted: boolean;
        inputMode: 'touch' | 'desktop';
        highScore: number;
        bestStage: number;
        savedState: Record<string, unknown> | null;
        unlockedAchievements: string[];
        roomCode: string | null;
      };
    }
  | {
      channel: typeof KADE_SDK_CHANNEL;
      type: 'KADE:PAUSE';
    }
  | {
      channel: typeof KADE_SDK_CHANNEL;
      type: 'KADE:RESUME';
    }
  | {
      channel: typeof KADE_SDK_CHANNEL;
      type: 'KADE:SET_MUTE';
      payload: { muted: boolean };
    }
  | {
      channel: typeof KADE_SDK_CHANNEL;
      type: 'KADE:RESTART';
    };
