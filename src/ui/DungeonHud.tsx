import type { DungeonSnapshot, TargetInfo } from '../types/game';

interface DungeonHudProps {
  dungeon: DungeonSnapshot;
  bossTarget: TargetInfo | null;
  onExit: () => void;
  onDescendFloor6: () => void;
  onSkipFloor?: () => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function DungeonHud({
  dungeon,
  bossTarget,
  onExit,
  onDescendFloor6,
  onSkipFloor,
}: DungeonHudProps) {
  return (
    <>
      <div className="m2-panel dungeon-hud">
        <div className="dungeon-hud-top">
          <span className="dungeon-floor-badge">
            Kat {dungeon.floor} / {dungeon.maxFloors}
          </span>
          <strong className="dungeon-floor-name">{dungeon.floorName}</strong>
          {dungeon.timeRemaining !== null && (
            <span className={`dungeon-timer ${dungeon.timeRemaining < 60 ? 'timer-low' : ''}`}>
              ⏱️ {formatTime(dungeon.timeRemaining)}
            </span>
          )}
          <div className="dungeon-hud-btns">
            {import.meta.env.DEV && onSkipFloor && dungeon.floor < dungeon.maxFloors && (
              <button
                type="button"
                className="m2-btn-sm dev-skip-btn"
                onClick={onSkipFloor}
                title="Geliştirici kısayolu: Sonraki kata atla (F9)"
              >
                DEV F9: Sonraki Kat
              </button>
            )}
            <button type="button" className="m2-btn-sm dungeon-exit-btn" onClick={onExit}>
              Sarnıçtan Çık
            </button>
          </div>
        </div>
        <div className="dungeon-objective">{dungeon.objectiveText}</div>
        {dungeon.hintText && <div className="dungeon-hint">💡 {dungeon.hintText}</div>}
        {dungeon.floor === 6 && dungeon.cisternSmithSpawned && (
          <div className="dungeon-smith-cta">
            <button type="button" className="m2-action-btn" onClick={onDescendFloor6}>
              ⬇️ Kat 7&apos;ye İn (Çatlak Dehliz)
            </button>
          </div>
        )}
      </div>

      {/* Floor 9 Final Boss HP Bar */}
      {bossTarget && (
        <div className="m2-panel boss-bar">
          <div className="boss-bar-header">
            <span>🐍 {bossTarget.name}</span>
            <span>Lv.{bossTarget.level}</span>
          </div>
          <div className="boss-hp-track">
            <div
              className="boss-hp-fill"
              style={{ width: `${Math.max(0, Math.min(100, (bossTarget.hp / bossTarget.maxHp) * 100))}%` }}
            />
            <span className="target-hp-text">
              {Math.max(0, Math.round(bossTarget.hp))} / {bossTarget.maxHp}
            </span>
          </div>
        </div>
      )}

      {/* 2s Floor Transition Fade Banner */}
      {dungeon.transitionTimer > 0 && dungeon.transitionBanner && (
        <div className="dungeon-transition-fade">
          <div className="transition-text">{dungeon.transitionBanner}</div>
        </div>
      )}

      {/* Failure Modal */}
      {dungeon.failed && (
        <div className="modal-backdrop">
          <div className="m2-panel modal-window victory-card">
            <h2 className="fail-title">Zindan Başarısız</h2>
            <p>Süre doldu. Suriçi Meydanına dönüp tekrar deneyebilirsin.</p>
            <button type="button" className="m2-action-btn" onClick={onExit}>
              Suriçi&apos;ne Dön
            </button>
          </div>
        </div>
      )}

      {/* Floor 9 Victory Reward Modal */}
      {dungeon.victory && dungeon.victoryReward && (
        <div className="modal-backdrop">
          <div className="m2-panel modal-window victory-card">
            <h2 className="victory-title">🏆 Ters Medusa Yenildi!</h2>
            <p>Yerebatan Sarnıcı’nın 9. katını fethettin! Medusa Sandığı ödüllerin:</p>
            <ul className="reward-list">
              <li>⚔️ <strong>+{dungeon.victoryReward.weaponPlus} {dungeon.victoryReward.weaponName}</strong></li>
              <li>📜 <strong>{dungeon.victoryReward.blessingCount}x Kutsama Kağıdı</strong></li>
              <li>✨ <strong>{dungeon.victoryReward.efsunCount}x Efsun Nesnesi</strong></li>
              <li>🪙 <strong>{dungeon.victoryReward.yang.toLocaleString('tr-TR')} Yang</strong></li>
            </ul>
            <button type="button" className="m2-action-btn enter-btn" onClick={onExit}>
              Suriçi Meydanına Dön
            </button>
          </div>
        </div>
      )}
    </>
  );
}
