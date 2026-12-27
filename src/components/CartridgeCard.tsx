import { Play, Heart, Trophy, Smartphone, Keyboard, Globe } from 'lucide-react';
import type { GameCatalogEntry, GameProgressRecord } from '../types/game';
import './CartridgeCard.css';

interface CartridgeCardProps {
  game: GameCatalogEntry;
  progress?: GameProgressRecord;
  isFavorite: boolean;
  onPlay: (slug: string) => void;
  onToggleFavorite: (slug: string) => void;
}

export function CartridgeCard({
  game,
  progress,
  isFavorite,
  onPlay,
  onToggleFavorite,
}: CartridgeCardProps) {
  const highScore = progress?.highScore ?? 0;

  return (
    <article className="cartridge" style={{ '--cartridge-stripe': game.accentColor } as React.CSSProperties}>
      <div className="cartridge__stripe" aria-hidden="true" />

      <div className="cartridge__thumb-wrap">
        <button
          id={`btn-card-cover-${game.slug}`}
          type="button"
          className="cartridge__cover-btn"
          onClick={() => onPlay(game.slug)}
          aria-label={`เปิดเล่น ${game.title}`}
        >
          <img
            src={game.coverImage}
            alt={`ปกเกม ${game.title}`}
            className="cartridge__cover"
            loading="lazy"
          />
          <span className="cartridge__play-pill" aria-hidden="true">
            <Play size={15} fill="currentColor" />
            PLAY
          </span>
        </button>
      </div>

      <div className="cartridge__body">
        <div className="cartridge__top-row">
          <div className="cartridge__meta">
            {game.genres.slice(0, 2).map((genre) => (
              <span key={genre} className="kade-tag">
                {genre}
              </span>
            ))}
            {game.networkCapability !== 'offline' && (
              <span className="kade-tag kade-tag--cobalt">
                <Globe size={11} aria-hidden="true" />
                {game.networkCapability === 'seed-challenge' ? 'SEED' : 'ONLINE'}
              </span>
            )}
          </div>

          <button
            id={`btn-card-fav-${game.slug}`}
            type="button"
            className={`cartridge__fav-btn ${isFavorite ? 'is-active' : ''}`}
            onClick={() => onToggleFavorite(game.slug)}
            aria-label={isFavorite ? `เอา ${game.title} ออกจากรายการโปรด` : `เพิ่ม ${game.title} ในรายการโปรด`}
            aria-pressed={isFavorite}
          >
            <Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        </div>

        <button
          type="button"
          className="cartridge__title-btn"
          onClick={() => onPlay(game.slug)}
        >
          <h3 className="cartridge__title">{game.title}</h3>
        </button>
        <p className="cartridge__tagline">{game.tagline}</p>

        <div className="cartridge__footer">
          <div className="cartridge__signals">
            {game.touchOptimized && (
              <span className="cartridge__signal" title="รองรับทัชสกรีน iPhone & iPad">
                <Smartphone size={14} aria-hidden="true" />
                Touch
              </span>
            )}
            {game.controls.includes('keyboard') && (
              <span className="cartridge__signal" title="รองรับคีย์บอร์ด">
                <Keyboard size={14} aria-hidden="true" />
                Keys
              </span>
            )}
          </div>

          <span className="cartridge__score mono-num" title="คะแนนสูงสุดของคุณ">
            <Trophy size={13} aria-hidden="true" />
            {highScore.toLocaleString()}
          </span>
        </div>
      </div>
    </article>
  );
}
