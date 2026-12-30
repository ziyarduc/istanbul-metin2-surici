import { useState } from 'react';
import {
  formatWeaponName,
  getRequiredPearlForTarget,
  getUpgradeCost,
  getUpgradeRate,
  getWeaponDamage,
  getWeaponGlowTier,
  type UpgradeResult,
} from '../core/upgrade';
import type { ConsumableType, HudSnapshot, WeaponItem } from '../types/game';

interface BlacksmithModalProps {
  snapshot: HudSnapshot;
  weapons: Array<{ weapon: WeaponItem; equipped: boolean }>;
  isCisternSmith?: boolean;
  onClose: () => void;
  onUpgrade: (
    weaponId: string,
    useBlessingScroll: boolean,
    isCisternSmith: boolean,
    usePearlBoost: boolean,
  ) => UpgradeResult | null;
  onDescendFloor6?: () => void;
}

const PEARL_LABELS: Partial<Record<ConsumableType, { icon: string; name: string }>> = {
  white_pearl: { icon: '⚪', name: 'Beyaz İnci' },
  blue_pearl: { icon: '🔵', name: 'Mavi İnci' },
  red_pearl: { icon: '🔴', name: 'Kırmızı İnci' },
};

export function BlacksmithModal({
  snapshot,
  weapons,
  isCisternSmith = false,
  onClose,
  onUpgrade,
  onDescendFloor6,
}: BlacksmithModalProps) {
  const [selectedId, setSelectedId] = useState<string>(snapshot.player.equippedWeapon.id);
  const [useBlessingScroll, setUseBlessingScroll] = useState<boolean>(false);
  const [usePearlBoost, setUsePearlBoost] = useState<boolean>(false);
  const [lastResult, setLastResult] = useState<UpgradeResult | null>(null);

  const selectedEntry = weapons.find((w) => w.weapon.id === selectedId) ?? weapons[0];
  const weapon = selectedEntry.weapon;
  const scrollCount = snapshot.consumableCounts.blessing_scroll;
  const isMax = weapon.plusLevel >= 9;
  const nextPlus = Math.min(9, weapon.plusLevel + 1);
  const requiredPearl = getRequiredPearlForTarget(nextPlus);
  const pearlMeta = requiredPearl ? PEARL_LABELS[requiredPearl] : null;
  const pearlCount = requiredPearl ? (snapshot.consumableCounts[requiredPearl] ?? 0) : 0;
  const effectivePearlBoost = Boolean(requiredPearl && usePearlBoost && pearlCount > 0);
  const bonusRate = (isCisternSmith ? 0.1 : 0) + (effectivePearlBoost ? 0.15 : 0);
  const ratePct = Math.round(getUpgradeRate(weapon.plusLevel, bonusRate) * 100);
  const cost = getUpgradeCost(weapon.plusLevel, isCisternSmith);
  const curDmg = getWeaponDamage(weapon.baseAtk, weapon.plusLevel);
  const nextDmg = getWeaponDamage(weapon.baseAtk, nextPlus);
  const willBreakRisk = nextPlus >= 4 && !useBlessingScroll;
  const cisternUsed = isCisternSmith && Boolean(snapshot.dungeon?.cisternSmithUsed);

  const handleForge = () => {
    const res = onUpgrade(weapon.id, useBlessingScroll, isCisternSmith, effectivePearlBoost);
    if (res) setLastResult(res);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="m2-panel modal-window smith-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>
            {isCisternSmith
              ? '⚒️ Sarnıç Usta Demircisi (Kat 6 — Ücretsiz +%10)'
              : '⚒️ Kapalıçarşı Demircisi — Usta Timur'}
          </h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>

        {isCisternSmith && (
          <div className="smith-cistern-banner">
            {cisternUsed
              ? 'Tek seferlik ücretsiz (+%10 şans) hakkını kullandın. Kat 7’ye inebilirsin!'
              : 'Sarnıç Usta Demircisi hediyesi: 0 Yang ve +%10 ekstra başarı şansı (tek seferlik)!'}
          </div>
        )}

        <div className="smith-weapons">
          {weapons.map(({ weapon: w, equipped }) => (
            <button
              key={w.id}
              type="button"
              className={`smith-wpn-tab ${w.id === weapon.id ? 'active' : ''}`}
              onClick={() => setSelectedId(w.id)}
            >
              <span>{w.icon} {formatWeaponName(w)}</span>
              {equipped && <small>(Kuşanılı)</small>}
            </button>
          ))}
        </div>

        <div className="smith-stage">
          <div className="smith-item-preview">
            <div className={`smith-orb glow-bg-${getWeaponGlowTier(weapon.plusLevel)}`}>
              {weapon.icon}
            </div>
            <div>
              <strong className={`glow-${getWeaponGlowTier(weapon.plusLevel)}`}>
                {formatWeaponName(weapon)}
              </strong>
              {weapon.isSpecialLv30 && (
                <div className="lv30-inline-stats">
                  <span className={(weapon.innateAvgDmg ?? 0) >= 0 ? 'lv30-pos' : 'lv30-neg'}>
                    Ort. Zarar: {(weapon.innateAvgDmg ?? 0) >= 0 ? '+' : ''}{weapon.innateAvgDmg ?? 0}%
                  </span>
                  {' · '}
                  <span className={(weapon.innateSkillDmg ?? 0) >= 0 ? 'lv30-pos' : 'lv30-neg'}>
                    Beceri: {(weapon.innateSkillDmg ?? 0) >= 0 ? '+' : ''}{weapon.innateSkillDmg ?? 0}%
                  </span>
                </div>
              )}
              <div className="smith-dmg-line">
                Hasar: <span>{curDmg}</span>
                {!isMax && (
                  <>
                    {' → '}
                    <strong className="dmg-up">{nextDmg} (+{nextDmg - curDmg})</strong>
                  </>
                )}
              </div>
              {!isMax && (
                <div className="smith-rate-line">
                  Başarı Şansı: <strong>%{ratePct}</strong>
                  {isCisternSmith ? ' (+%10 Sarnıç)' : ''}
                  {effectivePearlBoost ? ' (+%15 İnci)' : ''}
                  {' · '}Ücret: <strong>{isCisternSmith ? '0 Yang (Ücretsiz)' : `${cost.toLocaleString('tr-TR')} Yang`}</strong>
                </div>
              )}
              {!isMax && nextPlus >= 7 && (
                <div className="smith-glow-note">
                  {nextPlus === 7 && '✨ +7 Gümüş parlama açılır!'}
                  {nextPlus === 8 && '💧 +8 Mavi parlama açılır!'}
                  {nextPlus === 9 && '🔥 +9 Altın-Kızıl parlama açılır!'}
                </div>
              )}
            </div>
          </div>

          <label className="blessing-toggle">
            <input
              type="checkbox"
              checked={useBlessingScroll}
              disabled={scrollCount <= 0 || cisternUsed}
              onChange={(e) => setUseBlessingScroll(e.target.checked)}
            />
            <span>
              📜 Kutsama Kağıdı Kullan ({scrollCount} adet)
              <small>Başarısızlıkta eşya kırılmaz, yalnızca -1 seviye düşer.</small>
            </span>
          </label>

          {!isMax && requiredPearl && pearlMeta && (
            <label className="blessing-toggle pearl-toggle">
              <input
                type="checkbox"
                checked={effectivePearlBoost}
                disabled={pearlCount <= 0 || cisternUsed}
                onChange={(e) => setUsePearlBoost(e.target.checked)}
              />
              <span>
                {pearlMeta.icon} {pearlMeta.name} ile Güçlendir (+%15 Şans) ({pearlCount} adet)
                <small>İstiridyeden çıkan inciyi kullanarak +{nextPlus} başarı şansını artırır.</small>
              </span>
            </label>
          )}

          {willBreakRisk && !isMax && !cisternUsed && (
            <div className="smith-warning">
              ⚠️ +4 ve üzeri başarısız olursa silah <strong>kırılır</strong>! (Yedek yoksa +0 Paslı Bıçak verilir.)
            </div>
          )}

          {lastResult && (
            <div className={`smith-result ${lastResult.success ? 'res-ok' : lastResult.broken ? 'res-broken' : 'res-fail'}`}>
              {lastResult.message}
            </div>
          )}

          <div className="smith-footer">
            <span>Yang: <strong>{snapshot.player.yang.toLocaleString('tr-TR')}</strong></span>
            <div className="smith-footer-btns">
              {isCisternSmith && onDescendFloor6 && (
                <button
                  type="button"
                  className="m2-action-btn descend-btn"
                  onClick={() => {
                    onDescendFloor6();
                    onClose();
                  }}
                >
                  ⬇️ Kat 7&apos;ye İn
                </button>
              )}
              <button
                type="button"
                className="m2-action-btn forge-btn"
                disabled={isMax || cisternUsed || (!isCisternSmith && snapshot.player.yang < cost)}
                onClick={handleForge}
              >
                {cisternUsed ? 'Hak Kullanıldı' : isMax ? 'Maksimum (+9)' : `⚒️ +${nextPlus} Bas`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
