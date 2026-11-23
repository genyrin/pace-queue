import { useEffect, useMemo, useRef, useState } from 'react';
import * as repo from '../../../shared/db/repo';
import type { ItemDraft } from '../../../shared/db/repo';
import { useApp } from '../../../shared/state/store';
import { usePrint } from '../../../shared/print/PrintHost';
import { ageFrom, fullName } from '../../../shared/lib/format';
import type { FullPrescription, QueueRow } from '../../../shared/types';

interface Row extends ItemDraft {
  key: number;
}

const FREQUENCIES = ['Once daily', 'Twice daily', 'Three times daily', 'Every 8 hours', 'At bedtime', 'As needed'];
const FORMS = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Drops', 'Inhaler'];

const blank = (key: number): Row => ({
  key, drug: '', strength: '', form: '', dose: '', frequency: '', duration: '', quantity: '', instructions: '',
});

/** Basic drug-name match against the allergy list. It does not know about cross-reactivity. */
function allergyHits(allergies: string, rows: Row[]): string[] {
  const tokens = allergies
    .split(/[,;\n]/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 2);
  if (tokens.length === 0) return [];
  return rows
    .filter((r) => r.drug && tokens.some((t) => r.drug.toLowerCase().includes(t)))
    .map((r) => r.drug);
}

/**
 * The Rx card. SOAP note first (Subjective, Objective, Assessment, Plan), then the medicines.
 * Subjective starts from what the patient wrote on their dashboard.
 */
export function DoctorRxEditor({ entry }: { entry: QueueRow }) {
  const { patients, settings, push } = useApp();
  const { print } = usePrint();
  const keyRef = useRef(1);
  const nextKey = () => keyRef.current++;

  const patient = patients.find((p) => p.id === entry.patient_id);
  const [rxId, setRxId] = useState<string | undefined>();
  const [status, setStatus] = useState<'draft' | 'issued'>('draft');
  const [subjective, setSubjective] = useState('');
  const [objective, setObjective] = useState('');
  const [assessment, setAssessment] = useState('');
  const [plan, setPlan] = useState('');
  const [prescriber, setPrescriber] = useState('');
  const [rows, setRows] = useState<Row[]>([blank(0)]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setMessage(null);
    repo.getPrescriptionForQueue(entry.id).then((rx) => {
      if (cancelled) return;
      if (rx) {
        setRxId(rx.id);
        setStatus(rx.status);
        setSubjective(rx.subjective);
        setObjective(rx.objective);
        setAssessment(rx.assessment);
        setPlan(rx.plan);
        setPrescriber(rx.prescriber);
        setRows(rx.items.length ? rx.items.map((i) => ({ ...i, key: nextKey() })) : [blank(nextKey())]);
      } else {
        setRxId(undefined);
        setStatus('draft');
        setSubjective(entry.reason);
        setObjective('');
        setAssessment('');
        setPlan('');
        setPrescriber(entry.doctor_name ?? settings.prescriber ?? '');
        setRows([blank(nextKey())]);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.id]);

  const warnings = useMemo(() => allergyHits(entry.allergies, rows), [entry.allergies, rows]);

  const update = (key: number, patch: Partial<ItemDraft>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const filled = rows.filter((r) => r.drug.trim());

  async function save(issue: boolean) {
    if (!patient) return;
    if (issue && filled.length === 0 && !plan.trim()) {
      setMessage('Add a plan or at least one medication before issuing.');
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const id = await repo.savePrescription(
        {
          id: rxId,
          patient_id: entry.patient_id,
          queue_id: entry.id,
          subjective: subjective.trim(),
          objective: objective.trim(),
          assessment: assessment.trim(),
          plan: plan.trim(),
          prescriber: prescriber.trim(),
          items: filled.map(({ key: _k, ...rest }) => ({ ...rest, drug: rest.drug.trim() })),
        },
        issue,
      );
      setRxId(id);
      const saved = await repo.getPrescription(id);
      if (saved) setStatus(saved.status);
      if (issue && saved) {
        await push({
          kind: 'prescription',
          title: `Prescription issued: ${entry.ticket}`,
          body: `${entry.patient_name} \u2013 ${saved.items.length} item${saved.items.length === 1 ? '' : 's'}`,
        });
        printRx(saved);
      } else {
        setMessage('Saved.');
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not save the prescription.');
    } finally {
      setBusy(false);
    }
  }

  function printRx(rx: FullPrescription) {
    if (patient) print({ kind: 'prescription', rx, patient, queueNo: entry.ticket, settings });
  }

  async function reprint() {
    if (!rxId) return;
    const rx = await repo.getPrescription(rxId);
    if (rx) printRx(rx);
  }

  const background = [
    patient?.civil_status,
    patient?.occupation,
    patient?.family_composition,
    patient?.philhealth_member ? 'PhilHealth member' : null,
  ].filter(Boolean);

  return (
    <section className="card rx-editor" aria-label="Prescription">
      <header className="rx-top">
        <h2 className="rx-title">Rx</h2>
        <div className="rx-queue">
          <span>Queue no.</span>
          <strong>{entry.ticket}</strong>
        </div>
        <span className={`pill pill-${status}`}>{status === 'issued' ? 'Issued' : 'Draft'}</span>
      </header>

      <p className="rx-who">
        <strong>{patient ? fullName(patient) : entry.patient_name}</strong>
        {patient && ageFrom(patient.birth_date) ? ` \u00b7 ${ageFrom(patient.birth_date)}` : ''}
        {patient?.sex ? ` \u00b7 ${patient.sex}` : ''}
        {background.length > 0 && <span className="muted"> {'\u2013'} {background.join(', ')}</span>}
      </p>

      {warnings.length > 0 && (
        <div className="alert alert-danger" role="alert">
          <strong>Allergy match:</strong> {warnings.join(', ')} appears in this patient{'\u2019'}s allergy
          list ({entry.allergies}). This check only compares names. Verify before issuing.
        </div>
      )}

      <div className="soap">
        <label>
          <span className="soap-key">S<span> Subjective</span></span>
          <small>Current condition: what the patient feels and reports</small>
          <textarea rows={3} value={subjective} onChange={(e) => setSubjective(e.target.value)} />
        </label>
        <label>
          <span className="soap-key">O<span> Objective</span></span>
          <small>What you observed: vitals, examination findings</small>
          <textarea rows={3} value={objective} onChange={(e) => setObjective(e.target.value)} />
        </label>
        <label>
          <span className="soap-key">A<span> Assessment</span></span>
          <small>Clinical diagnosis</small>
          <textarea rows={2} value={assessment} onChange={(e) => setAssessment(e.target.value)} />
        </label>
        <label>
          <span className="soap-key">P<span> Plan</span></span>
          <small>What the patient should do: treatment, advice, follow-up</small>
          <textarea rows={3} value={plan} onChange={(e) => setPlan(e.target.value)} />
        </label>
      </div>

      <h3 className="rx-sub">Medications</h3>
      <div className="rx-rows">
        {rows.map((r, idx) => (
          <fieldset key={r.key} className="rx-row">
            <legend>Medication {idx + 1}</legend>
            <div className="grid-4">
              <label className="span-2">
                Drug
                <input value={r.drug} onChange={(e) => update(r.key, { drug: e.target.value })} />
              </label>
              <label>
                Strength
                <input
                  value={r.strength}
                  placeholder="500 mg"
                  onChange={(e) => update(r.key, { strength: e.target.value })}
                />
              </label>
              <label>
                Form
                <input list="rx-forms" value={r.form} onChange={(e) => update(r.key, { form: e.target.value })} />
              </label>
              <label>
                Dose
                <input
                  value={r.dose}
                  placeholder="1 tablet"
                  onChange={(e) => update(r.key, { dose: e.target.value })}
                />
              </label>
              <label>
                Frequency
                <input
                  list="rx-freq"
                  value={r.frequency}
                  onChange={(e) => update(r.key, { frequency: e.target.value })}
                />
              </label>
              <label>
                Duration
                <input
                  value={r.duration}
                  placeholder="7 days"
                  onChange={(e) => update(r.key, { duration: e.target.value })}
                />
              </label>
              <label>
                Quantity
                <input value={r.quantity} onChange={(e) => update(r.key, { quantity: e.target.value })} />
              </label>
              <label className="span-2">
                Instructions
                <input
                  value={r.instructions}
                  placeholder="Take after meals"
                  onChange={(e) => update(r.key, { instructions: e.target.value })}
                />
              </label>
              {rows.length > 1 && (
                <div className="row-end">
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm"
                    onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          </fieldset>
        ))}
      </div>

      <datalist id="rx-forms">{FORMS.map((f) => <option key={f} value={f} />)}</datalist>
      <datalist id="rx-freq">{FREQUENCIES.map((f) => <option key={f} value={f} />)}</datalist>

      <button type="button" className="btn btn-quiet" onClick={() => setRows((rs) => [...rs, blank(nextKey())])}>
        Add medication
      </button>

      <label>
        Prescriber
        <input value={prescriber} onChange={(e) => setPrescriber(e.target.value)} />
      </label>

      <footer className="actions">
        {message && <span className="hint">{message}</span>}
        <button className="btn" disabled={busy} onClick={() => void save(false)}>
          {status === 'issued' ? 'Save changes' : 'Save draft'}
        </button>
        {status === 'issued' && (
          <button className="btn" disabled={busy} onClick={() => void reprint()}>
            Print again
          </button>
        )}
        <button className="btn btn-primary" disabled={busy} onClick={() => void save(true)}>
          {status === 'issued' ? 'Re-issue and print' : 'Issue and print'}
        </button>
      </footer>
    </section>
  );
}
