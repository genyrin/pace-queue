import { useMemo, useState } from 'react';
import { useApp } from '../../../shared/state/store';
import { usePrint } from '../../../shared/print/PrintHost';
import { ageFrom, fullName } from '../../../shared/lib/format';
import type { Priority } from '../../../shared/types';

export function HelpDeskCheckIn({ doctorId, onNewPatient }: { doctorId: string; onNewPatient: () => void }) {
  const { patients, doctors, checkInPatient, settings } = useApp();
  const { print } = usePrint();
  const [term, setTerm] = useState('');
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [priority, setPriority] = useState<Priority>('normal');
  const [reason, setReason] = useState('');
  const [pickedDoctor, setPickedDoctor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Follows the doctor tab unless the help desk picks someone else for this patient.
  const targetDoctor = pickedDoctor ?? doctorId;
  const onDuty = doctors.filter((d) => d.active);

  const matches = useMemo(() => {
    const t = term.trim().toLowerCase();
    if (!t) return [];
    return patients
      .filter((p) => `${fullName(p)} ${p.mrn} ${p.phone ?? ''}`.toLowerCase().includes(t))
      .slice(0, 5);
  }, [patients, term]);

  const chosen = patients.find((p) => p.id === chosenId) ?? null;

  async function submit() {
    if (!chosen) return;
    setError(null);
    try {
      const row = await checkInPatient(chosen.id, targetDoctor, priority, reason.trim());
      print({ kind: 'ticket', entry: row, settings });
      setChosenId(null);
      setTerm('');
      setReason('');
      setPriority('normal');
      setPickedDoctor(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Check-in failed.');
    }
  }

  return (
    <section className="card">
      <header className="card-head">
        <h2>Check in</h2>
        <button className="btn btn-quiet btn-sm" onClick={onNewPatient}>
          New patient
        </button>
      </header>

      {!chosen ? (
        <>
          <label>
            Find patient by name, MRN or phone
            <input value={term} onChange={(e) => setTerm(e.target.value)} />
          </label>
          {term && matches.length === 0 && (
            <p className="empty">No match. Register this patient first.</p>
          )}
          <ul className="match-list">
            {matches.map((p) => (
              <li key={p.id}>
                <button className="match" onClick={() => setChosenId(p.id)}>
                  <strong>{fullName(p)}</strong>
                  <span className="muted">
                    {p.mrn} {p.birth_date ? `\u00b7 ${ageFrom(p.birth_date)}` : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="stack">
          <p>
            <strong>{fullName(chosen)}</strong>
            <span className="muted"> {chosen.mrn}</span>
          </p>
          {chosen.allergies && <p className="alert alert-danger">Allergies: {chosen.allergies}</p>}
          <label>
            Doctor
            <select value={targetDoctor} onChange={(e) => setPickedDoctor(e.target.value)}>
              {onDuty.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} {'\u2013'} {d.assignment}
                  {d.room ? ` (${d.room})` : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            Reason for visit
            <input value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={priority === 'urgent'}
              onChange={(e) => setPriority(e.target.checked ? 'urgent' : 'normal')}
            />
            Urgent. Moves to the front and alerts staff.
          </label>
          {error && <p className="alert alert-danger" role="alert">{error}</p>}
          <div className="actions">
            <button className="btn btn-quiet" onClick={() => setChosenId(null)}>
              Back
            </button>
            <button className="btn btn-primary" onClick={() => void submit()}>
              Check in and print ticket
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
