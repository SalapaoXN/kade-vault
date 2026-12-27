import {
  Play,
  Heart,
  Trophy,
  Smartphone,
  Keyboard,
  Globe,
  Cpu,
  Award,
} from 'lucide-react';
import type { GameCatalogEntry, GameProgressRecord } from '../types/game';
import './FeaturedHero.css';

interface FeaturedHeroProps {
  game: GameCatalogEntry;
  progress?: GameProgressRecord;
  isFavorite: boolean;
  onPlay: (slug: string) => void;
  onToggleFavorite: (slug: string) => void;
}

const ENGINE_LABELS: Record<GameCatalogEntry['renderEngine'], string> = {
  'canvas-2d': 'HTML5 Canvas 2D',
  'webgl-3d': 'WebGL 3D',
  threejs: 'Three.js 3D',
  phaser: 'Phaser',
  'godot-web': 'Godot Web',
  'unity-webgl': 'Unity WebGL',
  wasm: 'WebAssembly',
};

export function FeaturedHero({
  game,
  progress,
  isFavorite,
  onPlay,
  onToggleFavorite,
}: FeaturedHeroProps) {
  const highScore = progress?.highScore ?? 0;
  const bestStage = progress?.bestStage ?? 0;
  const unlockedCount = progress?.unlockedAchievements.length ?? 0;
  const totalAchievements = game.achievements.length;

  return (
    <section className="hero" aria-label="เกมแนะนำประจำตู้">
      <div className="hero__cabinet">
        <div className="hero__media">
          <img
            src={game.coverImage}
            alt={`ภาพปกเกม ${game.title}`}
            className="hero__cover"
            loading="eager"
          />
          <div className="hero__media-bar">
            <span className="kade-tag kade-tag--vermilion">FEATURED CARTRIDGE</span>
            <span className="kade-tag kade-tag--emerald">
              <Smartphone size={13} aria-hidden="true" />
              iPAD &amp; DESKTOP
            </span>
          </div>
        </div>

        <div className="hero__content">
          <div className="hero__eyebrow">
            <span className="kade-tag kade-tag--cobalt">
              <Cpu size={13} aria-hidden="true" />
              {ENGINE_LABELS[game.renderEngine]}
            </span>
            {game.networkCapability !== 'offline' && (
              <span className="kade-tag kade-tag--marigold">
                <Globe size={13} aria-hidden="true" />
                {game.networkCapability === 'seed-challenge'
                  ? 'SEED CHALLENGE'
                  : 'ONLINE READY'}
              </span>
            )}
          </div>

          <h1 className="hero__title">{game.title}</h1>
          <p className="hero__tagline">{game.tagline}</p>
          <p className="hero__desc">{game.description}</p>

          <dl className="hero__telemetry">
            <div className="hero__stat">
              <dt>
                <Trophy size={14} aria-hidden="true" />
                HIGH SCORE
              </dt>
              <dd className="mono-num">{highScore.toLocaleString()}</dd>
            </div>
            <div className="hero__stat">
              <dt>
                <Award size={14} aria-hidden="true" />
                MEDALS
              </dt>
              <dd className="mono-num">
                {unlockedCount}/{totalAchievements}
              </dd>
            </div>
            <div className="hero__stat">
              <dt>
                <Keyboard size={14} aria-hidden="true" />
                BEST STAGE
              </dt>
              <dd className="mono-num">{bestStage > 0 ? `ST-${bestStage}` : 'NEW'}</dd>
            </div>
          </dl>

          <div className="hero__actions">
            <button
              id="btn-hero-play"
              type="button"
              className="kade-btn kade-btn--primary hero__play-btn"
              onClick={() => onPlay(game.slug)}
            >
              <Play size={20} fill="currentColor" aria-hidden="true" />
              <span>เสียบตลับ &amp; เล่นเลย</span>
            </button>

            <button
              id="btn-hero-favorite"
              type="button"
              className={`kade-btn ${isFavorite ? 'kade-btn--marigold' : ''}`}
              onClick={() => onToggleFavorite(game.slug)}
              aria-pressed={isFavorite}
            >
              <Heart
                size={18}
                fill={isFavorite ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              <span>{isFavorite ? 'เก็บไว้แล้ว' : 'รายการโปรด'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
