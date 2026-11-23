import { useState } from 'react';
import { useApp } from '../../../shared/state/store';
import type { QueueRow } from '../../../shared/types';

interface Props {
  active: QueueRow | null;
  wasNoShow: boolean;
  onSubmit: (text: string, doctorId: string | null) => Promise<void>;
}

/**
 * "What are you feeling as of today?" with Submit concern. If the patient is not queued yet they
 * pick a doctor (shown with what the doctor is assigned for) and submitting also gets them a queue number.
 */
export function PatientConcernCard({ active, wasNoShow, onSubmit }: Props) {
  const { queue, doctors } = useApp();
  const [text, setText] = useState(active?.reason ?? '');
  const [doctorId, setDoctorId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const needsDoctor = !active;
  const ready = text.trim().length > 0 && (!needsDoctor || doctorId !== '');

  async function submit() {
    setError(null);
    try {
      await onSubmit(text.trim(), needsDoctor ? doctorId : null);
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send your concern. Please see the help desk.');
    }
  }

  return (
    <section className="card concern">
      <h2 className="pace-h">What are you feeling as of today?</h2>
      {wasNoShow && (
        <p className="alert alert-danger">Your earlier ticket was marked as missed. Submitting below gets you a new ticket.</p>
      )}
      <textarea
        aria-label="What are you feeling as of today?"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setSent(false);
        }}
      />
      {needsDoctor && (
        <label>
          Which doctor would you like to see?
          <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
            <option value="">Choose a doctor</option>
            {doctors
              .filter((d) => d.active)
              .map((d) => {
                const count = queue.filter((q) => q.doctor_id === d.id && q.status === 'waiting').length;
                return (
                  <option key={d.id} value={d.id}>
                    {d.name} {'\u2013'} {d.assignment}
                    {d.room ? ` (${d.room})` : ''} {'\u2013'} {count} waiting
                  </option>
                );
              })}
          </select>
        </label>
      )}
      {error && <p className="alert alert-danger" role="alert">{error}</p>}
      {sent && !error && (
        <p className="alert alert-ok" role="status">
          {active ? 'Your concern was sent to your doctor.' : 'Your concern was sent and you are in the queue.'}
        </p>
      )}
      <button className="pace-btn" disabled={!ready} onClick={() => void submit()}>
        Submit concern
      </button>
      <p className="muted">
        {needsDoctor ? 'Submitting also puts you in the doctor\u2019s queue. ' : ''}If this is an emergency, tell the help desk now.
      </p>
    </section>
  );
}
