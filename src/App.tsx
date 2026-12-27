import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers, Globe, Cpu, Sparkles, Clock, Heart, LayoutGrid, User } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { FeaturedHero } from './components/FeaturedHero';
import { CartridgeCard } from './components/CartridgeCard';
import { GameTheater } from './components/GameTheater';
import { ProfileModal } from './components/ProfileModal';
import {
  extractUniqueGenres,
  fetchGameCatalog,
  filterGames,
  type FilterTab,
} from './services/catalog';
import { createEmptyGameProgress, portalStorage } from './services/storage';
import type { GameCatalogEntry, PortalProfile } from './types/game';
import './App.css';

interface RouteState {
  view: 'home' | 'play';
  slug: string | null;
  roomCode: string | null;
}

interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'gold' | 'emerald';
}

function parseHashRoute(): RouteState {
  const raw = window.location.hash.replace(/^#/, '');
  if (raw.startsWith('/play/')) {
    const [pathPart, queryPart] = raw.slice('/play/'.length).split('?');
    const slug = decodeURIComponent(pathPart || '').trim();
    const params = new URLSearchParams(queryPart || '');
    const roomCode = params.get('room');
    if (slug) {
      return { view: 'play', slug, roomCode };
    }
  }
  return { view: 'home', slug: null, roomCode: null };
}

export function App() {
  const [route, setRoute] = useState<RouteState>(() => parseHashRoute());
  const [games, setGames] = useState<GameCatalogEntry[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [profile, setProfile] = useState<PortalProfile>(() => portalStorage.getProfile());
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [showProfile, setShowProfile] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, tone: 'info' | 'gold' | 'emerald' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Load game catalog lazily on mount
  useEffect(() => {
    let active = true;
    fetchGameCatalog()
      .then((list) => {
        if (!active) return;
        setGames(list);
        setLoadingCatalog(false);
      })
      .catch((err) => {
        if (!active) return;
        setCatalogError(err instanceof Error ? err.message : 'ไม่สามารถโหลดคลังเกมได้');
        setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Sync browser hash navigation
  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openGame = useCallback((slug: string, roomCode?: string) => {
    const nextHash = roomCode
      ? `#/play/${encodeURIComponent(slug)}?room=${encodeURIComponent(roomCode)}`
      : `#/play/${encodeURIComponent(slug)}`;
    window.location.hash = nextHash;
  }, []);

  const goHome = useCallback(() => {
    window.location.hash = '#/';
  }, []);

  const handleToggleMute = useCallback(() => {
    setProfile((prev) => portalStorage.setMuted(!prev.muted));
  }, []);

  const handleToggleFavorite = useCallback((slug: string) => {
    setProfile(portalStorage.toggleFavorite(slug));
  }, []);

  const handleScoreSubmit = useCallback(
    (slug: string, score: number, stage?: number, isFinal?: boolean) => {
      const result = portalStorage.submitScore(slug, score, stage);
      setProfile(result.profile);
      if (result.isNewHighScore && isFinal && score > 0) {
        notify(`ทำลายสถิติใหม่! ${score.toLocaleString()} คะแนน`, 'gold');
      }
    },
    [notify]
  );

  const handleSaveState = useCallback((slug: string, data: Record<string, unknown> | null) => {
    try {
      setProfile(portalStorage.saveGameState(slug, data));
    } catch {
      notify('บันทึกเซฟเกมไม่สำเร็จ (ข้อมูลมีขนาดใหญ่เกินกำหนด)', 'info');
    }
  }, [notify]);

  const handleAchievementUnlock = useCallback(
    (slug: string, achievementId: string) => {
      const result = portalStorage.unlockAchievement(slug, achievementId);
      setProfile(result.profile);
      if (result.newlyUnlocked) {
        const game = games.find((g) => g.slug === slug);
        const def = game?.achievements.find((a) => a.id === achievementId);
        notify(`ปลดล็อกเหรียญ: ${def?.title ?? achievementId}`, 'gold');
      }
    },
    [games, notify]
  );

  const handleClearGameProgress = useCallback(
    (slug: string) => {
      setProfile(portalStorage.clearGameProgress(slug));
      notify('ล้างข้อมูลเซฟของเกมนี้แล้ว', 'info');
    },
    [notify]
  );

  const totalBadges = useMemo(
    () =>
      Object.values(profile.games).reduce(
        (sum, record) => sum + record.unlockedAchievements.length,
        0
      ),
    [profile]
  );

  const genres = useMemo(() => extractUniqueGenres(games), [games]);
  const featuredGame = useMemo(() => games.find((g) => g.featured) ?? games[0] ?? null, [games]);
  const filteredGames = useMemo(
    () => filterGames(games, { query, tab: activeTab, profile }),
    [games, query, activeTab, profile]
  );

  const activeGame = useMemo(
    () => (route.view === 'play' && route.slug ? games.find((g) => g.slug === route.slug) ?? null : null),
    [route, games]
  );

  useEffect(() => {
    if (activeGame) {
      setProfile(portalStorage.recordPlayStart(activeGame.slug));
    }
  }, [activeGame]);

  // Theater View
  if (route.view === 'play' && activeGame) {
    const progress = profile.games[activeGame.slug] ?? createEmptyGameProgress();
    return (
      <>
        <GameTheater
          game={activeGame}
          progress={progress}
          muted={profile.muted}
          roomCode={route.roomCode}
          onExit={goHome}
          onToggleMute={handleToggleMute}
          onScoreSubmit={handleScoreSubmit}
          onSaveState={handleSaveState}
          onAchievementUnlock={handleAchievementUnlock}
          onClearProgress={handleClearGameProgress}
          onNotify={notify}
        />
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`kade-toast kade-toast--${t.tone}`}>
              {t.message}
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <div className="portal-shell">
      <TopBar
        query={query}
        onQueryChange={setQuery}
        muted={profile.muted}
        onToggleMute={handleToggleMute}
        onOpenProfile={() => setShowProfile(true)}
        onGoHome={goHome}
        totalBadges={totalBadges}
      />

      <main className="kade-container portal-main">
        {loadingCatalog && (
          <div className="portal-state-box" role="status">
            กำลังเปิดตู้เกมและโหลดรายการตลับเกม...
          </div>
        )}

        {catalogError && (
          <div className="portal-state-box portal-state-box--error" role="alert">
            {catalogError}
          </div>
        )}

        {!loadingCatalog && !catalogError && (
          <>
            {featuredGame && !query && activeTab === 'all' && (
              <FeaturedHero
                game={featuredGame}
                progress={profile.games[featuredGame.slug]}
                isFavorite={profile.favorites.includes(featuredGame.slug)}
                onPlay={openGame}
                onToggleFavorite={handleToggleFavorite}
              />
            )}

            <section className="library" aria-labelledby="library-heading">
              <div className="library__header">
                <div>
                  <h2 id="library-heading" className="library__title">
                    คลังตลับเกม ({filteredGames.length})
                  </h2>
                  <p className="library__subtitle">
                    เลือกเกมที่อยากเล่น โหลดไฟล์เกมแยกตลับทันทีเมื่อกดเข้า
                  </p>
                </div>

                <div className="library__filters" role="tablist" aria-label="หมวดหมู่เกม">
                  <button
                    id="tab-filter-all"
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'all'}
                    className={`filter-chip ${activeTab === 'all' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('all')}
                  >
                    <LayoutGrid size={14} /> ทั้งหมด
                  </button>
                  <button
                    id="tab-filter-favorites"
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'favorites'}
                    className={`filter-chip ${activeTab === 'favorites' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('favorites')}
                  >
                    <Heart size={14} /> รายการโปรด ({profile.favorites.length})
                  </button>
                  <button
                    id="tab-filter-recent"
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'recent'}
                    className={`filter-chip ${activeTab === 'recent' ? 'is-active' : ''}`}
                    onClick={() => setActiveTab('recent')}
                  >
                    <Clock size={14} /> เล่นล่าสุด
                  </button>
                  {genres.map((genre) => (
                    <button
                      key={genre}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === genre}
                      className={`filter-chip ${activeTab === genre ? 'is-active' : ''}`}
                      onClick={() => setActiveTab(genre)}
                    >
                      {genre}
                    </button>
                  ))}
                </div>
              </div>

              {filteredGames.length > 0 ? (
                <div className="library__grid">
                  {filteredGames.map((game) => (
                    <CartridgeCard
                      key={game.slug}
                      game={game}
                      progress={profile.games[game.slug]}
                      isFavorite={profile.favorites.includes(game.slug)}
                      onPlay={openGame}
                      onToggleFavorite={handleToggleFavorite}
                    />
                  ))}
                </div>
              ) : (
                <div className="portal-state-box">
                  <p>ไม่พบเกมที่ตรงกับเงื่อนไขการค้นหานี้</p>
                  <button
                    type="button"
                    className="kade-btn kade-btn--sm"
                    onClick={() => {
                      setQuery('');
                      setActiveTab('all');
                    }}
                  >
                    แสดงเกมทั้งหมด
                  </button>
                </div>
              )}
            </section>

            {/* Honest Architecture Spec Strip: shows what this portal supports for upcoming games */}
            <section className="specs-strip" aria-labelledby="specs-heading">
              <div className="specs-strip__head">
                <span className="kade-tag kade-tag--cobalt">PORTAL ARCHITECTURE v1.0</span>
                <h2 id="specs-heading">พร้อมเสียบตลับเกมใหม่ได้ทุกระดับ ทั้ง 2D, 3D และออนไลน์</h2>
              </div>

              <div className="specs-strip__grid">
                <article className="spec-tile">
                  <div className="spec-tile__icon spec-tile__icon--vermilion">
                    <Layers size={20} />
                  </div>
                  <h3>โหลดแยกตลับ (Lazy Cartridge)</h3>
                  <p>
                    วางโฟลเดอร์เกมใหม่ใน <code>public/games/&lt;slug&gt;/</code> แล้วเพิ่มรายการใน{' '}
                    <code>catalog.json</code> หน้าหลักจะโหลดเฉพาะภาพปกและข้อมูลจนกว่าผู้เล่นจะกดเข้าเล่นจริง
                  </p>
                </article>

                <article className="spec-tile">
                  <div className="spec-tile__icon spec-tile__icon--cobalt">
                    <Cpu size={20} />
                  </div>
                  <h3>รองรับทั้ง 2D &amp; 3D Engine</h3>
                  <p>
                    Sandboxed Runtime รองรับ HTML5 Canvas, Three.js / WebGL, Phaser, Godot HTML5,
                    Unity WebGL และ WebAssembly พร้อม Gamepad &amp; Fullscreen API
                  </p>
                </article>

                <article className="spec-tile">
                  <div className="spec-tile__icon spec-tile__icon--emerald">
                    <Globe size={20} />
                  </div>
                  <h3>เล่นคนเดียวหรือออนไลน์ได้</h3>
                  <p>
                    <code>KadeSDK v1</code> เชื่อมคะแนน, เซฟเกม, เสียง, พักเกม และส่งต่อ{' '}
                    <code>?room=CODE</code> เข้าเกมอัตโนมัติ พร้อมต่อ WebSocket / WebRTC ได้ทันที
                  </p>
                </article>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="portal-footer">
        <div className="kade-container portal-footer__inner">
          <div className="portal-footer__brand">
            <Sparkles size={15} aria-hidden="true" />
            <span>KADE Arcade Portal · Modular Web Game Runtime</span>
          </div>
          <span className="mono-num">SDK v1.0 · LocalStorage + Backup Ready</span>
        </div>
      </footer>

      <nav className="mobile-dock" aria-label="แถบนำทางหลัก">
        <button
          id="dock-tab-all"
          type="button"
          className={`mobile-dock__btn ${activeTab === 'all' && !showProfile ? 'is-active' : ''}`}
          onClick={() => {
            setShowProfile(false);
            setActiveTab('all');
            setQuery('');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          aria-current={activeTab === 'all' && !showProfile ? 'page' : undefined}
        >
          <LayoutGrid size={19} aria-hidden="true" />
          <span>ทั้งหมด</span>
        </button>

        <button
          id="dock-tab-favorites"
          type="button"
          className={`mobile-dock__btn ${activeTab === 'favorites' && !showProfile ? 'is-active' : ''}`}
          onClick={() => {
            setShowProfile(false);
            setActiveTab('favorites');
            document.getElementById('library-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          aria-current={activeTab === 'favorites' && !showProfile ? 'page' : undefined}
        >
          <Heart size={19} aria-hidden="true" />
          <span>โปรด</span>
          {profile.favorites.length > 0 && (
            <span className="mobile-dock__badge">{profile.favorites.length}</span>
          )}
        </button>

        <button
          id="dock-tab-recent"
          type="button"
          className={`mobile-dock__btn ${activeTab === 'recent' && !showProfile ? 'is-active' : ''}`}
          onClick={() => {
            setShowProfile(false);
            setActiveTab('recent');
            document.getElementById('library-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          aria-current={activeTab === 'recent' && !showProfile ? 'page' : undefined}
        >
          <Clock size={19} aria-hidden="true" />
          <span>ล่าสุด</span>
        </button>

        <button
          id="dock-tab-profile"
          type="button"
          className={`mobile-dock__btn ${showProfile ? 'is-active' : ''}`}
          onClick={() => setShowProfile(true)}
          aria-expanded={showProfile}
        >
          <User size={19} aria-hidden="true" />
          <span>โปรไฟล์</span>
          {totalBadges > 0 && <span className="mobile-dock__badge">{totalBadges}</span>}
        </button>
      </nav>

      {showProfile && (
        <ProfileModal
          profile={profile}
          games={games}
          onClose={() => setShowProfile(false)}
          onExportBackup={() => portalStorage.exportBackup()}
          onImportBackup={(raw) => {
            const next = portalStorage.importBackup(raw);
            setProfile(next);
            notify('นำเข้าข้อมูลเซฟเรียบร้อยแล้ว', 'emerald');
          }}
        />
      )}

      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`kade-toast kade-toast--${t.tone}`}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
