import { TELEPORTABLE_ZONES, ZONE_METADATA } from '../world/zoneManager';
import type { HudSnapshot, ZoneId } from '../types/game';

interface FerryModalProps {
  snapshot: HudSnapshot;
  onClose: () => void;
  onTravel: (zone: ZoneId) => void;
}

export function FerryModal({ snapshot, onClose, onTravel }: FerryModalProps) {
  const { player, zone } = snapshot;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="m2-panel modal-window ferry-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>⛴️ Vapur Kaptanı — İstanbul Işınlayıcı</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="ferry-intro">
          Boğaz ve Marmara iskelelerinden istediğin bölgeye sefer seç. Mevcut konum: <strong>{ZONE_METADATA[zone].name}</strong>
        </div>

        <div className="ferry-list">
          {TELEPORTABLE_ZONES.map((zId) => {
            const meta = ZONE_METADATA[zId];
            const isCurrent = zone === zId;
            const affordable = player.yang >= meta.travelCost;

            return (
              <div key={zId} className={`ferry-row ${isCurrent ? 'ferry-current' : ''}`}>
                <div className="ferry-info">
                  <div className="ferry-title-line">
                    <strong>{meta.name}</strong>
                    <span className="ferry-lv-badge">{meta.levelRange}</span>
                  </div>
                  <div className="ferry-tip">{meta.tip}</div>
                </div>
                <button
                  type="button"
                  className="m2-action-btn ferry-go-btn"
                  disabled={isCurrent || !affordable}
                  onClick={() => {
                    onTravel(zId);
                    onClose();
                  }}
                >
                  {isCurrent
                    ? 'Buradasın'
                    : meta.travelCost === 0
                      ? 'Ücretsiz Git'
                      : `${meta.travelCost.toLocaleString('tr-TR')} Yang`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="yang-bar">
          <span>💰 Mevcut Yang:</span>
          <strong>{player.yang.toLocaleString('tr-TR')} Yang</strong>
        </div>
      </div>
    </div>
  );
}
