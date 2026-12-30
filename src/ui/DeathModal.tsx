import type { HudSnapshot } from '../types/game';

interface DeathModalProps {
  snapshot: HudSnapshot;
  onRespawnHere: () => void;
  onRespawnInCity: () => void;
}

export function DeathModal({
  snapshot,
  onRespawnHere,
  onRespawnInCity,
}: DeathModalProps) {
  const { player } = snapshot;
  if (!player.isDead) return null;

  const waitSec = Math.ceil(player.hereRespawnTimer ?? 0);
  const canRespawnHere = waitSec <= 0;

  return (
    <div className="death-overlay">
      <div className="m2-panel death-card death-modal-v4">
        <h2>⚔️ Yere Düştün!</h2>
        <p className="death-sub">
          {snapshot.zone === 'yerebatan'
            ? 'Yerebatan Sarnıcı’nda yenildin. Ne yapmak istersin?'
            : 'Savaşta yere serildin. Yeniden doğma seçeneğini seç:'}
        </p>

        <div className="death-actions">
          <button
            type="button"
            className="m2-action-btn death-here-btn"
            disabled={!canRespawnHere}
            onClick={onRespawnHere}
          >
            {canRespawnHere
              ? '❤️ Burada Yeniden Başla (%35 HP)'
              : `⏳ Burada Başla (${waitSec}s)`}
          </button>
          <button
            type="button"
            className="m2-action-btn death-city-btn"
            onClick={onRespawnInCity}
          >
            🏛️ Şehirde Yeniden Başla (%100 HP)
          </button>
        </div>
      </div>
    </div>
  );
}
