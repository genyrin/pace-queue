import { clock, minutesSince } from '../../../shared/lib/format';
import type { QueueRow } from '../../../shared/types';

interface Props {
  active: QueueRow[];
  waiting: QueueRow[];
  finished: QueueRow[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCallNext: () => void;
}

/** "Ongoing Queue": patients with the doctor first, then those waiting, each with their queue number. */
export function DoctorQueueList({ active, waiting, finished, selectedId, onSelect, onCallNext }: Props) {
  const seen = finished.filter((q) => q.status === 'done').length;
  return (
    <div className="oq">
      <div className="oq-head">
        <div>
          <h2 className="pace-h">Ongoing Queue</h2>
          <p className="muted">
            {waiting.length} waiting {'\u00b7'} {seen} seen today
          </p>
        </div>
        <button className="btn btn-primary" disabled={waiting.length === 0} onClick={onCallNext}>
          Call next
        </button>
      </div>

      {active.length + waiting.length === 0 ? (
        <p className="empty">No one is in the queue.</p>
      ) : (
        <ul className="oq-list">
          {[...active, ...waiting].map((q) => (
            <DoctorQueueRow key={q.id} q={q} on={selectedId === q.id} onSelect={() => onSelect(q.id)} />
          ))}
        </ul>
      )}

      {finished.length > 0 && (
        <details className="oq-done">
          <summary>Seen today ({finished.length})</summary>
          <ul className="oq-list">
            {finished.map((q) => (
              <DoctorQueueRow key={q.id} q={q} on={selectedId === q.id} onSelect={() => onSelect(q.id)} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function DoctorQueueRow({ q, on, onSelect }: { q: QueueRow; on: boolean; onSelect: () => void }) {
  const state =
    q.status === 'waiting'
      ? `${minutesSince(q.checked_in_at)} min`
      : q.status === 'no_show'
        ? 'No-show'
        : q.status === 'done'
          ? clock(q.completed_at)
          : q.status === 'called'
            ? 'Called'
            : 'With you';
  return (
    <li>
      <button
        className={`oq-row ${on ? 'oq-row-on' : ''} ${q.priority === 'urgent' ? 'oq-urgent' : ''}`}
        onClick={onSelect}
      >
        <span className="oq-no">{q.ticket}</span>
        <span className="oq-who">
          <strong>{q.patient_name}</strong>
          <span className="muted">{q.reason || 'No concern entered yet'}</span>
        </span>
        <span className="oq-meta">
          {q.priority === 'urgent' && <span className="pill pill-urgent">Urgent</span>}
          {q.allergies && <span className="pill pill-allergy">Allergies</span>}
          <span className="muted">{state}</span>
        </span>
      </button>
    </li>
  );
}
