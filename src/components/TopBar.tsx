import { useEffect, useRef, useState } from 'react';
import { Search, Volume2, VolumeX, User, X } from 'lucide-react';
import './TopBar.css';

interface TopBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenProfile: () => void;
  onGoHome: () => void;
  totalBadges: number;
}

export function TopBar({
  query,
  onQueryChange,
  muted,
  onToggleMute,
  onOpenProfile,
  onGoHome,
  totalBadges,
}: TopBarProps) {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isSearchVisible = mobileSearchOpen || query.length > 0;

  useEffect(() => {
    if (mobileSearchOpen) {
      inputRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  const handleToggleMobileSearch = () => {
    setMobileSearchOpen((prev) => {
      const next = !prev;
      if (!next && query) {
        onQueryChange('');
      }
      return next;
    });
  };

  return (
    <header className={`topbar ${isSearchVisible ? 'is-search-open' : ''}`} role="banner">
      <div className="kade-container topbar__inner">
        <button
          id="btn-logo-home"
          type="button"
          className="topbar__brand"
          onClick={onGoHome}
          aria-label="KADE หน้าหลัก"
        >
          <span className="topbar__logo-badge" aria-hidden="true">
            K
          </span>
          <span className="topbar__wordmark">
            <span className="topbar__name">KADE</span>
            <span className="topbar__sub">ARCADE LAB</span>
          </span>
        </button>

        <label className="topbar__search" htmlFor="search-games-input">
          <Search size={18} className="topbar__search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            id="search-games-input"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="ค้นหาเกม, แนวเกม, 2D / 3D..."
            autoComplete="off"
            enterKeyHint="search"
          />
          {query && (
            <button
              id="btn-clear-search"
              type="button"
              className="topbar__search-clear"
              onClick={() => onQueryChange('')}
              aria-label="ล้างคำค้นหา"
            >
              <X size={16} />
            </button>
          )}
        </label>

        <div className="topbar__actions">
          <button
            id="btn-mobile-search"
            type="button"
            className={`kade-btn kade-btn--icon topbar__search-toggle ${isSearchVisible ? 'kade-btn--cobalt' : 'kade-btn--ghost'}`}
            onClick={handleToggleMobileSearch}
            aria-label={isSearchVisible ? 'ปิดช่องค้นหา' : 'ค้นหาเกม'}
            aria-expanded={isSearchVisible}
          >
            {isSearchVisible ? <X size={19} /> : <Search size={19} />}
          </button>

          <button
            id="btn-global-mute"
            type="button"
            className="kade-btn kade-btn--icon kade-btn--ghost"
            onClick={onToggleMute}
            aria-label={muted ? 'เปิดเสียงทั้งหมด' : 'ปิดเสียงทั้งหมด'}
            aria-pressed={muted}
            title={muted ? 'เสียงปิดอยู่ — กดเพื่อเปิด' : 'เสียงเปิดอยู่ — กดเพื่อปิด'}
          >
            {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
          </button>

          <button
            id="btn-open-profile"
            type="button"
            className="kade-btn kade-btn--marigold topbar__profile-btn"
            onClick={onOpenProfile}
            aria-label="เปิดโปรไฟล์และสถิติผู้เล่น"
          >
            <User size={18} aria-hidden="true" />
            <span className="topbar__profile-label">โปรไฟล์</span>
            {totalBadges > 0 && (
              <span className="topbar__badge-count mono-num" aria-label={`ปลดล็อก ${totalBadges} เหรียญ`}>
                {totalBadges}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
