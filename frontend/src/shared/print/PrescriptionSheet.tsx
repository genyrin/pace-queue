import type { FullPrescription, Patient, Settings } from '../types';
import { ageFrom, fullName, shortDate } from '../lib/format';

interface Props {
  rx: FullPrescription;
  patient: Patient;
  queueNo?: string;
  settings: Settings;
}

const SOAP: { key: 'subjective' | 'objective' | 'assessment' | 'plan'; letter: string; label: string }[] = [
  { key: 'subjective', letter: 'S', label: 'Subjective' },
  { key: 'objective', letter: 'O', label: 'Objective' },
  { key: 'assessment', letter: 'A', label: 'Assessment' },
  { key: 'plan', letter: 'P', label: 'Plan' },
];

export function PrescriptionSheet({ rx, patient, queueNo, settings }: Props) {
  const when = rx.issued_at ?? rx.created_at;
  return (
    <article className="print-sheet print-rx">
      <header className="rx-head">
        <h1>{settings.clinic_name}</h1>
        {settings.clinic_address && <p>{settings.clinic_address}</p>}
      </header>

      <section className="rx-patient">
        <div>
          <strong>{fullName(patient)}</strong>
          <span>{[ageFrom(patient.birth_date), patient.sex].filter(Boolean).join(' \u00b7 ')}</span>
        </div>
        <div>
          <span>MRN {patient.mrn}</span>
          {queueNo && <span>Queue no. {queueNo}</span>}
          <span>{shortDate(when)}</span>
        </div>
      </section>

      {patient.allergies && (
        <p className="rx-allergy">
          <strong>Allergies:</strong> {patient.allergies}
        </p>
      )}

      <section className="rx-soap">
        {SOAP.filter((s) => rx[s.key]).map((s) => (
          <p key={s.key}>
            <strong>
              {s.letter} {'\u2013'} {s.label}:
            </strong>{' '}
            {rx[s.key]}
          </p>
        ))}
      </section>

      {rx.items.length > 0 && (
        <>
          <div className="rx-symbol" aria-hidden="true">
            {'\u211e'}
          </div>
          <ol className="rx-items">
            {rx.items.map((it) => (
              <li key={it.id}>
                <div className="rx-drug">
                  {it.drug}
                  {it.strength && <span> {it.strength}</span>}
                  {it.form && <span> ({it.form})</span>}
                </div>
                <div>
                  {[it.dose, it.frequency, it.duration && `for ${it.duration}`].filter(Boolean).join(', ')}
                  {it.quantity && <em> Qty: {it.quantity}</em>}
                </div>
                {it.instructions && <div className="rx-note">{it.instructions}</div>}
              </li>
            ))}
          </ol>
        </>
      )}

      <footer className="rx-foot">
        <div className="rx-sign">
          <span className="rx-line" />
          <span>{rx.prescriber || 'Prescriber'}</span>
        </div>
        {rx.status !== 'issued' && <p className="rx-draft">{'DRAFT \u2013 not valid until issued'}</p>}
      </footer>
    </article>
  );
}
