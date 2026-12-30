import { formatWeaponName } from '../core/upgrade';
import type { AiStallState, HudSnapshot } from '../types/game';

interface AiStallModalProps {
  stall: AiStallState;
  snapshot: HudSnapshot;
  onClose: () => void;
  onBuy: (stallId: AiStallState['id'], listingId: string) => void;
}

export function AiStallModal({ stall, snapshot, onClose, onBuy }: AiStallModalProps) {
  const { player } = snapshot;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="m2-panel modal-window shop-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🏪 {stall.title}</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="shop-list">
          {stall.listings.map((l) => {
            const it = l.item;
            const affordable = player.yang >= l.price;
            const isLv30 = it.kind === 'weapon' && it.isSpecialLv30;
            return (
              <div key={l.id} className={`shop-row ${l.sold ? 'ai-listing-sold' : ''}`}>
                <div className="shop-icon">{it.icon}</div>
                <div className="shop-info">
                  <strong>
                    {it.kind === 'weapon' ? formatWeaponName(it) : it.name}
                    {it.kind === 'consumable' && it.count > 1 && <small> x{it.count}</small>}
                  </strong>
                  {isLv30 && (
                    <div className="lv30-inline-stats">
                      <span className={(it.innateAvgDmg ?? 0) >= 0 ? 'lv30-pos' : 'lv30-neg'}>
                        Ort. Zarar: {(it.innateAvgDmg ?? 0) >= 0 ? '+' : ''}{it.innateAvgDmg ?? 0}%
                      </span>
                      {' · '}
                      <span className={(it.innateSkillDmg ?? 0) >= 0 ? 'lv30-pos' : 'lv30-neg'}>
                        Beceri: {(it.innateSkillDmg ?? 0) >= 0 ? '+' : ''}{it.innateSkillDmg ?? 0}%
                      </span>
                    </div>
                  )}
                  <div className="shop-desc">
                    {it.kind === 'weapon'
                      ? `Taban ATK: ${it.baseAtk} · MAG: ${it.baseMag ?? 12}`
                      : it.kind === 'armor'
                        ? `DEF +${it.baseDef} · HP +${it.bonusHp}`
                        : it.kind === 'skill_book'
                          ? 'Master (M1–M10) beceri geliştirme kitabı'
                          : it.description}
                  </div>
                </div>
                <button
                  type="button"
                  className="m2-action-btn buy-btn"
                  disabled={Boolean(l.sold) || !affordable}
                  onClick={() => onBuy(stall.id, l.id)}
                >
                  {l.sold ? 'Satıldı' : `${l.price.toLocaleString('tr-TR')} Yang`}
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
