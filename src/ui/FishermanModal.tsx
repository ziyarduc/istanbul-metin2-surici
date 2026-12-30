import { SHOP_CATALOG } from '../core/upgrade';
import type { ConsumableType, HudSnapshot } from '../types/game';

interface FishermanModalProps {
  snapshot: HudSnapshot;
  onClose: () => void;
  onBuy: (type: ConsumableType) => void;
  onToggleFishing: () => void;
}

export function FishermanModal({
  snapshot,
  onClose,
  onBuy,
  onToggleFishing,
}: FishermanModalProps) {
  const { player, consumableCounts, fishing } = snapshot;
  const fishItems = SHOP_CATALOG.filter((item) => item.category === 'fisherman');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="m2-panel modal-window shop-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🎣 Boğaz Balıkçısı — Reis Kaptan</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="fish-guide">
          İskele veya su kenarındayken <strong>F5</strong> (veya envanterden Oltaya tıkla) ile balıkçılık modunu aç. <strong>Space</strong> ile oltayı at; baş üstünde balık balonu çıkınca <strong>Space</strong> basarak çek!
          <div className="fish-drops">
            <span>🐟 İstavrit (+%15 Hız, 5dk)</span>
            <span>🐠 Lüfer (+%15 ASPD, 5dk)</span>
            <span>🦪 İstiridye (Beyaz/Mavi/Kırmızı İnci)</span>
          </div>
        </div>

        <div className="shop-list">
          {fishItems.map((item) => {
            const affordable = player.yang >= item.price;
            return (
              <div key={item.consumableType} className="shop-row">
                <div className="shop-icon">{item.icon}</div>
                <div className="shop-info">
                  <strong>
                    {item.name} <small>x{item.quantity}</small>
                  </strong>
                  <div className="shop-desc">{item.description}</div>
                  <div className="shop-owned">Çantada: {consumableCounts[item.consumableType] ?? 0}</div>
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

        <div className="smith-footer">
          <span>💰 Yang: <strong>{player.yang.toLocaleString('tr-TR')}</strong></span>
          <button
            type="button"
            className="m2-action-btn mount-btn"
            onClick={() => {
              onToggleFishing();
              onClose();
            }}
          >
            {fishing?.active ? '🛑 Balıkçılığı Kapat' : '🎣 Balık Tut (F5)'}
          </button>
        </div>
      </div>
    </div>
  );
}
