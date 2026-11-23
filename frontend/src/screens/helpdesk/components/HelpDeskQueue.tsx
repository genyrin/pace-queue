import { useState } from 'react';
import { useApp } from '../../../shared/state/store';
import { clock } from '../../../shared/lib/format';
import { HelpDeskCheckIn } from './HelpDeskCheckIn';
import { HelpDeskWaitingItem } from './HelpDeskWaitingItem';
import { HelpDeskTicketPanel } from './HelpDeskTicketPanel';

export function HelpDeskQueue({
  onNewPatient,
  onManageDoctors,
}: {
  onNewPatient: () => void;
  onManageDoctors: () => void;
}) {
  const { queue, doctors, callNext } = useApp();
  const onDuty = doctors.filter((d) => d.active);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const doctor = onDuty.find((d) => d.id === doctorId) ?? onDuty[0] ?? null;

  if (!doctor) {
    return (
      <div className="card empty-main">
        <h1>No doctors on duty</h1>
        <p className="muted">Add a doctor, or mark one as on duty, before checking patients in.</p>
        <div className="actions left">
          <button className="btn btn-primary" onClick={onManageDoctors}>
            Manage doctors
          </button>
        </div>
      </div>
    );
  }

  const mine = queue.filter((q) => q.doctor_id === doctor.id);
  const waiting = mine.filter((q) => q.status === 'waiting');
  const active = mine.filter((q) => q.status === 'called' || q.status === 'in_consult');
  const finished = mine.filter((q) => q.status === 'done' || q.status === 'no_show');
  const selected = mine.find((q) => q.id === selectedId) ?? active[0] ?? null;

  return (
    <div className="queue-layout">
      <div className="doctor-tabs" role="tablist" aria-label="Doctors">
        {onDuty.map((d) => {
          const count = queue.filter((q) => q.doctor_id === d.id && q.status === 'waiting').length;
          return (
            <button
              key={d.id}
              role="tab"
              aria-selected={d.id === doctor.id}
              className={`doctor-tab ${d.id === doctor.id ? 'doctor-tab-on' : ''}`}
              onClick={() => {
                setDoctorId(d.id);
                setSelectedId(null);
              }}
            >
              <strong>{d.name}</strong>
              <span>{[d.assignment, d.room].filter(Boolean).join(' \u00b7 ') || d.code}</span>
              <span className="doctor-count">{count} waiting</span>
            </button>
          );
        })}
      </div>

      <div className="queue-bar">
        <div>
          <h1>{doctor.name}{'\u2019'}s queue</h1>
          <p className="muted">
            {waiting.length} waiting, {active.length} with the doctor, {finished.length} finished today
          </p>
        </div>
        <button
          className="btn btn-primary btn-lg"
          disabled={waiting.length === 0}
          onClick={() => void callNext(doctor.id)}
        >
          Call next patient
        </button>
      </div>

      <div className="queue-cols">
        <aside className="queue-side">
          <HelpDeskCheckIn doctorId={doctor.id} onNewPatient={onNewPatient} />

          <section className="card">
            <header className="card-head">
              <h2>Waiting</h2>
            </header>
            {waiting.length === 0 ? (
              <p className="empty">No one is waiting for {doctor.name}. Check a patient in to start the queue.</p>
            ) : (
              <ul className="ticket-list">
                {waiting.map((q) => (
                  <HelpDeskWaitingItem key={q.id} q={q} onSelect={() => setSelectedId(q.id)} />
                ))}
              </ul>
            )}
          </section>

          {finished.length > 0 && (
            <details className="card">
              <summary>Finished today ({finished.length})</summary>
              <ul className="ticket-list compact">
                {finished.map((q) => (
                  <li key={q.id}>
                    <button className="ticket-row" onClick={() => setSelectedId(q.id)}>
                      <span className="ticket-no small">{q.ticket}</span>
                      <span>{q.patient_name}</span>
                      <span className="muted">{q.status === 'no_show' ? 'No-show' : clock(q.completed_at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </aside>

        <main className="queue-main">
          {active.length > 1 && (
            <div className="chips" role="tablist" aria-label="Patients with the doctor">
              {active.map((q) => (
                <button
                  key={q.id}
                  role="tab"
                  aria-selected={selected?.id === q.id}
                  className={`chip ${selected?.id === q.id ? 'chip-on' : ''}`}
                  onClick={() => setSelectedId(q.id)}
                >
                  {q.ticket}
                </button>
              ))}
            </div>
          )}
          {selected ? (
            <HelpDeskTicketPanel entry={selected} />
          ) : (
            <div className="card empty-main">
              <h2>No patient called yet</h2>
              <p className="muted">
                Use {'\u201c'}Call next patient{'\u201d'} to bring the next person in. Urgent patients go first.
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
