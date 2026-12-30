import { useState } from 'react';
import { calculateFairPrice } from '../core/marketSystem';
import { formatWeaponName } from '../core/upgrade';
import type { HudSnapshot, InventoryItem } from '../types/game';

interface PlayerStallModalProps {
  snapshot: HudSnapshot;
  onClose: () => void;
  onOpenStall: (title: string, draft: Array<{ invIndex: number; price: number }>) => boolean;
  onCloseStall: () => void;
  onToggleSpeed: () => void;
}

function itemLabel(item: InventoryItem): string {
  return item.kind === 'weapon' ? formatWeaponName(item) : item.name;
}

export function PlayerStallModal({
  snapshot,
  onClose,
  onOpenStall,
  onCloseStall,
  onToggleSpeed,
}: PlayerStallModalProps) {
  const stall = snapshot.playerStall;
  const [title, setTitle] = useState(stall?.title || 'Suriçi Ucuz Pazar');
  const [draft, setDraft] = useState<Array<{ invIndex: number; price: number }>>([]);
  const [draftPrices, setDraftPrices] = useState<Record<number, number>>({});

  const bundleCount = snapshot.consumableCounts.market_bundle ?? 0;
  const canOpenHere = snapshot.zone === 'surici' && snapshot.inSafeZone;

  const toggleDraftItem = (invIndex: number, item: InventoryItem) => {
    const exists = draft.some((d) => d.invIndex === invIndex);
    if (exists) {
      setDraft((prev) => prev.filter((d) => d.invIndex !== invIndex));
    } else if (draft.length < 32) {
      const fair = draftPrices[invIndex] ?? calculateFairPrice(item);
      setDraftPrices((p) => ({ ...p, [invIndex]: fair }));
      setDraft((prev) => [...prev, { invIndex, price: fair }]);
    }
  };

  const updatePrice = (invIndex: number, value: number) => {
    const safe = Math.max(50, Math.floor(Number.isFinite(value) ? value : 50));
    setDraftPrices((p) => ({ ...p, [invIndex]: safe }));
    setDraft((prev) => prev.map((d) => (d.invIndex === invIndex ? { ...d, price: safe } : d)));
  };

  if (stall?.active) {
    const soldCount = stall.listings.filter((l) => l.sold).length;
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="m2-panel modal-window stall-window" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3>🧺 Tezgâh Açık: {stall.title}</h3>
            <button type="button" className="modal-close" onClick={onClose}>✕</button>
          </div>

          <div className="stall-live-bar">
            <span>Satılan: <strong>{soldCount} / {stall.listings.length}</strong></span>
            <span>Kazanç: <strong className="yang-txt">{stall.earnedYang.toLocaleString('tr-TR')} Yang</strong></span>
            <button
              type="button"
              className={`m2-action-btn ${stall.speedMultiplier === 5 ? 'speed-active-btn' : ''}`}
              onClick={onToggleSpeed}
            >
              ⚡ Pazar Hızlandır ({stall.speedMultiplier}x)
            </button>
          </div>

          {stall.lastBubble && (
            <div className="stall-haggle-box">
              💬 <strong>{stall.lastBubble.speaker}:</strong> &ldquo;{stall.lastBubble.text}&rdquo;
            </div>
          )}

          <div className="stall-grid">
            {Array.from({ length: 32 }).map((_, slotIdx) => {
              const l = stall.listings[slotIdx];
              return (
                <div
                  key={slotIdx}
                  className={`stall-cell ${l ? (l.sold ? 'cell-sold' : 'cell-listed') : ''}`}
                  title={l ? `${itemLabel(l.item)} — ${l.price.toLocaleString('tr-TR')} Yang` : 'Boş'}
                >
                  {l && (
                    <>
                      <span className="stall-cell-icon">{l.item.icon}</span>
                      <span className="stall-cell-price">
                        {l.sold ? 'SATILDI' : `${Math.round(l.price / 100) / 10}k`}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          <div className="smith-footer">
            <span>Satılmayan eşyalar kapatınca envantere döner.</span>
            <button
              type="button"
              className="m2-action-btn death-here-btn"
              onClick={() => {
                onCloseStall();
                onClose();
              }}
            >
              🛑 Pazarı Kapat
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="m2-panel modal-window stall-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🧺 Kapalıçarşı Pazar Tezgâhı Kur</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>

        {!canOpenHere && (
          <div className="smith-warning">
            ⚠️ Pazar yalnızca <strong>Suriçi Güvenli Bölgesi</strong> içinde kurulabilir!
          </div>
        )}

        <label className="stall-title-input">
          <span>Tezgâh Başlığı:</span>
          <input
            type="text"
            maxLength={32}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Suriçi Ucuz Pazar"
          />
        </label>

        <div className="stall-setup-split">
          <div className="stall-inv-pick">
            <div className="eq-title">Envanterden Eşya Seç (Bohça: {bundleCount})</div>
            <div className="stall-pick-list">
              {snapshot.player.inventory.map((it, idx) => {
                if (!it) return null;
                if (it.kind === 'consumable' && it.consumableType === 'market_bundle') return null;
                const selected = draft.some((d) => d.invIndex === idx);
                const fair = calculateFairPrice(it);
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`stall-pick-row ${selected ? 'picked' : ''}`}
                    onClick={() => toggleDraftItem(idx, it)}
                  >
                    <span>{it.icon} {itemLabel(it)}</span>
                    <small>Piyasa: {fair.toLocaleString('tr-TR')}</small>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="stall-draft-col">
            <div className="eq-title">Tezgâh Listesi ({draft.length}/32)</div>
            <div className="stall-draft-list">
              {draft.length === 0 ? (
                <div className="stall-empty-hint">Soldan eşya seçip fiyat belirle...</div>
              ) : (
                draft.map((d) => {
                  const it = snapshot.player.inventory[d.invIndex];
                  if (!it) return null;
                  const fair = calculateFairPrice(it);
                  const ratio = d.price / Math.max(50, fair);
                  return (
                    <div key={d.invIndex} className="stall-draft-row">
                      <span>{it.icon} {itemLabel(it)}</span>
                      <input
                        type="number"
                        min={50}
                        step={50}
                        value={d.price}
                        onChange={(e) => updatePrice(d.invIndex, Number(e.target.value))}
                      />
                      <small className={ratio > 1.45 ? 'price-high' : ratio <= 1.15 ? 'price-good' : ''}>
                        {ratio > 1.45 ? 'Pahalı!' : ratio <= 1.15 ? 'Adil' : 'Orta'}
                      </small>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="smith-footer">
          <span>Köşe Bakkalı’nda Kapalıçarşı Bohçası: 500 Yang</span>
          <button
            type="button"
            className="m2-action-btn forge-btn"
            disabled={!canOpenHere || bundleCount <= 0 || draft.length === 0}
            onClick={() => {
              onOpenStall(title, draft);
            }}
          >
            🏪 Pazarı Kur
          </button>
        </div>
      </div>
    </div>
  );
}
