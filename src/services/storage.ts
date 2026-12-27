import type { GameProgressRecord, PortalProfile } from '../types/game';

const STORAGE_KEY = 'kade:v1:profile';
const MAX_SAVE_STATE_BYTES = 128 * 1024; // 128 KB per game safety limit
const MAX_RECENT = 12;

export interface ScoreUpdateResult {
  profile: PortalProfile;
  isNewHighScore: boolean;
  previousHighScore: number;
}

export interface AchievementUnlockResult {
  profile: PortalProfile;
  newlyUnlocked: boolean;
}

export interface PortalStorageAdapter {
  getProfile(): PortalProfile;
  setMuted(muted: boolean): PortalProfile;
  toggleFavorite(slug: string): PortalProfile;
  recordPlayStart(slug: string): PortalProfile;
  submitScore(slug: string, score: number, stage?: number): ScoreUpdateResult;
  unlockAchievement(slug: string, achievementId: string): AchievementUnlockResult;
  saveGameState(slug: string, data: Record<string, unknown> | null): PortalProfile;
  clearGameProgress(slug: string): PortalProfile;
  exportBackup(): string;
  importBackup(rawJson: string): PortalProfile;
}

export function createEmptyGameProgress(): GameProgressRecord {
  return {
    highScore: 0,
    bestStage: 0,
    playCount: 0,
    lastPlayedAt: null,
    unlockedAchievements: [],
    savedState: null,
    savedAt: null,
  };
}

export function createDefaultProfile(): PortalProfile {
  return {
    schemaVersion: 1,
    muted: false,
    favorites: [],
    recentSlugs: [],
    games: {},
  };
}

function sanitizeProfile(raw: unknown): PortalProfile {
  if (!raw || typeof raw !== 'object') {
    return createDefaultProfile();
  }
  const obj = raw as Partial<PortalProfile>;
  const favorites = Array.isArray(obj.favorites)
    ? obj.favorites.filter((x): x is string => typeof x === 'string')
    : [];
  const recentSlugs = Array.isArray(obj.recentSlugs)
    ? obj.recentSlugs.filter((x): x is string => typeof x === 'string').slice(0, MAX_RECENT)
    : [];

  const games: Record<string, GameProgressRecord> = {};
  if (obj.games && typeof obj.games === 'object') {
    for (const [slug, val] of Object.entries(obj.games)) {
      if (!val || typeof val !== 'object') continue;
      const g = val as Partial<GameProgressRecord>;
      games[slug] = {
        highScore: typeof g.highScore === 'number' && Number.isFinite(g.highScore) ? Math.max(0, Math.floor(g.highScore)) : 0,
        bestStage: typeof g.bestStage === 'number' && Number.isFinite(g.bestStage) ? Math.max(0, Math.floor(g.bestStage)) : 0,
        playCount: typeof g.playCount === 'number' && Number.isFinite(g.playCount) ? Math.max(0, Math.floor(g.playCount)) : 0,
        lastPlayedAt: typeof g.lastPlayedAt === 'string' ? g.lastPlayedAt : null,
        unlockedAchievements: Array.isArray(g.unlockedAchievements)
          ? Array.from(new Set(g.unlockedAchievements.filter((a): a is string => typeof a === 'string')))
          : [],
        savedState: g.savedState && typeof g.savedState === 'object' && !Array.isArray(g.savedState)
          ? (g.savedState as Record<string, unknown>)
          : null,
        savedAt: typeof g.savedAt === 'string' ? g.savedAt : null,
      };
    }
  }

  return {
    schemaVersion: 1,
    muted: Boolean(obj.muted),
    favorites: Array.from(new Set(favorites)),
    recentSlugs,
    games,
  };
}

export class LocalStorageAdapter implements PortalStorageAdapter {
  private readonly storage: Storage | null;

  constructor(storage?: Storage | null) {
    if (storage !== undefined) {
      this.storage = storage;
    } else if (typeof window !== 'undefined' && window.localStorage) {
      this.storage = window.localStorage;
    } else {
      this.storage = null;
    }
  }

  getProfile(): PortalProfile {
    if (!this.storage) return createDefaultProfile();
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultProfile();
      return sanitizeProfile(JSON.parse(raw));
    } catch {
      return createDefaultProfile();
    }
  }

  private persist(profile: PortalProfile): PortalProfile {
    if (this.storage) {
      try {
        this.storage.setItem(STORAGE_KEY, JSON.stringify(profile));
      } catch {
        // Ignore quota errors gracefully rather than crashing gameplay
      }
    }
    return profile;
  }

  private ensureGame(profile: PortalProfile, slug: string): GameProgressRecord {
    const existing = profile.games[slug];
    return existing ? { ...existing, unlockedAchievements: [...existing.unlockedAchievements] } : createEmptyGameProgress();
  }

  setMuted(muted: boolean): PortalProfile {
    const profile = this.getProfile();
    return this.persist({ ...profile, muted });
  }

  toggleFavorite(slug: string): PortalProfile {
    const profile = this.getProfile();
    const exists = profile.favorites.includes(slug);
    const favorites = exists
      ? profile.favorites.filter((s) => s !== slug)
      : [...profile.favorites, slug];
    return this.persist({ ...profile, favorites });
  }

  recordPlayStart(slug: string): PortalProfile {
    const profile = this.getProfile();
    const game = this.ensureGame(profile, slug);
    game.playCount += 1;
    game.lastPlayedAt = new Date().toISOString();

    const recentSlugs = [slug, ...profile.recentSlugs.filter((s) => s !== slug)].slice(0, MAX_RECENT);

    return this.persist({
      ...profile,
      recentSlugs,
      games: {
        ...profile.games,
        [slug]: game,
      },
    });
  }

  submitScore(slug: string, rawScore: number, rawStage?: number): ScoreUpdateResult {
    const score = Number.isFinite(rawScore) ? Math.max(0, Math.floor(rawScore)) : 0;
    const stage = typeof rawStage === 'number' && Number.isFinite(rawStage) ? Math.max(0, Math.floor(rawStage)) : 0;

    const profile = this.getProfile();
    const game = this.ensureGame(profile, slug);
    const previousHighScore = game.highScore;
    const isNewHighScore = score > previousHighScore;

    if (isNewHighScore) {
      game.highScore = score;
    }
    if (stage > game.bestStage) {
      game.bestStage = stage;
    }
    game.lastPlayedAt = new Date().toISOString();

    const next = this.persist({
      ...profile,
      games: {
        ...profile.games,
        [slug]: game,
      },
    });

    return {
      profile: next,
      isNewHighScore,
      previousHighScore,
    };
  }

  unlockAchievement(slug: string, achievementId: string): AchievementUnlockResult {
    const profile = this.getProfile();
    const game = this.ensureGame(profile, slug);
    if (game.unlockedAchievements.includes(achievementId)) {
      return { profile, newlyUnlocked: false };
    }
    game.unlockedAchievements.push(achievementId);
    const next = this.persist({
      ...profile,
      games: {
        ...profile.games,
        [slug]: game,
      },
    });
    return { profile: next, newlyUnlocked: true };
  }

  saveGameState(slug: string, data: Record<string, unknown> | null): PortalProfile {
    if (data !== null) {
      const encoded = JSON.stringify(data);
      if (encoded.length > MAX_SAVE_STATE_BYTES) {
        throw new Error(`Save state for "${slug}" exceeds ${MAX_SAVE_STATE_BYTES} bytes limit.`);
      }
    }
    const profile = this.getProfile();
    const game = this.ensureGame(profile, slug);
    game.savedState = data;
    game.savedAt = data ? new Date().toISOString() : null;

    return this.persist({
      ...profile,
      games: {
        ...profile.games,
        [slug]: game,
      },
    });
  }

  clearGameProgress(slug: string): PortalProfile {
    const profile = this.getProfile();
    const nextGames = { ...profile.games };
    delete nextGames[slug];
    return this.persist({
      ...profile,
      games: nextGames,
    });
  }

  exportBackup(): string {
    return JSON.stringify(this.getProfile(), null, 2);
  }

  importBackup(rawJson: string): PortalProfile {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || (parsed as { schemaVersion?: number }).schemaVersion !== 1) {
      throw new Error('ไฟล์สำรองข้อมูลไม่ถูกต้อง (ต้องเป็น KADE Backup v1)');
    }
    const clean = sanitizeProfile(parsed);
    return this.persist(clean);
  }
}

export const portalStorage: PortalStorageAdapter = new LocalStorageAdapter();
