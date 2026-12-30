import type { ZoneId } from '../types/game';

interface DungeonGateModalProps {
  zone: ZoneId;
  onEnter: () => void;
  onExit: () => void;
  onClose: () => void;
}

export function DungeonGateModal({ zone, onEnter, onExit, onClose }: DungeonGateModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="m2-panel modal-window gate-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🏛️ Sarnıç Bekçisi — Yerebatan Sarnıcı</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="gate-body">
          <p>
            Bizans döneminden kalma <strong>9 Katlı Yerebatan Sarnıcı</strong> zindanına inmeye hazır mısın?
          </p>
          <ul className="gate-list">
            <li>• Kat 1–3: Eşik Fay Metini, Boğulmuş Askerler &amp; Sarnıç Subayı</li>
            <li>• Kat 4–5: Yankı Odası (6 dk) &amp; Beş Bizans Mührü (12 dk)</li>
            <li>• Kat 6: <strong>Ücretsiz Sarnıç Usta Demircisi (+%10 ekstra şans)</strong></li>
            <li>• Kat 7–8: Çatlak Dehliz Sandıkları &amp; Gorgon Geçidi (Pity garantili)</li>
            <li>• Kat 9: Final Boss <strong>Ters Medusa</strong> &amp; <strong>Medusa Sandığı</strong></li>
          </ul>
          <div className="gate-actions">
            {zone === 'surici' ? (
              <button
                type="button"
                className="m2-action-btn enter-btn"
                onClick={() => {
                  onEnter();
                  onClose();
                }}
              >
                ⬇️ Yerebatan Sarnıcı&apos;na İn
              </button>
            ) : (
              <button
                type="button"
                className="m2-action-btn exit-btn"
                onClick={() => {
                  onExit();
                  onClose();
                }}
              >
                ⬆️ Suriçi&apos;ne Dön
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
