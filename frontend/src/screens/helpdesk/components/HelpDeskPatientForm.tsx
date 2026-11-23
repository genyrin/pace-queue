import { useState } from 'react';
import * as repo from '../../../shared/db/repo';
import { CIVIL_STATUSES } from '../../../shared/lib/options';
import { digitsOnly, isValidPin } from '../../../shared/lib/philhealth';

/** Registers a patient at the help desk. PhilHealth ID is optional here; the patient kiosk needs it to sign in. */
export function HelpDeskPatientForm({ onSave }: { onSave: (p: repo.NewPatient) => Promise<void> }) {
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [birth, setBirth] = useState('');
  const [sex, setSex] = useState('');
  const [phone, setPhone] = useState('');
  const [allergies, setAllergies] = useState('');
  const [civil, setCivil] = useState('');
  const [job, setJob] = useState('');
  const [family, setFamily] = useState('');
  const [philhealth, setPhilhealth] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!first.trim() || !last.trim()) {
      setError('First and last name are required.');
      return;
    }
    if (philhealth && digitsOnly(pin) && !isValidPin(pin)) {
      setError('A PhilHealth ID number has 12 digits.');
      return;
    }
    setError(null);
    try {
      await onSave({
        first_name: first.trim(),
        last_name: last.trim(),
        birth_date: birth || null,
        sex: sex || null,
        phone: phone.trim() || null,
        allergies: allergies.trim(),
        civil_status: civil || null,
        occupation: job.trim() || null,
        family_composition: family.trim() || null,
        philhealth_member: philhealth ? 1 : 0,
        philhealth_no: philhealth && digitsOnly(pin) ? digitsOnly(pin) : null,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the patient.');
    }
  }

  return (
    <div className="subcard stack">
      <div className="grid-2">
        <label>
          First name
          <input value={first} onChange={(e) => setFirst(e.target.value)} />
        </label>
        <label>
          Last name
          <input value={last} onChange={(e) => setLast(e.target.value)} />
        </label>
        <label>
          Date of birth
          <input type="date" value={birth} onChange={(e) => setBirth(e.target.value)} />
        </label>
        <label>
          Sex
          <select value={sex} onChange={(e) => setSex(e.target.value)}>
            <option value="">Not recorded</option>
            <option>Female</option>
            <option>Male</option>
            <option>Other</option>
          </select>
        </label>
        <label>
          Phone
          <input value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        <label>
          Allergies
          <input value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="Penicillin, sulfa" />
        </label>
        <label>
          Civil status
          <select value={civil} onChange={(e) => setCivil(e.target.value)}>
            <option value="">Not recorded</option>
            {CIVIL_STATUSES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Occupation
          <input value={job} onChange={(e) => setJob(e.target.value)} />
        </label>
      </div>
      <label>
        Family composition
        <input value={family} onChange={(e) => setFamily(e.target.value)} placeholder="Spouse and 3 children" />
      </label>
      <label className="check">
        <input type="checkbox" checked={philhealth} onChange={(e) => setPhilhealth(e.target.checked)} />
        PhilHealth member
      </label>
      {philhealth && (
        <label>
          PhilHealth ID number (12 digits, needed for the patient kiosk)
          <input
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="00-000000000-0"
          />
        </label>
      )}
      {error && <p className="alert alert-danger" role="alert">{error}</p>}
      <div className="actions">
        <button className="btn btn-primary" onClick={() => void submit()}>
          Save patient
        </button>
      </div>
    </div>
  );
}
