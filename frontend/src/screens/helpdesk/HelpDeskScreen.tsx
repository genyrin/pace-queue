import { useState } from 'react';
import { useApp } from '../../shared/state/store';
import { SCREENS, openScreen } from '../../shared/lib/screens';
import { NotificationBell } from '../../shared/components/NotificationBell';
import { Toasts } from '../../shared/components/Toasts';
import { HelpDeskQueue } from './components/HelpDeskQueue';
import { HelpDeskPatients } from './components/HelpDeskPatients';
import { HelpDeskDoctors } from './components/HelpDeskDoctors';
import { HelpDeskSettings } from './components/HelpDeskSettings';
import './helpdesk.css';

type View = 'queue' | 'patients' | 'doctors' | 'settings';

const NAV: { id: View; label: string }[] = [
  { id: 'queue', label: 'Queue' },
  { id: 'patients', label: 'Patients' },
  { id: 'doctors', label: 'Doctors' },
  { id: 'settings', label: 'Settings' },
];

/** The help desk: check patients in, manage patients and doctors, open the other screens. */
export function HelpDeskScreen() {
  const { settings } = useApp();
  const [view, setView] = useState<View>('queue');
  const [registerFirst, setRegisterFirst] = useState(false);

  const go = (v: View) => {
    setRegisterFirst(false);
    setView(v);
  };

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Help desk">
        <div className="brand">{settings.clinic_name || 'PACE'}</div>
        <p className="nav-label">Help desk</p>
        <ul>
          {NAV.map((n) => (
            <li key={n.id}>
              <button className={view === n.id ? 'nav-on' : ''} aria-current={view === n.id} onClick={() => go(n.id)}>
                {n.label}
              </button>
            </li>
          ))}
        </ul>
        <p className="nav-label">Open in its own window</p>
        <ul>
          {SCREENS.map((s) => (
            <li key={s.id}>
              <button onClick={() => void openScreen(s.id)}>{s.label} {'\u2197'}</button>
            </li>
          ))}
        </ul>
        <p className="offline-note">Works without internet. Data stays on this computer.</p>
      </nav>

      <div className="content">
        <div className="topbar">
          <NotificationBell />
        </div>
        {view === 'queue' && (
          <HelpDeskQueue
            onNewPatient={() => {
              setRegisterFirst(true);
              setView('patients');
            }}
            onManageDoctors={() => go('doctors')}
          />
        )}
        {view === 'patients' && <HelpDeskPatients startRegistering={registerFirst} />}
        {view === 'doctors' && <HelpDeskDoctors />}
        {view === 'settings' && <HelpDeskSettings />}
      </div>
      <Toasts />
    </div>
  );
}
