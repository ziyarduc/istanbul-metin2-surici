import { useState } from 'react';
import { CLASS_DEFINITIONS } from '../core/classes';
import type { GraphicsQuality, HudSnapshot, NpcInfo, TimeOfDay } from '../types/game';

interface HudOverlayProps {
  snapshot: HudSnapshot;
  onInteractNpc: (npc: NpcInfo) => void;
  onInteractDungeonPrompt: () => void;
  onOpenClassSelect: () => void;
  onOpenSkills: () => void;
  onOpenFerry: () => void;
  onOpenPlayerStall: () => void;
  onOpenShowcase: () => void;
  showcaseOpen?: boolean;
  onToggleQuests: () => void;
  onManualSave: () => void;
  onResetSave: () => void;
  onCycleQuality: () => GraphicsQuality;
  onToggleTimeOfDay: () => TimeOfDay;
  onToggleMute: () => boolean;
}

const QUALITY_LABELS: Record<GraphicsQuality, string> = {
  low: 'Düşük',
  medium: 'Orta',
  high: 'Yüksek',
};

export function HudOverlay({
  snapshot,
  onInteractNpc,
  onInteractDungeonPrompt,
  onOpenClassSelect,
  onOpenSkills,
  onOpenFerry,
  onOpenPlayerStall,
  onOpenShowcase,
  showcaseOpen = false,
  onToggleQuests,
  onManualSave,
  onResetSave,
  onCycleQuality,
  onToggleTimeOfDay,
  onToggleMute,
}: HudOverlayProps) {
  const [showControls, setShowControls] = useState(false);
  const {
    player,
    stats,
    target,
    nearbyNpc,
    nearbyDungeonPrompt,
    playerEffects,
    targetEffects,
    floatingTexts,
    lootLabels,
    nameplates,
    toasts,
    graphicsQuality,
    alignmentInfo,
    fishing,
    loadingOverlay,
    playerStall,
  } = snapshot;
  const classDef = CLASS_DEFINITIONS[snapshot.classId];

  return (
    <div className="hud-layer">
      {/* Zone Transition Loading Overlay (0.6s) */}
      {loadingOverlay?.active && (
        <div className="zone-loading-overlay">
          <div className="zone-loading-card">
            <div className="zone-loading-sub">{loadingOverlay.subtitle}</div>
            <h2>⛴️ {loadingOverlay.title}</h2>
            <p className="zone-loading-tip">İpucu: {loadingOverlay.tip}</p>
          </div>
        </div>
      )}

      {/* Top-left Character badge & utility toggles */}
      <div className="hud-top-left">
        <div className="m2-panel char-card">
          <div className="char-title-row">
            <span className="char-lv">Lv.{player.level}</span>
            <div>
              {player.activeTitle && (
                <div className="active-title-badge">👑 {player.activeTitle}</div>
              )}
              <div className="char-name" style={{ color: classDef.accentColor }}>
                {alignmentInfo && (
                  <span
                    className="align-badge"
                    style={{ color: alignmentInfo.color }}
                    title={`Derece: ${alignmentInfo.rank} (${player.alignment ?? 0})`}
                  >
                    [{alignmentInfo.rank}]
                  </span>
                )}{' '}
                {classDef.icon} {classDef.name}
              </div>
              <div className="char-weapon">
                +{player.equippedWeapon.plusLevel} {player.equippedWeapon.name}
              </div>
            </div>
          </div>
          <div className="char-meta">
            <span className="yang-badge">🪙 {player.yang.toLocaleString('tr-TR')} Yang</span>
            <span className="fps-badge">{snapshot.fps} FPS</span>
          </div>
          <div className="char-stats-mini">
            <span>ATK {stats.atk}</span>
            <span>MAG {stats.mag}</span>
            <span>DEF {stats.def}</span>
            <span>ASPD {stats.attackSpeed.toFixed(2)}</span>
          </div>

          {playerEffects.length > 0 && (
            <div className="effect-row">
              {playerEffects.map((eff) => (
                <span
                  key={eff.type}
                  className={`effect-badge ${eff.kind === 'debuff' ? 'effect-debuff' : 'effect-buff'}`}
                  title={eff.name}
                >
                  {eff.icon} {Math.ceil(eff.remaining)}s
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="hud-quick-btns">
          <button type="button" className="m2-btn-sm" onClick={onOpenClassSelect}>
            🎭 Sınıf
          </button>
          <button
            type="button"
            className={`m2-btn-sm showcase-toggle-btn ${showcaseOpen ? 'active' : ''}`}
            onClick={onOpenShowcase}
            title="3D Animasyon Stüdyosu (F7)"
          >
            🎬 3D Animasyon
          </button>
          <button type="button" className="m2-btn-sm" onClick={onOpenSkills}>
            📖 Beceriler (K)
          </button>
          <button type="button" className="m2-btn-sm" onClick={onToggleQuests}>
            📜 Görev (N)
          </button>
          <button type="button" className="m2-btn-sm" onClick={onOpenFerry}>
            ⛴️ Vapur
          </button>
          {snapshot.zone === 'surici' && (
            <button type="button" className="m2-btn-sm" onClick={onOpenPlayerStall}>
              {playerStall?.active ? '🏪 Tezgâh Açık' : '🧺 Pazar Kur'}
            </button>
          )}
          <button type="button" className="m2-btn-sm" onClick={onManualSave} title="İlerlemeyi LocalStorage'a kaydet">
            💾 Kaydet
          </button>
          <button
            type="button"
            className="m2-btn-sm reset-save-btn"
            onClick={() => {
              if (window.confirm('Tüm kayıtlı ilerleme silinsin mi?')) onResetSave();
            }}
            title="Kaydı Sıfırla"
          >
            🗑️ Sıfırla
          </button>
          <button
            type="button"
            className="m2-btn-sm quality-btn"
            onClick={onCycleQuality}
            title="Gölge çözünürlüğü, seçici bloom ve çim yoğunluğunu ayarlar"
          >
            🎨 Grafik: {QUALITY_LABELS[graphicsQuality]}
          </button>
          <button type="button" className="m2-btn-sm" onClick={onToggleTimeOfDay}>
            {snapshot.timeOfDay === 'sunset' ? '🌙 Gece' : '🌅 Gündüz'}
          </button>
          <button type="button" className="m2-btn-sm" onClick={onToggleMute}>
            {snapshot.muted ? '🔇' : '🔊'}
          </button>
          <button type="button" className="m2-btn-sm" onClick={() => setShowControls((s) => !s)}>
            ⌨️
          </button>
        </div>

        {showControls && (
          <div className="m2-panel controls-panel">
            <div><strong>WASD:</strong> Hareket (kamera yönlü)</div>
            <div><strong>Sağ Tık + Sürükle:</strong> Kamera Orbit · <strong>Tekerlek:</strong> Zoom</div>
            <div><strong>Space / Sol Tık:</strong> Saldırı / Kombo / Balık Çek</div>
            <div><strong>1-4:</strong> Sınıf Yetenekleri · <strong>5-6:</strong> At Yetenekleri</div>
            <div><strong>H:</strong> Ata Bin/İn · <strong>K:</strong> Beceriler · <strong>N:</strong> Görevler · <strong>F5:</strong> Balıkçılık · <strong>F7:</strong> 3D Animasyon</div>
            <div><strong>Q / F:</strong> Demli Çay / Türk Kahvesi · <strong>R:</strong> Martı Simidi</div>
            <div><strong>E:</strong> NPC / Mühür / Tezgâh · <strong>Z:</strong> Loot · <strong>I:</strong> Envanter</div>
          </div>
        )}
      </div>

      {/* Live Player Stall Overhead Signboard Banner */}
      {playerStall?.active && (
        <button type="button" className="m2-panel live-stall-banner" onClick={onOpenPlayerStall}>
          <div className="live-stall-title">🧺 {playerStall.title}</div>
          <div className="live-stall-sub">
            Kazanç: {playerStall.earnedYang.toLocaleString('tr-TR')} Yang · Hız: {playerStall.speedMultiplier}x (Yönetmek için tıkla)
          </div>
          {playerStall.lastBubble && (
            <div className="live-stall-bubble">
              💬 {playerStall.lastBubble.speaker}: &ldquo;{playerStall.lastBubble.text}&rdquo;
            </div>
          )}
        </button>
      )}

      {/* Animated Fishing Bubble */}
      {fishing?.active && (
        <div className={`m2-panel fishing-bubble phase-${fishing.phase}`}>
          {fishing.phase === 'biting' && '🐟 BALIK VURDU! [Space]'}
          {fishing.phase === 'waiting' && '🎣 Bekleniyor...'}
          {fishing.phase === 'idle' && '🎣 Olta Hazır [Space]'}
        </div>
      )}

      {/* Top-center Target HP Bar */}
      {target && !(snapshot.zone === 'yerebatan' && target.kind === 'boss' && snapshot.dungeon?.floor === 9) && (
        <div className={`m2-panel target-bar ${snapshot.zone === 'yerebatan' ? 'target-bar-lower' : ''}`}>
          <div className="target-header">
            <span className={`target-name ${target.kind === 'metin' ? 'target-metin' : ''}`}>
              {target.name} {target.stunned ? '⚡ SERSEM' : ''}
            </span>
            <span className="target-lv">Lv.{target.level}</span>
          </div>
          <div className="target-hp-track">
            <div
              className={`target-hp-fill ${target.kind === 'metin' ? 'fill-metin' : ''}`}
              style={{ width: `${Math.max(0, Math.min(100, (target.hp / target.maxHp) * 100))}%` }}
            />
            <span className="target-hp-text">
              {Math.max(0, Math.round(target.hp))} / {target.maxHp}
            </span>
          </div>
          {targetEffects.length > 0 && (
            <div className="effect-row">
              {targetEffects.map((eff) => (
                <span key={eff.type} className="effect-badge effect-debuff" title={eff.name}>
                  {eff.icon} {eff.name} ({Math.ceil(eff.remaining)}s)
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Dungeon Prop / Seal / Chest Prompt */}
      {nearbyDungeonPrompt && (
        <button type="button" className="m2-panel npc-prompt" onClick={onInteractDungeonPrompt}>
          <span className="npc-key">{nearbyDungeonPrompt.action.includes('chest') ? 'Z' : 'E'}</span>
          <strong>{nearbyDungeonPrompt.label}</strong>
        </button>
      )}

      {/* Nearby NPC Prompt */}
      {!nearbyDungeonPrompt && nearbyNpc && (
        <button type="button" className="m2-panel npc-prompt" onClick={() => onInteractNpc(nearbyNpc)}>
          <span className="npc-key">E</span>
          <span>
            <strong>{nearbyNpc.name}</strong> — {nearbyNpc.title}
          </span>
        </button>
      )}

      {/* Toast Stack */}
      <div className="toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className={`m2-toast toast-${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>

      {/* Projected 2D MMO Nameplates, Loot Labels & Floating Damage Numbers */}
      <div className="projected-layer">
        {nameplates.map((np) => (
          <div
            key={np.id}
            className={`mmo-plate plate-${np.kind} ${np.isAggro ? 'plate-aggro' : ''}`}
            style={{ left: np.screenX, top: np.screenY }}
          >
            <div className="plate-title">
              {np.level !== undefined && <span className="plate-lv">Lv.{np.level}</span>}
              <span className="plate-name">{np.name}</span>
            </div>
            {np.subLabel && <div className="plate-sub">{np.subLabel}</div>}
            {np.hpPct !== undefined && (
              <div className="plate-hp-track">
                <div
                  className={`plate-hp-fill ${np.kind === 'metin' ? 'plate-hp-metin' : np.kind === 'boss' ? 'plate-hp-boss' : ''}`}
                  style={{ width: `${np.hpPct}%` }}
                />
              </div>
            )}
          </div>
        ))}

        {lootLabels.map((lbl) => (
          <div
            key={lbl.id}
            className={`loot-label ${lbl.isNearby ? 'loot-nearby' : ''}`}
            style={{ left: lbl.screenX, top: lbl.screenY, color: lbl.color }}
          >
            {lbl.label}
          </div>
        ))}

        {floatingTexts.map((ft) =>
          ft.visible ? (
            <div
              key={ft.id}
              className={`float-dmg ${ft.isCrit ? 'float-crit' : ''} ${ft.isHeal ? 'float-heal' : ''} ${ft.isSystem ? 'float-sys' : ''}`}
              style={{
                left: ft.screenX,
                top: ft.screenY,
                color: ft.color,
                opacity: Math.max(0, 1 - ft.age / ft.duration),
              }}
            >
              {ft.text}
            </div>
          ) : null,
        )}
      </div>
    </div>
  );
}
