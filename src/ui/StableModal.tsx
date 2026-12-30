import type { HudSnapshot } from '../types/game';

interface StableModalProps {
  snapshot: HudSnapshot;
  onClose: () => void;
  onUnlockHorse: () => void;
  onToggleMount: () => void;
}

export function StableModal({
  snapshot,
  onClose,
  onUnlockHorse,
  onToggleMount,
}: StableModalProps) {
  const { player } = snapshot;
  const horse = player.horse ?? { unlocked: false, level: 1, stamina: 100, mounted: false };
  const canUnlockFreeOrYang = player.level >= 5 || player.yang >= 2000;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="m2-panel modal-window stable-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🐎 Seyis — Osmanlı Küheylanı</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="stable-body">
          <div className="stable-hero">
            <div className="stable-icon">🐴</div>
            <div>
              <strong>Zırhlı Osmanlı Küheylanı</strong>
              <p className="stable-desc">
                {horse.unlocked
                  ? `At Seviyesi: Lv.${horse.level} · Durum: ${horse.mounted ? 'Binek Üstünde' : 'Dinleniyor'}`
                  : 'Suriçi’nin en hızlı zırhlı savaş atını edin. Lv.5’te ücretsiz veya hemen 2.000 Yang karşılığı açabilirsin.'}
              </p>
            </div>
          </div>

          <div className="stable-perks">
            <div>⚡ <strong>+%45</strong> Hareket Hızı</div>
            <div>🛡️ <strong>+%15</strong> Savunma (DEF)</div>
            <div>⚔️ <strong>1.25x ASPD</strong> · Geniş 180°/360° süpürme (sıfır knockback)</div>
            <div><strong>[5] At Üstü Vuruş:</strong> 8m ileri yarar, 1.5s sersemletir (10s CD)</div>
            <div><strong>[6] Güç Dalgası:</strong> Şaha kalkar, 5m çevreyi savurur (14s CD)</div>
          </div>

          <div className="stable-actions">
            {!horse.unlocked ? (
              <button
                type="button"
                className="m2-action-btn forge-btn"
                disabled={!canUnlockFreeOrYang}
                onClick={onUnlockHorse}
              >
                {player.level >= 5
                  ? '🐎 Zırhlı Atı Aç (Ücretsiz - Lv.5+)'
                  : '🐎 Zırhlı Atı Aç (2.000 Yang)'}
              </button>
            ) : (
              <button
                type="button"
                className="m2-action-btn mount-btn"
                onClick={() => {
                  onToggleMount();
                  onClose();
                }}
              >
                {horse.mounted ? '⬇️ Attan İn (H)' : '🐎 Ata Bin (H)'}
              </button>
            )}
            <button type="button" className="m2-action-btn" onClick={onClose}>
              Kapat
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
