import { useState } from 'react';
import type { QuestEntry } from '../types/game';

interface QuestPanelProps {
  quests: QuestEntry[];
  visible: boolean;
  onAccept: (questId: string, choiceIndex?: number) => void;
  onClaim: (questId: string) => void;
}

export function QuestPanel({ quests, visible, onAccept, onClaim }: QuestPanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [huntChoice, setHuntChoice] = useState<number>(0);

  const openQuest = quests.find((q) => q.id === selectedId) ?? null;
  const shownScrolls = quests.filter((q) => q.status !== 'completed');

  return (
    <>
      {visible && shownScrolls.length > 0 && (
        <div className="quest-scroll-rail" aria-label="Görev Parşömenleri">
          {shownScrolls.slice(0, 7).map((q) => {
            const pulse = q.status === 'available' || q.status === 'ready';
            return (
              <button
                key={q.id}
                type="button"
                className={`quest-scroll-btn status-${q.status} ${pulse ? 'scroll-pulse' : ''}`}
                onClick={() => {
                  setHuntChoice(0);
                  setSelectedId(q.id);
                }}
                title={`${q.title} (${q.status === 'ready' ? 'Ödül Hazır!' : q.status === 'active' ? 'Devam Ediyor' : 'Yeni Görev'})`}
              >
                <span className="scroll-icon">{q.status === 'ready' ? '🌟' : q.kind === 'hunt' ? '🏹' : '📜'}</span>
                <span className="scroll-label">{q.kind === 'hunt' ? `Av ${q.minLevel}` : q.title.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>
      )}

      {openQuest && (
        <div className="modal-backdrop" onClick={() => setSelectedId(null)}>
          <div className="parchment-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="parchment-header">
              <span>{openQuest.kind === 'hunt' ? '🏹 Av Görevi' : '📜 Ana Görev'}</span>
              <button type="button" className="parchment-close" onClick={() => setSelectedId(null)}>✕</button>
            </div>
            <h3>{openQuest.title}</h3>
            <div className="parchment-npc">— {openQuest.npcName} (Önerilen Lv.{openQuest.minLevel})</div>
            <p className="parchment-story">{openQuest.storyText}</p>

            {openQuest.status === 'available' && openQuest.kind === 'hunt' && openQuest.huntChoices && (
              <div className="parchment-choices">
                <strong>Hedefini Seç:</strong>
                {openQuest.huntChoices.map((ch, idx) => (
                  <label key={ch.mobType} className="parchment-choice-row">
                    <input
                      type="radio"
                      name="huntChoice"
                      checked={huntChoice === idx}
                      onChange={() => setHuntChoice(idx)}
                    />
                    <span>{ch.label}</span>
                  </label>
                ))}
              </div>
            )}

            {openQuest.objectives.length > 0 && (
              <div className="parchment-objectives">
                <strong>Hedefler:</strong>
                {openQuest.objectives.map((o) => (
                  <div key={o.id} className={o.current >= o.required ? 'obj-done' : ''}>
                    {o.current >= o.required ? '✅' : '•'} {o.label}: <strong>{o.current}/{o.required}</strong>
                  </div>
                ))}
              </div>
            )}

            <div className="parchment-rewards">
              <strong>Ödüller:</strong>{' '}
              <span>{openQuest.reward.yang.toLocaleString('tr-TR')} Yang</span>
              {openQuest.reward.xpPct && <span> · +%{Math.round(openQuest.reward.xpPct * 100)} Seviye XP</span>}
              {openQuest.reward.randomBk && <span> · Rastgele BK</span>}
              {openQuest.reward.randomPearl && <span> · Beyaz/Mavi İnci</span>}
              {openQuest.reward.title && <span> · Unvan: &ldquo;{openQuest.reward.title}&rdquo;</span>}
              {openQuest.reward.items?.map((it) => (
                <span key={it.type}> · {it.count}x {it.type}</span>
              ))}
            </div>

            <div className="parchment-actions">
              {openQuest.status === 'available' && (
                <button
                  type="button"
                  className="parchment-btn accept-btn"
                  onClick={() => {
                    onAccept(openQuest.id, huntChoice);
                    setSelectedId(null);
                  }}
                >
                  Kabul Et
                </button>
              )}
              {openQuest.status === 'ready' && (
                <button
                  type="button"
                  className="parchment-btn claim-btn"
                  onClick={() => {
                    onClaim(openQuest.id);
                    setSelectedId(null);
                  }}
                >
                  Ödülü Al
                </button>
              )}
              <button type="button" className="parchment-btn" onClick={() => setSelectedId(null)}>
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
