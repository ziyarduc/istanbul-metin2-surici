import { useState } from 'react';
import { ensureSockets, formatSocketLabel } from '../core/sockets';
import { formatWeaponName, getWeaponDamage, getWeaponGlowTier, getWeaponMag } from '../core/upgrade';
import type { HudSnapshot, WeaponItem } from '../types/game';

interface InventoryModalProps {
  snapshot: HudSnapshot;
  onClose: () => void;
  onEquipSlot: (slotIndex: number) => void;
  onRerollEfsun: (weaponId: string) => void;
  onInsertStone: (stoneSlotIndex: number, target: 'weapon' | 'armor') => void;
  onCleanSockets: (target: 'weapon' | 'armor') => void;
}

export function InventoryModal({
  snapshot,
  onClose,
  onEquipSlot,
  onRerollEfsun,
  onInsertStone,
  onCleanSockets,
}: InventoryModalProps) {
  const { player, stats, consumableCounts } = snapshot;
  const [dragKind, setDragKind] = useState<'none' | 'efsun' | 'stone_weapon' | 'stone_armor'>('none');

  const weaponSockets = ensureSockets(player.equippedWeapon);
  const armorSockets = ensureSockets(player.equippedArmor);
  const weaponHasBroken = weaponSockets.some((s) => s.status === 'broken');
  const armorHasBroken = armorSockets.some((s) => s.status === 'broken');
  const stoneArtCount = consumableCounts.stone_art_book ?? 0;

  const glowLabel = (weapon: WeaponItem) => {
    const tier = getWeaponGlowTier(weapon.plusLevel);
    if (tier === 'gold-crimson') return 'Altın-Kızıl';
    if (tier === 'blue') return 'Mavi';
    if (tier === 'silver') return 'Gümüş';
    return 'Yok';
  };

  const handleDropOnEquippedWeapon = (e: React.DragEvent) => {
    e.preventDefault();
    const payload = e.dataTransfer.getData('text/plain');
    if (payload === 'efsun') {
      onRerollEfsun(player.equippedWeapon.id);
    } else if (payload.startsWith('stone_weapon:')) {
      const idx = Number(payload.split(':')[1]);
      if (Number.isInteger(idx)) onInsertStone(idx, 'weapon');
    }
    setDragKind('none');
  };

  const handleDropOnEquippedArmor = (e: React.DragEvent) => {
    e.preventDefault();
    const payload = e.dataTransfer.getData('text/plain');
    if (payload.startsWith('stone_armor:')) {
      const idx = Number(payload.split(':')[1]);
      if (Number.isInteger(idx)) onInsertStone(idx, 'armor');
    }
    setDragKind('none');
  };

  const handleDropOnSlot = (e: React.DragEvent, weapon: WeaponItem) => {
    e.preventDefault();
    if (e.dataTransfer.getData('text/plain') === 'efsun') {
      onRerollEfsun(weapon.id);
    }
    setDragKind('none');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="m2-panel modal-window inv-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🎒 Envanter &amp; Karakter İstatistikleri</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="inv-layout">
          <div className="inv-left">
            <div
              className={`equipped-card ${dragKind === 'efsun' || dragKind === 'stone_weapon' ? 'drop-highlight' : ''}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDropOnEquippedWeapon}
            >
              <div className="eq-title">Kuşanılan Silah</div>
              <div className="eq-row">
                <span className="eq-icon">{player.equippedWeapon.icon}</span>
                <div>
                  <strong className={`glow-${getWeaponGlowTier(player.equippedWeapon.plusLevel)}`}>
                    {formatWeaponName(player.equippedWeapon)}
                  </strong>
                  <div className="eq-sub">
                    ATK: {getWeaponDamage(player.equippedWeapon.baseAtk, player.equippedWeapon.plusLevel)} · MAG: {getWeaponMag(player.equippedWeapon.baseMag ?? 12, player.equippedWeapon.plusLevel)} · Parlama: {glowLabel(player.equippedWeapon)}
                  </div>
                </div>
              </div>
              {player.equippedWeapon.isSpecialLv30 && (
                <div className="lv30-card-banner">
                  <div className={(player.equippedWeapon.innateAvgDmg ?? 0) >= 0 ? 'lv30-pos' : 'lv30-neg'}>
                    ★ Ortalama Zarar: {(player.equippedWeapon.innateAvgDmg ?? 0) >= 0 ? '+' : ''}
                    {player.equippedWeapon.innateAvgDmg ?? 0}%
                  </div>
                  <div className={(player.equippedWeapon.innateSkillDmg ?? 0) >= 0 ? 'lv30-pos' : 'lv30-neg'}>
                    ★ Beceri Hasarı: {(player.equippedWeapon.innateSkillDmg ?? 0) >= 0 ? '+' : ''}
                    {player.equippedWeapon.innateSkillDmg ?? 0}%
                  </div>
                </div>
              )}
              <div className="bonus-list">
                <span>• Ort. Zarar: +%{Math.round(player.equippedWeapon.bonuses.avgDamage * 100)}</span>
                <span>• Kritik: +%{Math.round(player.equippedWeapon.bonuses.critChance * 100)}</span>
                <span>• Max HP: +{player.equippedWeapon.bonuses.maxHp}</span>
                <span>• Saldırı Hızı: +%{Math.round(player.equippedWeapon.bonuses.attackSpeed * 100)}</span>
                <span>• Efsun_Bec: +%{Math.round((player.equippedWeapon.bonuses.skillDamage ?? 0) * 100)}</span>
              </div>
              <div className="socket-list">
                {weaponSockets.map((sock, i) => (
                  <div key={i} className={`socket-pill sock-${sock.status}`}>
                    {sock.status === 'empty' ? '○' : sock.status === 'broken' ? '✖' : '◆'} {formatSocketLabel(sock)}
                  </div>
                ))}
              </div>
              <div className="eq-btn-row">
                <button
                  type="button"
                  className="m2-action-btn efsun-btn"
                  disabled={consumableCounts.efsun <= 0}
                  onClick={() => onRerollEfsun(player.equippedWeapon.id)}
                >
                  ✨ Efsunla ({consumableCounts.efsun})
                </button>
                {weaponHasBroken && (
                  <button
                    type="button"
                    className="m2-action-btn clean-sock-btn"
                    disabled={stoneArtCount <= 0}
                    onClick={() => onCleanSockets('weapon')}
                    title="Taş Sanatı Kitabı ile kırık taşları temizler"
                  >
                    🧹 Taş Sanatı ({stoneArtCount})
                  </button>
                )}
              </div>
            </div>

            <div
              className={`equipped-card ${dragKind === 'stone_armor' ? 'drop-highlight' : ''}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDropOnEquippedArmor}
            >
              <div className="eq-title">Kuşanılan Zırh</div>
              <div className="eq-row">
                <span className="eq-icon">{player.equippedArmor.icon}</span>
                <div>
                  <strong>{player.equippedArmor.name}</strong>
                  <div className="eq-sub">
                    DEF +{player.equippedArmor.baseDef} · HP +{player.equippedArmor.bonusHp}
                  </div>
                </div>
              </div>
              <div className="socket-list">
                {armorSockets.map((sock, i) => (
                  <div key={i} className={`socket-pill sock-${sock.status}`}>
                    {sock.status === 'empty' ? '○' : sock.status === 'broken' ? '✖' : '◆'} {formatSocketLabel(sock)}
                  </div>
                ))}
              </div>
              {armorHasBroken && (
                <button
                  type="button"
                  className="m2-action-btn clean-sock-btn"
                  disabled={stoneArtCount <= 0}
                  onClick={() => onCleanSockets('armor')}
                >
                  🧹 Taş Sanatı ({stoneArtCount})
                </button>
              )}
            </div>

            <div className="stats-box">
              <div><span>HP:</span><strong>{Math.round(player.hp)} / {stats.maxHp}</strong></div>
              <div><span>SP:</span><strong>{Math.round(player.sp)} / {stats.maxSp}</strong></div>
              <div><span>ATK:</span><strong>{stats.atk}</strong></div>
              <div><span>MAG:</span><strong>{stats.mag}</strong></div>
              <div><span>DEF:</span><strong>{stats.def}</strong></div>
              <div><span>Kritik:</span><strong>%{Math.round(stats.critChance * 100)}</strong></div>
              <div><span>Delici:</span><strong>%{Math.round((stats.pierceChance ?? 0) * 100)}</strong></div>
              <div><span>Canavar:</span><strong>+%{Math.round((stats.monsterDmgBonus ?? 0) * 100)}</strong></div>
              <div><span>Hız:</span><strong>%{Math.round((stats.moveSpeed ?? 1) * 100)}</strong></div>
              <div><span>ASPD:</span><strong>{stats.attackSpeed.toFixed(2)}x</strong></div>
              <div><span>Ort. Zarar:</span><strong>+%{Math.round(stats.avgDmgBonus * 100)}</strong></div>
              <div><span>Mob / Metin:</span><strong>{snapshot.kills} / {snapshot.metinsDestroyed}</strong></div>
            </div>
          </div>

          <div className="inv-right">
            <div className="inv-hint">
              Tıkla: Kuşan / Kullan / Taş Bas / BK Oku · Sürükle: Efsun veya Zihin Taşını silaha/zırha bırak
            </div>
            <div className="inv-grid">
              {player.inventory.map((item, idx) => {
                const isEfsun = item?.kind === 'consumable' && item.consumableType === 'efsun';
                const isStone = item?.kind === 'stone';
                const isWeapon = item?.kind === 'weapon';
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`inv-slot ${item ? 'filled' : ''} ${isStone ? 'slot-stone' : ''}`}
                    draggable={Boolean(isEfsun || isStone)}
                    onDragStart={(e) => {
                      if (isEfsun) {
                        e.dataTransfer.setData('text/plain', 'efsun');
                        setDragKind('efsun');
                      } else if (isStone && item) {
                        e.dataTransfer.setData('text/plain', `stone_${item.targetSlot}:${idx}`);
                        setDragKind(item.targetSlot === 'weapon' ? 'stone_weapon' : 'stone_armor');
                      }
                    }}
                    onDragEnd={() => setDragKind('none')}
                    onDragOver={(e) => {
                      if (isWeapon) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (item && item.kind === 'weapon') {
                        handleDropOnSlot(e, item);
                      }
                    }}
                    onClick={() => item && onEquipSlot(idx)}
                    title={
                      item
                        ? item.kind === 'weapon'
                          ? `${formatWeaponName(item)} | ATK: ${getWeaponDamage(item.baseAtk, item.plusLevel)} | Bec: +%${Math.round((item.bonuses.skillDamage ?? 0) * 100)}`
                          : item.kind === 'armor'
                            ? `${item.name} | DEF +${item.baseDef} | HP +${item.bonusHp}`
                            : item.kind === 'stone'
                              ? `${item.name} (${item.targetSlot === 'weapon' ? 'Silah' : 'Zırh'}) — ${item.description}`
                              : item.kind === 'skill_book'
                                ? `${item.name} — Master (M1–M10) beceriyi geliştirmek için tıkla (%45 başarı)`
                                : `${item.name}: ${item.description}`
                        : 'Boş slot'
                    }
                  >
                    {item && (
                      <>
                        <span className="inv-icon">{item.icon}</span>
                        {item.kind === 'weapon' && (
                          <span className={`inv-badge glow-${getWeaponGlowTier(item.plusLevel)}`}>
                            +{item.plusLevel}
                          </span>
                        )}
                        {item.kind === 'stone' && (
                          <span className="inv-badge badge-stone">+{item.tier}</span>
                        )}
                        {item.kind === 'skill_book' && (
                          <span className="inv-badge badge-bk">BK</span>
                        )}
                        {item.kind === 'consumable' && (
                          <span className="inv-count">{item.count}</span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="yang-bar">
              <span>💰 Kese:</span>
              <strong>{player.yang.toLocaleString('tr-TR')} Yang</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
