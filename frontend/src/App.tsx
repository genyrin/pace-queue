import { AppProvider, useApp } from './shared/state/store';
import { PrintProvider } from './shared/print/PrintHost';
import { useRoute, type Route } from './shared/lib/route';
import { HelpDeskScreen } from './screens/helpdesk/HelpDeskScreen';
import { DoctorScreen } from './screens/doctor/DoctorScreen';
import { PatientScreen } from './screens/patient/PatientScreen';
import { QueueTvScreen } from './screens/queue-tv/QueueTvScreen';

/** Screens that must stay live re-read the database more often than the help desk does. */
const POLL_MS: Record<Route, number> = { helpdesk: 15000, tv: 3000, doctor: 5000, patient: 5000 };

export default function App() {
  const route = useRoute();
  return (
    <AppProvider pollMs={POLL_MS[route]} alerts={route === 'helpdesk'} loadPatients={route !== 'patient'}>
      <PrintProvider>
        <Screen route={route} />
      </PrintProvider>
    </AppProvider>
  );
}

/** Waits for the local database, then shows the screen for this window's address (#/tv, #/doctor, #/patient). */
function Screen({ route }: { route: Route }) {
  const { ready, error } = useApp();

  if (error) {
    return (
      <div className="boot">
        <h1>The local database could not be opened</h1>
        <p className="alert alert-danger">{error}</p>
      </div>
    );
  }
  if (!ready) return <div className="boot">Opening local database…</div>;

  switch (route) {
    case 'tv':
      return <QueueTvScreen />;
    case 'doctor':
      return <DoctorScreen />;
    case 'patient':
      return <PatientScreen />;
    default:
      return <HelpDeskScreen />;
  }
}
