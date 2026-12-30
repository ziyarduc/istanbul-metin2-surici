import { SHOP_CATALOG } from '../core/upgrade';
import type { ConsumableType, HudSnapshot } from '../types/game';

interface ShopModalProps {
  snapshot: HudSnapshot;
  onClose: () => void;
  onBuy: (type: ConsumableType) => void;
}

export function ShopModal({ snapshot, onClose, onBuy }: ShopModalProps) {
  const { player, consumableCounts } = snapshot;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="m2-panel modal-window shop-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🏪 Köşe Bakkalı — Hacı Memiş</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="shop-list">
          {SHOP_CATALOG.filter((item) => item.category !== 'fisherman').map((item) => {
            const affordable = player.yang >= item.price;
            return (
              <div key={item.consumableType} className="shop-row">
                <div className="shop-icon">{item.icon}</div>
                <div className="shop-info">
                  <strong>
                    {item.name} <small>x{item.quantity}</small>
                  </strong>
                  <div className="shop-desc">{item.description}</div>
                  <div className="shop-owned">Çantada: {consumableCounts[item.consumableType]}</div>
                </div>
                <button
                  type="button"
                  className="m2-action-btn buy-btn"
                  disabled={!affordable}
                  onClick={() => onBuy(item.consumableType)}
                >
                  {item.price.toLocaleString('tr-TR')} Yang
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
