import { useApp } from '../../../shared/state/store';
import { minutesSince } from '../../../shared/lib/format';
import type { QueueRow } from '../../../shared/types';

export function HelpDeskWaitingItem({ q, onSelect }: { q: QueueRow; onSelect: () => void }) {
  const { recall } = useApp();
  const mins = minutesSince(q.checked_in_at);
  return (
    <li className={q.priority === 'urgent' ? 'is-urgent' : ''}>
      <button className="ticket-row" onClick={onSelect}>
        <span className="ticket-no">{q.ticket}</span>
        <span className="ticket-who">
          <strong>{q.patient_name}</strong>
          <span className="muted">{q.reason || 'No reason given'}</span>
        </span>
        <span className="ticket-meta">
          {q.priority === 'urgent' && <span className="pill pill-urgent">Urgent</span>}
          <span className="muted">{mins} min</span>
        </span>
      </button>
      <button className="btn btn-quiet btn-sm" onClick={() => void recall(q.id)}>
        Call now
      </button>
    </li>
  );
}
