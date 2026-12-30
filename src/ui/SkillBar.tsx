import type { ConsumableType, HudSnapshot, SkillId } from '../types/game';

interface SkillBarProps {
  snapshot: HudSnapshot;
  onTriggerSkill: (id: SkillId) => void;
  onUseConsumable: (type: ConsumableType) => void;
  onPickupLoot: () => void;
  onToggleInventory: () => void;
  onToggleMount: () => void;
  onHorseCharge: () => void;
  onHorseStomp: () => void;
}

export function SkillBar({
  snapshot,
  onTriggerSkill,
  onUseConsumable,
  onPickupLoot,
  onToggleInventory,
  onToggleMount,
  onHorseCharge,
  onHorseStomp,
}: SkillBarProps) {
  const { player, stats, activeSkills, skillCooldowns, consumableCounts, playerEffects, horseCooldowns } = snapshot;
  const hpPct = Math.max(0, Math.min(100, (player.hp / Math.max(1, stats.maxHp)) * 100));
  const spPct = Math.max(0, Math.min(100, (player.sp / Math.max(1, stats.maxSp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (player.xp / Math.max(1, player.xpToNext)) * 100));
  const horseUnlocked = Boolean(player.horse?.unlocked);
  const isMounted = Boolean(player.horse?.mounted);
  const chargeCd = horseCooldowns?.charge ?? 0;
  const stompCd = horseCooldowns?.stomp ?? 0;

  return (
    <div className="skillbar-wrap">
      <div className="m2-panel skillbar">
        {/* HP Orb */}
        <div className="orb-wrap" title={`HP: ${Math.round(player.hp)} / ${stats.maxHp}`}>
          <div className="orb orb-hp">
            <div className="orb-fill orb-fill-hp" style={{ height: `${hpPct}%` }} />
            <div className="orb-gloss" />
            <div className="orb-text">
              <strong>{Math.round(player.hp)}</strong>
              <span>/{stats.maxHp}</span>
            </div>
          </div>
          <span className="orb-label">HP</span>
        </div>

        {/* Center slots */}
        <div className="skillbar-center">
          <div className="skillbar-slots">
            {/* Dynamic 4 Active Class Skills */}
            {activeSkills.map((skill) => {
              const cd = skillCooldowns[skill.id];
              const onCd = cd && cd.remaining > 0.05;
              const cdPct = onCd ? Math.min(100, (cd.remaining / cd.duration) * 100) : 0;
              const activeBuff = playerEffects.find((e) => e.type === skill.id);
              return (
                <button
                  key={skill.id}
                  type="button"
                  className={`slot-btn skill-btn ${activeBuff ? 'buff-active' : ''}`}
                  onClick={() => onTriggerSkill(skill.id)}
                  title={`${skill.name} (${skill.spCost} SP) — ${skill.description}`}
                >
                  <span className="slot-key">{skill.key}</span>
                  <span className="slot-icon">{skill.icon ?? '✨'}</span>
                  <span className="slot-name">{skill.name.split(' ')[0]}</span>
                  {onCd && (
                    <div className="slot-cd" style={{ height: `${cdPct}%` }}>
                      <span>{cd.remaining.toFixed(1)}</span>
                    </div>
                  )}
                  {activeBuff && (
                    <span className="slot-buff-timer">{Math.ceil(activeBuff.remaining)}s</span>
                  )}
                </button>
              );
            })}

            {isMounted && (
              <>
                <button
                  type="button"
                  className="slot-btn horse-skill-btn"
                  onClick={onHorseCharge}
                  title="At Üstü Vuruş: 8m ileri yarar ve 1.5s sersemletir (CD 10s)"
                >
                  <span className="slot-key">5</span>
                  <span className="slot-icon">🐎</span>
                  <span className="slot-name">Vuruş</span>
                  {chargeCd > 0.05 && (
                    <div className="slot-cd" style={{ height: `${Math.min(100, (chargeCd / 10) * 100)}%` }}>
                      <span>{chargeCd.toFixed(1)}</span>
                    </div>
                  )}
                </button>
                <button
                  type="button"
                  className="slot-btn horse-skill-btn"
                  onClick={onHorseStomp}
                  title="Güç Dalgası: Şaha kalkar, 5m çevreyi savurur (CD 14s)"
                >
                  <span className="slot-key">6</span>
                  <span className="slot-icon">💥</span>
                  <span className="slot-name">Dalga</span>
                  {stompCd > 0.05 && (
                    <div className="slot-cd" style={{ height: `${Math.min(100, (stompCd / 14) * 100)}%` }}>
                      <span>{stompCd.toFixed(1)}</span>
                    </div>
                  )}
                </button>
              </>
            )}

            <div className="slot-divider" />

            <button
              type="button"
              className="slot-btn"
              onClick={() => onUseConsumable('tea')}
              title="Demli Çay: +%30 HP yeniler"
            >
              <span className="slot-key">Q</span>
              <span className="slot-icon">🍵</span>
              <span className="slot-count">{consumableCounts.tea}</span>
            </button>
            <button
              type="button"
              className="slot-btn"
              onClick={() => onUseConsumable('coffee')}
              title="Türk Kahvesi: +%35 SP yeniler"
            >
              <span className="slot-key">F</span>
              <span className="slot-icon">☕</span>
              <span className="slot-count">{consumableCounts.coffee}</span>
            </button>
            <button
              type="button"
              className="slot-btn"
              onClick={() => onUseConsumable('simit')}
              title="Martı Simidi (Cesaret Pelerini): 28m mobları çeker"
            >
              <span className="slot-key">R</span>
              <span className="slot-icon">🥯</span>
              <span className="slot-count">{consumableCounts.simit}</span>
            </button>
            <button
              type="button"
              className="slot-btn"
              onClick={onPickupLoot}
              title="Yakındaki Yang, eşya ve sandıkları topla (Z)"
            >
              <span className="slot-key">Z</span>
              <span className="slot-icon">💰</span>
              <span className="slot-name">Topla</span>
            </button>

            <div className="slot-divider" />

            <button
              type="button"
              className={`slot-btn mount-slot-btn ${isMounted ? 'buff-active' : ''}`}
              onClick={onToggleMount}
              title={horseUnlocked ? 'Ata Bin / İn (H)' : 'Seyis’ten Zırhlı At açmalısın!'}
            >
              <span className="slot-key">H</span>
              <span className="slot-icon">{horseUnlocked ? '🐴' : '🔒'}</span>
              <span className="slot-name">{isMounted ? 'İn' : 'At'}</span>
            </button>

            <button
              type="button"
              className="slot-btn inv-btn"
              onClick={onToggleInventory}
              title="Envanter & Efsun (I)"
            >
              <span className="slot-key">I</span>
              <span className="slot-icon">🎒</span>
              <span className="slot-name">Çanta</span>
            </button>
          </div>

          <div className="xp-bar-wrap" title={`XP: ${player.xp} / ${player.xpToNext} (%${xpPct.toFixed(1)})`}>
            <div className="xp-track">
              <div className="xp-fill" style={{ width: `${xpPct}%` }} />
              <div className="xp-segments">
                <span />
                <span />
                <span />
                <span />
              </div>
            </div>
            <span className="xp-text">
              Lv.{player.level} · %{xpPct.toFixed(1)} XP
            </span>
          </div>
        </div>

        {/* SP Orb */}
        <div className="orb-wrap" title={`SP: ${Math.round(player.sp)} / ${stats.maxSp}`}>
          <div className="orb orb-sp">
            <div className="orb-fill orb-fill-sp" style={{ height: `${spPct}%` }} />
            <div className="orb-gloss" />
            <div className="orb-text">
              <strong>{Math.round(player.sp)}</strong>
              <span>/{stats.maxSp}</span>
            </div>
          </div>
          <span className="orb-label">SP</span>
        </div>
      </div>
    </div>
  );
}
