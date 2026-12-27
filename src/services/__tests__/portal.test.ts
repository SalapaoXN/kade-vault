import { describe, expect, it, beforeEach } from 'vitest';
import { LocalStorageAdapter } from '../storage';
import { filterGames } from '../catalog';
import { isValidGameMessage } from '../../sdk/portalHost';
import { KADE_SDK_CHANNEL, type GameCatalogEntry } from '../../types/game';

const sampleGames: GameCatalogEntry[] = [
  {
    id: 'volt-breaker-dx',
    slug: 'volt-breaker',
    title: 'VOLT BREAKER DX',
    tagline: 'Action brick breaker',
    description: 'Retro arcade action game',
    genres: ['Arcade', 'Action'],
    controls: ['touch', 'keyboard'],
    controlGuide: { touch: ['Slide'], desktop: ['Keys'] },
    renderEngine: 'canvas-2d',
    playerModes: ['single'],
    networkCapability: 'seed-challenge',
    aspectRatio: 'responsive',
    touchOptimized: true,
    entryUrl: '/games/volt-breaker/index.html',
    coverImage: '/games/volt-breaker/cover.jpg',
    accentColor: '#E6482E',
    version: '1.0.0',
    sdkVersion: '1.0',
    featured: true,
    achievements: [{ id: 'first_clear', title: 'First', description: 'Clear 1' }],
  },
  {
    id: 'arena-3d',
    slug: 'arena-3d',
    title: 'HYPER ARENA 3D',
    tagline: 'Online WebGL brawler',
    description: '3D multiplayer battle',
    genres: ['Action', '3D'],
    controls: ['keyboard', 'mouse', 'gamepad'],
    controlGuide: { touch: ['Virtual'], desktop: ['WASD'] },
    renderEngine: 'threejs',
    playerModes: ['single', 'online-multiplayer'],
    networkCapability: 'realtime-ws',
    aspectRatio: '16:9',
    touchOptimized: false,
    entryUrl: '/games/arena-3d/index.html',
    coverImage: '/games/arena-3d/cover.jpg',
    accentColor: '#2255D4',
    version: '1.0.0',
    sdkVersion: '1.0',
    achievements: [],
  },
];

describe('LocalStorageAdapter', () => {
  let adapter: LocalStorageAdapter;

  beforeEach(() => {
    window.localStorage.clear();
    adapter = new LocalStorageAdapter(window.localStorage);
  });

  it('tracks high scores, best stage, favorites, and recent plays', () => {
    adapter.recordPlayStart('volt-breaker');
    const first = adapter.submitScore('volt-breaker', 2400, 2);
    expect(first.isNewHighScore).toBe(true);
    expect(first.profile.games['volt-breaker'].highScore).toBe(2400);
    expect(first.profile.games['volt-breaker'].bestStage).toBe(2);

    const lower = adapter.submitScore('volt-breaker', 1200, 1);
    expect(lower.isNewHighScore).toBe(false);
    expect(lower.profile.games['volt-breaker'].highScore).toBe(2400);

    const fav = adapter.toggleFavorite('volt-breaker');
    expect(fav.favorites).toContain('volt-breaker');
    expect(fav.recentSlugs[0]).toBe('volt-breaker');
  });

  it('unlocks achievements idempotently and supports saveState + backup export/import', () => {
    const a1 = adapter.unlockAchievement('volt-breaker', 'first_clear');
    expect(a1.newlyUnlocked).toBe(true);
    const a2 = adapter.unlockAchievement('volt-breaker', 'first_clear');
    expect(a2.newlyUnlocked).toBe(false);

    adapter.saveGameState('volt-breaker', { stageNum: 3, score: 4200 });
    const backup = adapter.exportBackup();

    window.localStorage.clear();
    expect(adapter.getProfile().games['volt-breaker']).toBeUndefined();

    const restored = adapter.importBackup(backup);
    expect(restored.games['volt-breaker'].unlockedAchievements).toEqual(['first_clear']);
    expect(restored.games['volt-breaker'].savedState).toEqual({ stageNum: 3, score: 4200 });
  });

  it('recovers cleanly from corrupted localStorage JSON', () => {
    window.localStorage.setItem('kade:v1:profile', '{bad-json');
    const profile = adapter.getProfile();
    expect(profile.schemaVersion).toBe(1);
    expect(profile.favorites).toEqual([]);
  });

  it('rejects oversized save payloads', () => {
    const huge = { blob: 'x'.repeat(200 * 1024) };
    expect(() => adapter.saveGameState('volt-breaker', huge)).toThrow();
  });
});

describe('Catalog filtering', () => {
  it('filters by query, genre, favorites, and multiplayer capability', () => {
    const adapter = new LocalStorageAdapter(window.localStorage);
    window.localStorage.clear();
    adapter.toggleFavorite('volt-breaker');
    const profile = adapter.getProfile();

    expect(filterGames(sampleGames, { query: 'threejs', tab: 'all', profile })).toHaveLength(1);
    expect(filterGames(sampleGames, { query: '', tab: 'favorites', profile })).toHaveLength(1);
    expect(filterGames(sampleGames, { query: '', tab: 'Arcade', profile })).toHaveLength(1);
    expect(filterGames(sampleGames, { query: '', tab: 'multiplayer', profile })).toHaveLength(2);
  });
});

describe('KadeSDK v1 protocol validation', () => {
  it('validates well-formed messages and rejects spoofed or invalid payloads', () => {
    expect(
      isValidGameMessage({
        channel: KADE_SDK_CHANNEL,
        type: 'KADE:READY',
        payload: { sdkVersion: '1.0' },
      })
    ).toBe(true);

    expect(
      isValidGameMessage({
        channel: KADE_SDK_CHANNEL,
        type: 'KADE:SCORE_SUBMIT',
        payload: { score: 9999, stage: 4, isFinal: true },
      })
    ).toBe(true);

    expect(
      isValidGameMessage({
        channel: 'wrong-channel',
        type: 'KADE:READY',
        payload: { sdkVersion: '1.0' },
      })
    ).toBe(false);

    expect(
      isValidGameMessage({
        channel: KADE_SDK_CHANNEL,
        type: 'KADE:SCORE_SUBMIT',
        payload: { score: 'NaN' },
      })
    ).toBe(false);
  });
});
