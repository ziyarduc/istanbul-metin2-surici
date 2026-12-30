import {
  formatSkillLevel,
  getAlignmentInfo,
  getSkillMultiplier,
  getSkillRankTier,
} from '../core/skillProgression';
import type { HudSnapshot, SkillId } from '../types/game';

interface SkillsModalProps {
  snapshot: HudSnapshot;
  onClose: () => void;
  onSpendPoint: (skillId: SkillId) => void;
  onReadSoulStone: (skillId: SkillId) => void;
}

const TIER_LABELS: Record<string, string> = {
  normal: 'Normal',
  master: 'Master',
  grand: 'Grand Master',
  perfect: 'Perfect Master',
};

export function SkillsModal({
  snapshot,
  onClose,
  onSpendPoint,
  onReadSoulStone,
}: SkillsModalProps) {
  const { player, activeSkills, consumableCounts } = snapshot;
  const skillPoints = player.skillPoints ?? 0;
  const soulStoneCount = consumableCounts.soul_stone ?? 0;
  const alignment = player.alignment ?? 0;
  const alignInfo = snapshot.alignmentInfo ?? getAlignmentInfo(alignment);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="m2-panel modal-window skills-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>📖 Beceriler &amp; Derece (K)</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="skills-top-bar">
          <div className="skills-align-box">
            <span>Derece:</span>
            <strong style={{ color: alignInfo.color }}>{alignInfo.rank}</strong>
            <small>
              ({alignment >= 0 ? `+${alignment}` : alignment})
              {alignInfo.itemDropBonus > 0 && ` · +%${Math.round(alignInfo.itemDropBonus * 100)} Eşya Düşürme`}
            </small>
          </div>
          <div className="skills-points-box">
            <span>Beceri Puanı:</span>
            <strong className={skillPoints > 0 ? 'pts-avail' : ''}>{skillPoints}</strong>
          </div>
        </div>

        {player.hermitAdviceActive && (
          <div className="hermit-banner">
            🧘 Münzevi Tavsiyesi aktif! Sonraki Beceri Kitabı (BK) %100 başarılı olacak.
          </div>
        )}

        <div className="skills-list">
          {activeSkills.map((skill) => {
            const lvl = player.skillLevels?.[skill.id] ?? 1;
            const tier = getSkillRankTier(lvl);
            const mult = getSkillMultiplier(lvl);
            const canSpend = skillPoints > 0 && lvl < 18;
            const canSoulStone = lvl >= 28 && lvl < 38 && soulStoneCount > 0;
            const isMasterWaitingBk = lvl >= 18 && lvl < 28;
            const isGrandWaitingStone = lvl >= 28 && lvl < 38;

            return (
              <div key={skill.id} className={`skill-evo-row tier-${tier}`}>
                <div className="skill-evo-icon">
                  <span>{skill.icon ?? '✨'}</span>
                  <small className={`skill-rank-pill pill-${tier}`}>{formatSkillLevel(lvl)}</small>
                </div>

                <div className="skill-evo-info">
                  <div className="skill-evo-title">
                    <strong>
                      [{skill.key}] {skill.name}
                    </strong>
                    <span className={`skill-tier-label pill-${tier}`}>{TIER_LABELS[tier]}</span>
                  </div>
                  <div className="skill-evo-desc">{skill.description}</div>
                  <div className="skill-evo-meta">
                    <span>Hasar Çarpanı: <strong>×{mult.toFixed(2)}</strong></span>
                    <span>SP: {skill.spCost} · CD: {skill.cooldown}s</span>
                    {isMasterWaitingBk && <span className="evo-hint">📚 BK ile yükselt (Envanter)</span>}
                    {isGrandWaitingStone && (
                      <span className="evo-hint">🔮 Ruh Taşı ({soulStoneCount}) · -1000 Derece</span>
                    )}
                    {tier === 'perfect' && <span className="evo-hint-p">👑 Maksimum (P)</span>}
                  </div>
                </div>

                <div className="skill-evo-actions">
                  {lvl < 18 && (
                    <button
                      type="button"
                      className="m2-action-btn skill-plus-btn"
                      disabled={!canSpend}
                      onClick={() => onSpendPoint(skill.id)}
                      title="1 Beceri Puanı ver (Lv.17 -> M1)"
                    >
                      +
                    </button>
                  )}
                  {isGrandWaitingStone && (
                    <button
                      type="button"
                      className="m2-action-btn soul-stone-btn"
                      disabled={!canSoulStone}
                      onClick={() => onReadSoulStone(skill.id)}
                      title="Ruh Taşı oku (%40 başarı, -1000 Derece)"
                    >
                      🔮 Oku
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="skills-footer-note">
          <span>
            <strong>Evrim:</strong> Lv.1–17 (+Puan) → M1–M10 (BK %45) → G1–G10 (Ruh Taşı %40) → P (×2.65 + Bas SFX)
          </span>
          <span>Ruh Taşı: <strong>{soulStoneCount}</strong> adet</span>
        </div>
      </div>
    </div>
  );
}
