import { BIOLOGIST_STAGES, getBiologistPermanentBonuses } from '../core/biologist';
import type { HudSnapshot } from '../types/game';

interface ArchaeologistModalProps {
  snapshot: HudSnapshot;
  onClose: () => void;
  onDeliver: () => void;
}

export function ArchaeologistModal({
  snapshot,
  onClose,
  onDeliver,
}: ArchaeologistModalProps) {
  const { player, consumableCounts } = snapshot;
  const stageIdx = player.biologistStage ?? 0;
  const delivered = player.biologistDelivered ?? 0;
  const elixirActive = Boolean(player.archaeologistElixirActive);
  const currentStage = BIOLOGIST_STAGES[stageIdx];
  const ownedCurrent = currentStage ? (consumableCounts[currentStage.itemType] ?? 0) : 0;
  const earned = getBiologistPermanentBonuses(stageIdx);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="m2-panel modal-window arch-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🏺 Suriçi Arkeoloğu — Kalıcı Araştırmalar</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>

        {elixirActive && (
          <div className="hermit-banner">
            🧪 Arkeolog İksiri aktif! Sonraki örnek teslimi %100 kabul edilir.
          </div>
        )}

        <div className="arch-stages">
          {BIOLOGIST_STAGES.map((st) => {
            const done = stageIdx > st.stage;
            const active = stageIdx === st.stage;
            const owned = consumableCounts[st.itemType] ?? 0;

            return (
              <div
                key={st.stage}
                className={`arch-stage-row ${done ? 'st-done' : active ? 'st-active' : 'st-locked'}`}
              >
                <div className="arch-stage-badge">
                  {done ? '✅' : active ? '🔎' : '🔒'}
                </div>
                <div className="arch-stage-info">
                  <strong>
                    {st.stage + 1}. {st.title}
                  </strong>
                  <div className="arch-stage-sub">
                    Kaynak: {st.sourceLabel} · Ödül: <em>{st.rewardLabel}</em>
                  </div>
                  <div className="arch-stage-progress">
                    {done
                      ? `Tamamlandı (${st.requiredCount}/${st.requiredCount})`
                      : active
                        ? `Teslim: ${delivered}/${st.requiredCount} · Çantada ${st.itemName}: ${owned}`
                        : `Önceki aşamayı tamamla (${st.requiredCount}x ${st.itemName})`}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="arch-bonus-summary">
          <strong>Kazanılan Kalıcı Bonuslar:</strong>
          <span>
            Hız +%{Math.round(earned.moveSpeedBonus * 100)} · ASPD +%{Math.round(earned.attackSpeedBonus * 100)} · DEF +{earned.defBonus} · ATK +{earned.atkBonus} · MAG +{earned.magBonus}
          </span>
        </div>

        <div className="smith-footer">
          <span className="arch-rate-note">
            Kabul Şansı: <strong>{elixirActive ? '%100 (İksir)' : '%70'}</strong>
          </span>
          <div className="smith-footer-btns">
            {currentStage ? (
              <button
                type="button"
                className="m2-action-btn forge-btn"
                disabled={ownedCurrent <= 0}
                onClick={onDeliver}
              >
                🏺 {currentStage.itemName} Teslim Et ({ownedCurrent})
              </button>
            ) : (
              <span className="arch-complete-tag">👑 Tüm Araştırmalar Tamamlandı!</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
