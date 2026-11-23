import type { QueueRow, Settings } from '../types';
import { clock } from '../lib/format';

export function TicketSlip({ entry, settings }: { entry: QueueRow; settings: Settings }) {
  return (
    <article className="print-sheet print-ticket">
      <p className="tk-clinic">{settings.clinic_name}</p>
      <p className="tk-number">{entry.ticket}</p>
      {entry.priority === 'urgent' && <p className="tk-urgent">URGENT</p>}
      <p>{entry.patient_name}</p>
      {entry.doctor_name && (
        <p className="tk-doctor">
          {entry.doctor_name}
          {entry.doctor_room ? `, ${entry.doctor_room}` : ''}
        </p>
      )}
      <p className="tk-time">
        {new Date(entry.checked_in_at).toLocaleDateString()} {clock(entry.checked_in_at)}
      </p>
      <p className="tk-hint">Please wait to be called.</p>
    </article>
  );
}
