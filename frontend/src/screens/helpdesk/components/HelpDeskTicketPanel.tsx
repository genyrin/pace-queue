import { EntryActions } from '../../../shared/components/EntryActions';
import type { QueueRow } from '../../../shared/types';

export function HelpDeskTicketPanel({ entry }: { entry: QueueRow }) {
  const open = entry.status === 'called' || entry.status === 'in_consult';

  return (
    <div className="stack-lg">
      <section className="serving">
        <div className="serving-ticket" aria-label={`Ticket ${entry.ticket}`}>
          <span className="serving-label">{entry.status === 'waiting' ? 'Waiting' : open ? 'Now serving' : 'Seen'}</span>
          <span className="serving-no">{entry.ticket}</span>
        </div>
        <div className="serving-info">
          <h2>{entry.patient_name}</h2>
          <p>
            {entry.mrn}
            {entry.reason && ` \u00b7 ${entry.reason}`}
            {entry.priority === 'urgent' && <span className="pill pill-urgent"> Urgent</span>}
          </p>
          {entry.allergies && <p className="alert alert-danger">Allergies: {entry.allergies}</p>}
          <EntryActions entry={entry} />
        </div>
      </section>

    </div>
  );
}
