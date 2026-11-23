import { useState } from 'react';
import { digitsOnly } from '../../../shared/lib/philhealth';

interface Props {
  /** Returns an error message, or null when the patient was signed in. */
  onSubmit: (firstName: string, lastName: string, pin: string) => Promise<string | null>;
  onRegister: () => void;
}

/** Sign in with first name, last name and PhilHealth ID number. */
export function PatientLogin({ onSubmit, onRegister }: Props) {
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ready = first.trim() !== '' && last.trim() !== '' && digitsOnly(pin).length === 12;

  async function submit() {
    setBusy(true);
    setError(await onSubmit(first, last, pin));
    setBusy(false);
  }

  return (
    <section className="card kiosk-login">
      <h2 className="pace-h">Welcome</h2>
      <p className="muted">Enter your name and your PhilHealth ID number.</p>
      <div className="grid-2">
        <label>
          First name
          <input value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="off" />
        </label>
        <label>
          Last name
          <input value={last} onChange={(e) => setLast(e.target.value)} autoComplete="off" />
        </label>
      </div>
      <label>
        PhilHealth ID number
        <input
          inputMode="numeric"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          autoComplete="off"
          placeholder="00-000000000-0"
        />
      </label>
      {error && <p className="alert alert-danger" role="alert">{error}</p>}
      <button className="pace-btn" disabled={!ready || busy} onClick={() => void submit()}>
        Continue
      </button>
      <p className="muted">
        Not registered yet?{' '}
        <button className="link" onClick={onRegister}>
          Register here
        </button>
      </p>
    </section>
  );
}
