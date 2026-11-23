import { EntryActions } from '../../../shared/components/EntryActions';
import type { QueueRow } from '../../../shared/types';
import { DoctorRxEditor } from './DoctorRxEditor';

/** The right column: status buttons for the selected patient, then the Rx card. */
export function DoctorRxPanel({ entry }: { entry: QueueRow | null }) {
  if (!entry) {
    return (
      <section className="card">
        <h2 className="rx-title">Rx</h2>
        <p className="muted">Select a patient from the queue, or call the next patient.</p>
      </section>
    );
  }

  const canWrite = entry.status === 'called' || entry.status === 'in_consult' || entry.status === 'done';
  return (
    <>
      <EntryActions entry={entry} />
      {canWrite ? (
        <DoctorRxEditor entry={entry} />
      ) : (
        <section className="card">
          <h2 className="rx-title">Rx</h2>
          <p className="muted">
            {entry.status === 'waiting'
              ? `Call ${entry.ticket} to start the consultation.`
              : `${entry.ticket} was marked as a no-show.`}
          </p>
        </section>
      )}
    </>
  );
}
