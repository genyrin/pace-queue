import { useCallback, useEffect, useState } from 'react';
import * as repo from '../../shared/db/repo';
import { useApp } from '../../shared/state/store';
import type { Patient } from '../../shared/types';
import { PatientHeader } from './components/PatientHeader';
import { PatientLogin } from './components/PatientLogin';
import { PatientRegistration } from './components/PatientRegistration';
import { PatientHome } from './components/PatientHome';
import '../../shared/styles/pace-screen.css';
import './patient.css';

const IDLE_MS = 90_000;
const MAX_TRIES = 5;
const LOCK_MS = 30_000;

type Step = 'login' | 'register';

/**
 * Patient dashboard. Sign in with name and PhilHealth ID number, or register first. Signs out after
 * 90 seconds without touch or keys, and locks for 30 seconds after 5 wrong tries.
 */
export function PatientScreen() {
  const { queue } = useApp();
  const [step, setStep] = useState<Step>('login');
  const [patient, setPatient] = useState<Patient | null>(null);
  const [fails, setFails] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);

  const signOut = useCallback(() => {
    setPatient(null);
    setStep('login');
  }, []);

  // Idle sign-out.
  useEffect(() => {
    if (!patient) return;
    let timer = window.setTimeout(signOut, IDLE_MS);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(signOut, IDLE_MS);
    };
    const events = ['pointerdown', 'keydown'];
    events.forEach((e) => window.addEventListener(e, reset));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [patient?.id, signOut]);

  // Keep the signed-in patient's details current when the help desk edits them.
  useEffect(() => {
    if (!patient) return;
    void repo.getPatient(patient.id).then((fresh) => {
      if (fresh) setPatient(fresh);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue]);

  async function signIn(first: string, last: string, pin: string): Promise<string | null> {
    if (Date.now() < lockedUntil) return 'Too many tries. Please wait a moment or ask the help desk.';
    const found = await repo.findPatientForLogin(first, last, pin);
    if (found) {
      setFails(0);
      setPatient(found);
      return null;
    }
    const n = fails + 1;
    if (n >= MAX_TRIES) {
      setLockedUntil(Date.now() + LOCK_MS);
      setFails(0);
    } else {
      setFails(n);
    }
    return 'We could not find a match. Check your name and PhilHealth ID number, or register.';
  }

  return (
    <div className="dash kiosk pace-screen">
      <PatientHeader onSignOut={patient ? signOut : null} />
      {patient ? (
        <PatientHome patient={patient} />
      ) : (
        <div className="dash-body">
          {step === 'login' ? (
            <PatientLogin onSubmit={signIn} onRegister={() => setStep('register')} />
          ) : (
            <PatientRegistration onRegistered={setPatient} onBack={() => setStep('login')} />
          )}
        </div>
      )}
    </div>
  );
}
