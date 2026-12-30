import { CLASS_DEFINITIONS, CLASS_ORDER } from '../core/classes';
import type { ClassId } from '../types/game';

interface ClassSelectModalProps {
  currentClassId: ClassId;
  onSelectClass: (classId: ClassId) => void;
  onOpenShowcase?: () => void;
  onClose?: () => void;
  isStartup?: boolean;
}

export function ClassSelectModal({
  currentClassId,
  onSelectClass,
  onOpenShowcase,
  onClose,
  isStartup = false,
}: ClassSelectModalProps) {
  return (
    <div className="modal-backdrop" onClick={() => !isStartup && onClose?.()}>
      <div className="m2-panel modal-window class-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🎭 {isStartup ? 'Sınıfını Seç — İstanbul Metin2: Suriçi' : 'Sınıf Değiştir / Karakter Seç'}</h3>
          {!isStartup && onClose && (
            <button type="button" className="modal-close" onClick={onClose}>✕</button>
          )}
        </div>

        <div className="class-intro-row">
          <p className="class-intro">
            4 farklı sınıftan birini seçerek başlangıç silahını ve yetenek setini anında değiştir.
          </p>
          {onOpenShowcase && (
            <button
              type="button"
              className="m2-btn-sm showcase-launch-btn"
              onClick={onOpenShowcase}
              title="Canlı 3D sahnede tüm animasyonları yakından incele (F7)"
            >
              🎬 3D Animasyonları İzle
            </button>
          )}
        </div>

        <div className="class-grid">
          {CLASS_ORDER.map((cid) => {
            const cls = CLASS_DEFINITIONS[cid];
            const active = cid === currentClassId;
            return (
              <div
                key={cid}
                className={`class-card ${active ? 'class-active' : ''}`}
                style={{ borderColor: active ? cls.accentColor : undefined }}
              >
                <div className="class-card-head">
                  <span className="class-icon">{cls.icon}</span>
                  <div>
                    <strong style={{ color: cls.accentColor }}>{cls.name}</strong>
                    <div className="class-arch">{cls.archetype} · {cls.weaponLabel}</div>
                  </div>
                </div>
                <div className="class-role">{cls.role}</div>
                <div className="class-stats">
                  <span>ATK {cls.baseAtk}</span>
                  <span>MAG {cls.baseMag}</span>
                  <span>ASPD {cls.baseAttackSpeed.toFixed(2)}x</span>
                  <span>Krit %{Math.round(cls.baseCritChance * 100)}</span>
                </div>
                <div className="class-skills-mini">
                  {cls.skills.map((s) => (
                    <div key={s.id} title={s.description}>
                      <span>{s.icon} <strong>{s.key}:</strong> {s.name}</span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="m2-action-btn class-pick-btn"
                  onClick={() => {
                    onSelectClass(cid);
                    onClose?.();
                  }}
                >
                  {active && !isStartup ? '✓ Aktif Sınıf (Yenile)' : `${cls.name} ile Başla`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
