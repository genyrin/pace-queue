import { useApp } from '../../../shared/state/store';
import { queueStats } from '../../../shared/lib/stats';
import type { QueueRow } from '../../../shared/types';

const DEFAULT_VISIT_MIN = 10;

/** Queue number, status in plain words, an estimate from today's average visit length, and what is being served. */
export function PatientTicketCard({ entry, onPrint }: { entry: QueueRow; onPrint: () => void }) {
  const { queue } = useApp();
  const sameDoctor = queue.filter((q) => q.doctor_id === entry.doctor_id);
  const waitingList = sameDoctor.filter((q) => q.status === 'waiting');
  const ahead = Math.max(0, waitingList.findIndex((q) => q.id === entry.id));
  const visit = queueStats(sameDoctor).avgConsultMin ?? DEFAULT_VISIT_MIN;
  const current = sameDoctor
    .filter((q) => q.called_at && q.status !== 'waiting')
    .sort((a, b) => (b.called_at as string).localeCompare(a.called_at as string))[0];
  const where = [entry.doctor_name, entry.doctor_room].filter(Boolean).join(' \u00b7 ');

  let status: string;
  let callout = false;
  if (entry.status === 'called') {
    status = `Please go to ${entry.doctor_room || entry.doctor_name || 'your doctor'} now.`;
    callout = true;
  } else if (entry.status === 'in_consult') {
    status = `You are with ${entry.doctor_name ?? 'your doctor'}.`;
  } else if (ahead === 0) {
    status = 'You are next.';
  } else {
    status = `${ahead} ${ahead === 1 ? 'patient' : 'patients'} ahead of you. About ${ahead * visit} minutes.`;
  }

  return (
    <section className="serving">
      <div className="serving-ticket">
        <span className="serving-label">Your queue no.</span>
        <span className="serving-no">{entry.ticket}</span>
      </div>
      <div className="serving-info">
        <h2>{where || 'Your visit'}</h2>
        <p className="muted">
          Now serving: <strong>{current?.ticket_no ?? 0}</strong>
        </p>
        <p className={`status-line ${callout ? 'status-call' : ''}`} aria-live="polite">
          {status}
        </p>
        {entry.status === 'waiting' && (
          <>
            <p className="muted">The time is an estimate and can change if someone urgent arrives.</p>
            <div className="actions left">
              <button className="btn" onClick={onPrint}>
                Print my ticket
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
