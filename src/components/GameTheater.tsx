import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Info,
  Trophy,
  Award,
  Share2,
  Trash2,
  Smartphone,
  Keyboard,
  Check,
  X,
} from 'lucide-react';
import {
  attachPortalHostBridge,
  detectPrimaryInputMode,
  sendToGameFrame,
} from '../sdk/portalHost';
import { KADE_SDK_CHANNEL, type GameCatalogEntry, type GameProgressRecord } from '../types/game';
import './GameTheater.css';

interface GameTheaterProps {
  game: GameCatalogEntry;
  progress: GameProgressRecord;
  muted: boolean;
  roomCode: string | null;
  onExit: () => void;
  onToggleMute: () => void;
  onScoreSubmit: (slug: string, score: number, stage?: number, isFinal?: boolean) => void;
  onSaveState: (slug: string, data: Record<string, unknown> | null) => void;
  onAchievementUnlock: (slug: string, achievementId: string) => void;
  onClearProgress: (slug: string) => void;
  onNotify: (message: string, tone?: 'info' | 'gold' | 'emerald') => void;
}

export function GameTheater({
  game,
  progress,
  muted,
  roomCode,
  onExit,
  onToggleMute,
  onScoreSubmit,
  onSaveState,
  onAchievementUnlock,
  onClearProgress,
  onNotify,
}: GameTheaterProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(progress);
  const mutedRef = useRef(muted);
  const roomCodeRef = useRef(roomCode);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    roomCodeRef.current = roomCode;
  }, [roomCode]);

  const [isReady, setIsReady] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const [paused, setPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(roomCode);
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [liveScore, setLiveScore] = useState<number | null>(null);
  const [controlTab, setControlTab] = useState<'touch' | 'desktop'>(() => {
    if (detectPrimaryInputMode() === 'touch') return 'touch';
    if (typeof window !== 'undefined' && window.innerWidth <= 1024) return 'touch';
    return 'desktop';
  });

  // Sync mute state into the active game iframe whenever global mute changes
  useEffect(() => {
    if (!isReady) return;
    sendToGameFrame(iframeRef.current, {
      channel: KADE_SDK_CHANNEL,
      type: 'KADE:SET_MUTE',
      payload: { muted },
    });
  }, [muted, isReady]);

  // Attach KadeSDK v1 postMessage bridge
  useEffect(() => {
    setIsReady(false);
    setLoadTimedOut(false);
    setPaused(false);
    setLiveScore(null);

    const detach = attachPortalHostBridge(
      () => iframeRef.current,
      {
        onReady: () => {
          setIsReady(true);
          setLoadTimedOut(false);
          const p = progressRef.current;
          sendToGameFrame(iframeRef.current, {
            channel: KADE_SDK_CHANNEL,
            type: 'KADE:INIT',
            payload: {
              slug: game.slug,
              muted: mutedRef.current,
              inputMode: detectPrimaryInputMode(),
              highScore: p.highScore,
              bestStage: p.bestStage,
              savedState: p.savedState,
              unlockedAchievements: p.unlockedAchievements,
              roomCode: roomCodeRef.current,
            },
          });
        },
        onScoreSubmit: (payload) => {
          setLiveScore(payload.score);
          onScoreSubmit(game.slug, payload.score, payload.stage, payload.isFinal);
        },
        onSaveState: (data) => {
          onSaveState(game.slug, data);
        },
        onAchievement: (id) => {
          onAchievementUnlock(game.slug, id);
        },
        onRoomCreated: (code) => {
          setActiveRoomCode(code);
        },
      }
    );

    const timer = window.setTimeout(() => {
      setLoadTimedOut((prev) => prev || true);
    }, 9000);

    return () => {
      window.clearTimeout(timer);
      detach();
    };
  }, [game.slug, reloadNonce, onScoreSubmit, onSaveState, onAchievementUnlock]);

  // Auto-pause when switching tabs/apps on iPad, iPhone, or desktop
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden && isReady && !paused) {
        setPaused(true);
        sendToGameFrame(iframeRef.current, {
          channel: KADE_SDK_CHANNEL,
          type: 'KADE:PAUSE',
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [isReady, paused]);

  // Close drawer on Escape
  useEffect(() => {
    if (!showInfo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowInfo(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showInfo]);

  // Track Fullscreen API state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleTogglePause = useCallback(() => {
    if (!isReady) return;
    setPaused((prev) => {
      const next = !prev;
      sendToGameFrame(iframeRef.current, {
        channel: KADE_SDK_CHANNEL,
        type: next ? 'KADE:PAUSE' : 'KADE:RESUME',
      });
      return next;
    });
  }, [isReady]);

  const handleRestart = useCallback(() => {
    if (!isReady) {
      setReloadNonce((n) => n + 1);
      return;
    }
    setPaused(false);
    setLiveScore(0);
    sendToGameFrame(iframeRef.current, {
      channel: KADE_SDK_CHANNEL,
      type: 'KADE:RESTART',
    });
  }, [isReady]);

  const handleToggleFullscreen = useCallback(async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      onNotify('เบราว์เซอร์นี้ไม่รองรับโหมดเต็มจออัตโนมัติ', 'info');
    }
  }, [onNotify]);

  const handleCopyRoomLink = useCallback(async () => {
    const code = activeRoomCode || 'DAILY-' + new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const shareUrl = `${window.location.origin}${window.location.pathname}#/play/${game.slug}?room=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedRoom(true);
      onNotify(`คัดลอกลิงก์ชวนเล่นแล้ว (${code})`, 'emerald');
      window.setTimeout(() => setCopiedRoom(false), 2200);
    } catch {
      onNotify(`โค้ดห้อง/Seed: ${code}`, 'info');
    }
  }, [activeRoomCode, game.slug, onNotify]);

  const iframeSrc = roomCode
    ? `${game.entryUrl}?room=${encodeURIComponent(roomCode)}&v=${reloadNonce}`
    : `${game.entryUrl}?v=${reloadNonce}`;

  return (
    <section className="theater" aria-label={`กำลังเล่น ${game.title}`}>
      <div className="theater__bar">
        <div className="theater__bar-left">
          <button
            id="btn-theater-back"
            type="button"
            className="kade-btn kade-btn--dark kade-btn--sm theater__back-btn"
            onClick={onExit}
            aria-label="กลับคลังเกม"
          >
            <ArrowLeft size={17} aria-hidden="true" />
            <span className="theater__back-label">คลังเกม</span>
          </button>

          <div className="theater__title-group">
            <h1 className="theater__title">{game.title}</h1>
            <div className="theater__scores mono-num">
              <span className="theater__best" title="คะแนนสูงสุด">
                <Trophy size={12} aria-hidden="true" />
                <span>BEST {progress.highScore.toLocaleString()}</span>
              </span>
              {liveScore !== null && (
                <span className="theater__live">RUN {liveScore.toLocaleString()}</span>
              )}
              {activeRoomCode && (
                <span className="theater__room-pill">SEED {activeRoomCode}</span>
              )}
            </div>
          </div>
        </div>

        <div className="theater__bar-controls">
          <button
            id="btn-theater-pause"
            type="button"
            className="kade-btn kade-btn--dark kade-btn--sm theater__ctrl-btn"
            onClick={handleTogglePause}
            disabled={!isReady}
            aria-pressed={paused}
            aria-label={paused ? 'เล่นต่อ' : 'พักเกม'}
          >
            {paused ? <Play size={16} fill="currentColor" /> : <Pause size={16} />}
            <span className="theater__ctrl-label">{paused ? 'เล่นต่อ' : 'พักเกม'}</span>
          </button>

          <button
            id="btn-theater-restart"
            type="button"
            className="kade-btn kade-btn--dark kade-btn--sm theater__ctrl-btn"
            onClick={handleRestart}
            title="เริ่มรอบใหม่"
            aria-label="เริ่มรอบใหม่"
          >
            <RotateCcw size={16} />
            <span className="theater__ctrl-label">เริ่มใหม่</span>
          </button>

          <button
            id="btn-theater-mute"
            type="button"
            className="kade-btn kade-btn--dark kade-btn--sm kade-btn--icon"
            onClick={onToggleMute}
            aria-label={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
            aria-pressed={muted}
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>

          {game.networkCapability !== 'offline' && (
            <button
              id="btn-theater-share"
              type="button"
              className="kade-btn kade-btn--dark kade-btn--sm theater__ctrl-btn theater__share-bar-btn"
              onClick={handleCopyRoomLink}
              title="คัดลอกลิงก์ชวนเพื่อนเล่น Seed/ห้องเดียวกัน"
              aria-label="ชวนเพื่อนเล่นห้องเดียวกัน"
            >
              {copiedRoom ? <Check size={16} /> : <Share2 size={16} />}
              <span className="theater__ctrl-label">{copiedRoom ? 'คัดลอกแล้ว' : 'ชวนเพื่อน'}</span>
            </button>
          )}

          <button
            id="btn-theater-fullscreen"
            type="button"
            className="kade-btn kade-btn--dark kade-btn--sm kade-btn--icon theater__fs-btn"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'ออกจากเต็มจอ' : 'เต็มจอ'}
          >
            {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>

          <button
            id="btn-theater-info"
            type="button"
            className={`kade-btn kade-btn--sm theater__ctrl-btn ${showInfo ? 'kade-btn--marigold' : 'kade-btn--dark'}`}
            onClick={() => setShowInfo((v) => !v)}
            aria-expanded={showInfo}
            aria-label="คู่มือเกมและเหรียญรางวัล"
          >
            <Info size={16} />
            <span className="theater__ctrl-label">ข้อมูล</span>
          </button>
        </div>
      </div>

      <div className={`theater__workspace ${showInfo ? 'has-drawer' : ''}`}>
        <div ref={stageRef} className="theater__stage">
          <iframe
            key={`${game.slug}-${reloadNonce}`}
            ref={iframeRef}
            id="kade-game-iframe"
            title={game.title}
            src={iframeSrc}
            className="theater__iframe"
            sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-popups"
            allow="fullscreen; gamepad; autoplay; clipboard-write; accelerometer; gyroscope"
          />

          {!isReady && (
            <div className="theater__loader" role="status" aria-live="polite">
              <div className="theater__loader-card">
                <div className="theater__loader-chip mono-num">LOADING CARTRIDGE</div>
                <h2>{game.title}</h2>
                <p>กำลังโหลดไฟล์เกมและเชื่อมต่อ KadeSDK v1.0...</p>
                {!loadTimedOut ? (
                  <div className="theater__loader-bar" aria-hidden="true">
                    <div className="theater__loader-fill" />
                  </div>
                ) : (
                  <div className="theater__loader-error">
                    <p>เกมใช้เวลาโหลดนานผิดปกติ ลองเสียบตลับใหม่อีกครั้ง</p>
                    <button
                      id="btn-retry-load"
                      type="button"
                      className="kade-btn kade-btn--primary kade-btn--sm"
                      onClick={() => setReloadNonce((n) => n + 1)}
                    >
                      <RotateCcw size={15} />
                      โหลดใหม่
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {isReady && paused && (
            <div className="theater__paused-overlay" role="dialog" aria-label="พักเกม">
              <div className="theater__paused-card">
                <span className="kade-tag kade-tag--marigold">PAUSED</span>
                <h2>พักเกมชั่วคราว</h2>
                <p>สถานะเกมถูกหยุดไว้เรียบร้อย กดเล่นต่อเมื่อพร้อม</p>
                <div className="theater__paused-actions">
                  <button
                    id="btn-overlay-resume"
                    type="button"
                    className="kade-btn kade-btn--primary"
                    onClick={handleTogglePause}
                  >
                    <Play size={18} fill="currentColor" />
                    เล่นต่อ
                  </button>
                  <button
                    id="btn-overlay-restart"
                    type="button"
                    className="kade-btn"
                    onClick={handleRestart}
                  >
                    <RotateCcw size={17} />
                    เริ่มรอบใหม่
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {showInfo && (
          <>
            <div
              className="theater__drawer-backdrop"
              aria-hidden="true"
              onClick={() => setShowInfo(false)}
            />
            <aside className="theater__drawer" aria-label="รายละเอียดเกมและวิธีบังคับ">
              <div className="theater__sheet-grabber" aria-hidden="true" />
              <div className="theater__drawer-head">
                <h2>คู่มือ &amp; เหรียญรางวัล</h2>
                <button
                  id="btn-close-drawer"
                  type="button"
                  className="kade-btn kade-btn--icon kade-btn--ghost theater__drawer-close"
                  onClick={() => setShowInfo(false)}
                  aria-label="ปิดแถบข้อมูล"
                >
                  <X size={18} />
                </button>
              </div>

              <p className="theater__drawer-desc">{game.description}</p>

              {game.networkCapability !== 'offline' && (
                <div className="theater__drawer-quick">
                  <button
                    type="button"
                    className="kade-btn kade-btn--cobalt"
                    onClick={handleCopyRoomLink}
                  >
                    {copiedRoom ? <Check size={16} /> : <Share2 size={16} />}
                    <span>{copiedRoom ? 'คัดลอกลิงก์ชวนแล้ว' : 'ชวนเพื่อนเล่น Seed เดียวกัน'}</span>
                  </button>
                </div>
              )}

              <div className="theater__section">
                <div className="theater__tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={controlTab === 'touch'}
                    className={`theater__tab ${controlTab === 'touch' ? 'is-active' : ''}`}
                    onClick={() => setControlTab('touch')}
                  >
                    <Smartphone size={15} /> iPhone / iPad
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={controlTab === 'desktop'}
                    className={`theater__tab ${controlTab === 'desktop' ? 'is-active' : ''}`}
                    onClick={() => setControlTab('desktop')}
                  >
                    <Keyboard size={15} /> คอมพิวเตอร์
                  </button>
                </div>
                <ul className="theater__guide-list">
                  {(controlTab === 'touch' ? game.controlGuide.touch : game.controlGuide.desktop).map(
                    (tip, idx) => (
                      <li key={idx}>{tip}</li>
                    )
                  )}
                </ul>
              </div>

              <div className="theater__section">
                <h3 className="theater__section-title">
                  <Award size={16} /> เหรียญความสำเร็จ ({progress.unlockedAchievements.length}/{game.achievements.length})
                </h3>
                <ul className="theater__medals">
                  {game.achievements.map((ach) => {
                    const unlocked = progress.unlockedAchievements.includes(ach.id);
                    return (
                      <li key={ach.id} className={`theater__medal ${unlocked ? 'is-unlocked' : ''}`}>
                        <span className="theater__medal-dot" aria-hidden="true">
                          {unlocked ? '★' : '○'}
                        </span>
                        <div>
                          <strong>{ach.title}</strong>
                          <span>{ach.description}</span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="theater__section theater__danger">
                <button
                  id="btn-reset-game-progress"
                  type="button"
                  className="kade-btn kade-btn--ghost"
                  onClick={() => {
                    if (window.confirm(`ต้องการล้างคะแนนและเซฟของเกม ${game.title} ทั้งหมดหรือไม่?`)) {
                      onClearProgress(game.slug);
                      setReloadNonce((n) => n + 1);
                    }
                  }}
                >
                  <Trash2 size={16} />
                  ล้างเซฟเฉพาะเกมนี้
                </button>
              </div>
            </aside>
          </>
        )}
      </div>
    </section>
  );
}
