import { useEffect, useState } from 'react';
import { CLASS_DEFINITIONS, CLASS_ORDER, getClassSkills } from '../core/classes';
import type {
  GameEngine,
  ShowcaseAnimId,
  ShowcaseCameraPreset,
  ShowcaseState,
} from '../entities/entityManager';
import type { ClassId } from '../types/game';

interface AnimationShowcaseModalProps {
  engine: GameEngine;
  onClose: () => void;
}

interface AnimButtonDef {
  id: ShowcaseAnimId;
  label: string;
  icon: string;
  span2?: boolean;
}

const BASIC_ANIMS: AnimButtonDef[] = [
  { id: 'idle', label: 'Bekleme', icon: '🧍' },
  { id: 'walk', label: 'Yürüme', icon: '🚶' },
  { id: 'run', label: 'Koşma', icon: '🏃' },
  { id: 'hit', label: 'Hasar Alma', icon: '💥' },
  { id: 'death', label: 'Ölüm', icon: '💀', span2: true },
];

const COMBO_ANIMS: AnimButtonDef[] = [
  { id: 'combo_1', label: 'Vuruş 1', icon: '1️⃣' },
  { id: 'combo_2', label: 'Vuruş 2', icon: '2️⃣' },
  { id: 'combo_3', label: 'Vuruş 3', icon: '3️⃣' },
  { id: 'combo_4', label: 'Vuruş 4', icon: '4️⃣' },
  { id: 'combo_full', label: 'Tam Kombo', icon: '⚔️', span2: true },
];

const MOUNT_ANIMS: AnimButtonDef[] = [
  { id: 'mount_idle', label: 'Binili Bekleme', icon: '🐎' },
  { id: 'mount_gallop', label: 'Dörtnala', icon: '💨' },
  { id: 'mount_charge', label: 'At Üstü Vuruş', icon: '⚡' },
  { id: 'mount_stomp', label: 'Güç Dalgası', icon: '🌋' },
];

const OTHER_ANIMS: AnimButtonDef[] = [
  { id: 'blacksmith', label: 'Demirci Çekiç', icon: '🔨' },
  { id: 'fishing', label: 'Balıkçılık', icon: '🎣' },
  { id: 'level_up', label: 'Seviye Atlama', icon: '✨', span2: true },
];

const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5] as const;

const PLUS_OPTIONS = [0, 7, 8, 9] as const;

const CAMERA_PRESETS: Array<{ id: ShowcaseCameraPreset; label: string }> = [
  { id: 'closeup', label: 'Yakın' },
  { id: 'front', label: 'Ön' },
  { id: 'side', label: 'Yan' },
  { id: 'back', label: 'Arka' },
  { id: 'shoulder', label: 'Omuz' },
];

function getAnimLabel(animId: ShowcaseAnimId, classId: ClassId): string {
  const staticHit =
    BASIC_ANIMS.find((a) => a.id === animId) ??
    COMBO_ANIMS.find((a) => a.id === animId) ??
    MOUNT_ANIMS.find((a) => a.id === animId) ??
    OTHER_ANIMS.find((a) => a.id === animId);
  if (staticHit) return `${staticHit.icon} ${staticHit.label}`;

  const skills = getClassSkills(classId);
  if (animId === 'skill_1' && skills[0]) return `${skills[0].icon ?? '✨'} ${skills[0].name}`;
  if (animId === 'skill_2' && skills[1]) return `${skills[1].icon ?? '✨'} ${skills[1].name}`;
  if (animId === 'skill_3' && skills[2]) return `${skills[2].icon ?? '✨'} ${skills[2].name}`;
  if (animId === 'skill_4' && skills[3]) return `${skills[3].icon ?? '✨'} ${skills[3].name}`;
  return animId;
}

export function AnimationShowcaseModal({ engine, onClose }: AnimationShowcaseModalProps) {
  const [state, setState] = useState<ShowcaseState>(() => engine.getShowcaseState());

  useEffect(() => {
    const sync = () => {
      setState(engine.getShowcaseState());
    };
    sync();
    const timer = window.setInterval(sync, 50);
    return () => window.clearInterval(timer);
  }, [engine]);

  const activeClass = CLASS_DEFINITIONS[state.classId];
  const classSkills = getClassSkills(state.classId);
  const progressPct = Math.max(0, Math.min(100, (state.progress || 0) * 100));
  const durationAtSpeed = state.speed > 0 ? state.duration / state.speed : state.duration;
  const elapsedSec = Math.max(0, state.progress * durationAtSpeed);

  const handlePlay = (animId: ShowcaseAnimId) => {
    engine.playShowcaseAnimation(animId, { reset: true, loop: state.loop, speed: state.speed });
    setState(engine.getShowcaseState());
  };

  const handleTogglePause = () => {
    engine.setShowcasePaused(!state.paused);
    setState(engine.getShowcaseState());
  };

  const handleToggleLoop = () => {
    engine.setShowcaseLoop(!state.loop);
    setState(engine.getShowcaseState());
  };

  const handleSpeed = (speed: number) => {
    engine.setShowcaseSpeed(speed);
    setState(engine.getShowcaseState());
  };

  const handleClass = (classId: ClassId) => {
    engine.setShowcaseClass(classId);
    setState(engine.getShowcaseState());
  };

  const handlePlus = (plus: number) => {
    engine.setShowcaseWeaponPlus(plus);
    setState(engine.getShowcaseState());
  };

  const handleCamera = (preset: ShowcaseCameraPreset) => {
    engine.setShowcaseCameraPreset(preset);
    setState(engine.getShowcaseState());
  };

  return (
    <>
      <div className="showcase-top-badge">
        <span style={{ fontSize: 18 }}>{activeClass.icon}</span>
        <div>
          <div className="showcase-top-badge-title" style={{ color: activeClass.accentColor }}>
            {activeClass.name} • +{state.weaponPlus}
          </div>
          <div className="showcase-top-badge-sub">{activeClass.weaponLabel}</div>
        </div>
      </div>

      <div className="showcase-canvas-hint">
        Sağ tık sürükle: döndür • Tekerlek: yakınlaştır
      </div>

      <aside
        className="showcase-drawer"
        aria-label="3D Animasyon Stüdyosu"
        onMouseDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        <div className="showcase-header">
          <div className="showcase-title-wrap">
            <div className="showcase-title">🎬 3D Animasyon Stüdyosu</div>
            <div className="showcase-subtitle">Canlı önizleme • Çıkış: F7 / Esc</div>
          </div>
          <button type="button" className="showcase-close-btn" onClick={onClose} title="Kapat (Esc / F7)">
            ✕ Kapat
          </button>
        </div>

        <div className="showcase-now-playing">
          <div className="showcase-now-top">
            <div className="showcase-active-badge" title={getAnimLabel(state.animId, state.classId)}>
              <span className={`showcase-pulse-dot ${state.paused ? 'paused' : ''}`} />
              <span>{getAnimLabel(state.animId, state.classId)}</span>
            </div>
            <span className="showcase-time-label">
              {elapsedSec.toFixed(1)}s / {durationAtSpeed.toFixed(1)}s
            </span>
          </div>
          <div className="showcase-progress-track">
            <div className="showcase-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="showcase-scroll">
          {/* Sınıf Seçimi */}
          <div className="showcase-section">
            <div className="showcase-group-title">
              <span>Sınıf</span>
              <span style={{ color: activeClass.accentColor, fontWeight: 700 }}>{activeClass.archetype}</span>
            </div>
            <div className="showcase-class-grid">
              {CLASS_ORDER.map((cid) => {
                const cls = CLASS_DEFINITIONS[cid];
                const isActive = state.classId === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    className={`showcase-chip ${isActive ? 'active' : ''}`}
                    style={isActive ? { borderColor: cls.accentColor } : undefined}
                    onClick={() => handleClass(cid)}
                  >
                    <span>{cls.icon}</span>
                    <span>{cls.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Silah Parlaması */}
          <div className="showcase-section">
            <div className="showcase-group-title">
              <span>Silah Parlaması</span>
              <span>+{state.weaponPlus}</span>
            </div>
            <div className="showcase-plus-grid">
              {PLUS_OPTIONS.map((plus) => (
                <button
                  key={plus}
                  type="button"
                  className={`showcase-chip plus-${plus} ${state.weaponPlus === plus ? 'active' : ''}`}
                  onClick={() => handlePlus(plus)}
                >
                  +{plus}
                </button>
              ))}
            </div>
          </div>

          <div className="showcase-divider" />

          {/* Oynatma Kontrolleri */}
          <div className="showcase-section">
            <div className="showcase-group-title">
              <span>Oynatma</span>
              <span>{state.speed}x</span>
            </div>
            <div className="showcase-playback-row">
              <button
                type="button"
                className={`showcase-chip ${!state.paused ? 'active' : ''}`}
                onClick={handleTogglePause}
              >
                {state.paused ? '▶ Oynat' : '⏸ Duraklat'}
              </button>
              <button
                type="button"
                className={`showcase-chip ${state.loop ? 'active' : ''}`}
                onClick={handleToggleLoop}
              >
                {state.loop ? '🔁 Döngü: Açık' : '➡ Tek Sefer'}
              </button>
            </div>
            <div className="showcase-speed-grid">
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  className={`showcase-chip ${state.speed === spd ? 'active' : ''}`}
                  onClick={() => handleSpeed(spd)}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {/* Kamera Açıları */}
          <div className="showcase-section">
            <div className="showcase-group-title">
              <span>Kamera Açısı</span>
            </div>
            <div className="showcase-cam-grid">
              {CAMERA_PRESETS.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  className={`showcase-chip ${state.cameraPreset === cam.id ? 'active' : ''}`}
                  onClick={() => handleCamera(cam.id)}
                >
                  {cam.label}
                </button>
              ))}
            </div>
          </div>

          <div className="showcase-divider" />

          {/* Temel */}
          <div className="showcase-section">
            <div className="showcase-group-title">
              <span>Temel</span>
            </div>
            <div className="showcase-anim-grid">
              {BASIC_ANIMS.map((anim) => (
                <button
                  key={anim.id}
                  type="button"
                  className={`showcase-chip anim-btn ${anim.span2 ? 'span-2' : ''} ${state.animId === anim.id ? 'active' : ''}`}
                  onClick={() => handlePlay(anim.id)}
                >
                  <span>{anim.icon}</span>
                  <span>{anim.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Kombo */}
          <div className="showcase-section">
            <div className="showcase-group-title">
              <span>Kombo</span>
            </div>
            <div className="showcase-anim-grid">
              {COMBO_ANIMS.map((anim) => (
                <button
                  key={anim.id}
                  type="button"
                  className={`showcase-chip anim-btn ${anim.span2 ? 'span-2' : ''} ${state.animId === anim.id ? 'active' : ''}`}
                  onClick={() => handlePlay(anim.id)}
                >
                  <span>{anim.icon}</span>
                  <span>{anim.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Yetenekler */}
          <div className="showcase-section">
            <div className="showcase-group-title">
              <span>Yetenekler</span>
              <span style={{ color: activeClass.accentColor }}>{activeClass.name}</span>
            </div>
            <div className="showcase-anim-grid">
              {classSkills.slice(0, 4).map((skill, idx) => {
                const animId = `skill_${idx + 1}` as ShowcaseAnimId;
                return (
                  <button
                    key={skill.id}
                    type="button"
                    className={`showcase-chip skill-chip ${state.animId === animId ? 'active' : ''}`}
                    onClick={() => handlePlay(animId)}
                    title={skill.description}
                  >
                    <span className="skill-key">{skill.key}</span>
                    <span>{skill.icon ?? '✨'}</span>
                    <span>{skill.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* At */}
          <div className="showcase-section">
            <div className="showcase-group-title">
              <span>At</span>
            </div>
            <div className="showcase-anim-grid">
              {MOUNT_ANIMS.map((anim) => (
                <button
                  key={anim.id}
                  type="button"
                  className={`showcase-chip anim-btn ${state.animId === anim.id ? 'active' : ''}`}
                  onClick={() => handlePlay(anim.id)}
                >
                  <span>{anim.icon}</span>
                  <span>{anim.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Diğer */}
          <div className="showcase-section">
            <div className="showcase-group-title">
              <span>Diğer</span>
            </div>
            <div className="showcase-anim-grid">
              {OTHER_ANIMS.map((anim) => (
                <button
                  key={anim.id}
                  type="button"
                  className={`showcase-chip anim-btn ${anim.span2 ? 'span-2' : ''} ${state.animId === anim.id ? 'active' : ''}`}
                  onClick={() => handlePlay(anim.id)}
                >
                  <span>{anim.icon}</span>
                  <span>{anim.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
