import { useEffect, useRef } from 'react';
import type { ChatLogEntry } from '../types/game';

interface SystemChatLogProps {
  entries: ChatLogEntry[];
}

export function SystemChatLog({ entries }: SystemChatLogProps) {
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries.length]);

  if (!entries || entries.length === 0) return null;

  return (
    <div className="m2-chat-log" aria-label="Sistem Günlüğü">
      <div className="chat-log-header">Sistem &amp; Sohbet Günlüğü</div>
      <div className="chat-log-list" ref={listRef}>
        {entries.slice(-30).map((entry) => (
          <div key={entry.id} className={`chat-line tone-${entry.tone}`}>
            <span className="chat-time">[{entry.timestamp}]</span> {entry.text}
          </div>
        ))}
      </div>
    </div>
  );
}
