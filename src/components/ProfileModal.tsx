import { useEffect, useRef, useState } from 'react';
import { Download, Upload, Trophy, Award, Gamepad2, X } from 'lucide-react';
import type { GameCatalogEntry, PortalProfile } from '../types/game';
import './ProfileModal.css';

interface ProfileModalProps {
  profile: PortalProfile;
  games: GameCatalogEntry[];
  onClose: () => void;
  onExportBackup: () => string;
  onImportBackup: (rawJson: string) => void;
}

export function ProfileModal({
  profile,
  games,
  onClose,
  onExportBackup,
  onImportBackup,
}: ProfileModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const totalPlays = Object.values(profile.games).reduce((acc, g) => acc + g.playCount, 0);
  const totalMedals = Object.values(profile.games).reduce(
    (acc, g) => acc + g.unlockedAchievements.length,
    0
  );
  const totalPossibleMedals = games.reduce((acc, g) => acc + g.achievements.length, 0);
  const highestScore = Object.values(profile.games).reduce(
    (max, g) => Math.max(max, g.highScore),
    0
  );

  const handleDownload = () => {
    const json = onExportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kade-arcade-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('ดาวน์โหลดไฟล์สำรองข้อมูลเรียบร้อยแล้ว');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      onImportBackup(text);
      setStatusMsg('นำเข้าข้อมูลเซฟและสถิติสำเร็จ!');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'นำเข้าไฟล์ไม่สำเร็จ');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-sheet-grabber" aria-hidden="true" />
        <div className="modal-card__head">
          <div>
            <span className="kade-tag kade-tag--marigold">LOCAL PROFILE</span>
            <h2 id="profile-modal-title">สถิติผู้เล่น &amp; สำรองเซฟ</h2>
          </div>
          <button
            id="btn-close-profile"
            type="button"
            className="kade-btn kade-btn--icon kade-btn--ghost"
            onClick={onClose}
            aria-label="ปิดหน้าต่างโปรไฟล์"
          >
            <X size={18} />
          </button>
        </div>

        <p className="modal-card__note">
          ข้อมูลคะแนนสูงสุด รายการโปรด เหรียญรางวัล และเซฟเกมถูกเก็บไว้ในเบราว์เซอร์เครื่องนี้ (LocalStorage) คุณสามารถส่งออกเป็นไฟล์ <code>.json</code> เพื่อย้ายไปเล่นต่อบน iPhone, iPad หรือคอมพิวเตอร์เครื่องอื่นได้ทันที
        </p>

        <dl className="modal-stats">
          <div className="modal-stat">
            <dt>
              <Gamepad2 size={14} /> รอบที่เล่นทั้งหมด
            </dt>
            <dd className="mono-num">{totalPlays}</dd>
          </div>
          <div className="modal-stat">
            <dt>
              <Trophy size={14} /> คะแนนสูงสุดรวม
            </dt>
            <dd className="mono-num">{highestScore.toLocaleString()}</dd>
          </div>
          <div className="modal-stat">
            <dt>
              <Award size={14} /> เหรียญความสำเร็จ
            </dt>
            <dd className="mono-num">
              {totalMedals}/{totalPossibleMedals}
            </dd>
          </div>
        </dl>

        <div className="modal-backup">
          <button
            id="btn-export-backup"
            type="button"
            className="kade-btn kade-btn--cobalt"
            onClick={handleDownload}
          >
            <Download size={17} />
            ส่งออกเซฟ (.JSON)
          </button>

          <button
            id="btn-import-backup"
            type="button"
            className="kade-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={17} />
            นำเข้าเซฟ (.JSON)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={handleFileChange}
          />
        </div>

        {statusMsg && (
          <p className="modal-status" role="status">
            {statusMsg}
          </p>
        )}
      </div>
    </div>
  );
}
