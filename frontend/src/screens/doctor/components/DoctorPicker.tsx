import { useApp } from '../../../shared/state/store';

/** First step: who is using this screen. */
export function DoctorPicker({ onChoose }: { onChoose: (id: string) => void }) {
  const { doctors } = useApp();
  return (
    <section className="card picker">
      <h2 className="pace-h">Who is using this screen?</h2>
      {doctors.length === 0 ? (
        <p className="empty">No doctors yet. Ask the help desk to add you under Doctors.</p>
      ) : (
        <div className="pick-grid">
          {doctors.map((d) => (
            <button key={d.id} className="doctor-tab" onClick={() => onChoose(d.id)}>
              <strong>{d.name}</strong>
              <span>{[d.assignment, d.room].filter(Boolean).join(' \u00b7 ') || d.code}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
