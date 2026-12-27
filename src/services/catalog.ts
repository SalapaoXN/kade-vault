import type { GameCatalogDocument, GameCatalogEntry, PortalProfile } from '../types/game';

let cachedCatalog: GameCatalogEntry[] | null = null;

export async function fetchGameCatalog(forceRefresh = false): Promise<GameCatalogEntry[]> {
  if (cachedCatalog && !forceRefresh) {
    return cachedCatalog;
  }

  const res = await fetch('./games/catalog.json', {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`ไม่สามารถโหลดรายการเกมได้ (HTTP ${res.status})`);
  }

  const doc = (await res.json()) as GameCatalogDocument;
  if (!doc || doc.schemaVersion !== 1 || !Array.isArray(doc.games)) {
    throw new Error('รูปแบบไฟล์ catalog.json ไม่ถูกต้อง');
  }

  cachedCatalog = doc.games;
  return cachedCatalog;
}

export type FilterTab = 'all' | 'favorites' | 'recent' | 'multiplayer' | string;

export function filterGames(
  games: GameCatalogEntry[],
  opts: {
    query: string;
    tab: FilterTab;
    profile: PortalProfile;
  }
): GameCatalogEntry[] {
  const q = opts.query.trim().toLowerCase();

  let list = games.filter((game) => {
    if (opts.tab === 'favorites') {
      if (!opts.profile.favorites.includes(game.slug)) return false;
    } else if (opts.tab === 'recent') {
      if (!opts.profile.recentSlugs.includes(game.slug)) return false;
    } else if (opts.tab === 'multiplayer') {
      const hasMulti =
        game.playerModes.includes('online-multiplayer') ||
        game.playerModes.includes('local-coop') ||
        game.networkCapability !== 'offline';
      if (!hasMulti) return false;
    } else if (opts.tab !== 'all') {
      const lowerTab = opts.tab.toLowerCase();
      if (!game.genres.some((g) => g.toLowerCase() === lowerTab)) return false;
    }

    if (!q) return true;
    const haystack = [
      game.title,
      game.tagline,
      game.description,
      game.renderEngine,
      ...game.genres,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });

  if (opts.tab === 'recent') {
    const order = new Map(opts.profile.recentSlugs.map((slug, idx) => [slug, idx]));
    list = [...list].sort((a, b) => (order.get(a.slug) ?? 999) - (order.get(b.slug) ?? 999));
  }

  return list;
}

export function extractUniqueGenres(games: GameCatalogEntry[]): string[] {
  const set = new Set<string>();
  for (const g of games) {
    for (const genre of g.genres) {
      set.add(genre);
    }
  }
  return Array.from(set);
}
