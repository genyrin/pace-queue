import { ExitIcon } from '../../../shared/components/icons';

/** Title bar. The exit icon only shows while someone is signed in. */
export function PatientHeader({ onSignOut }: { onSignOut: (() => void) | null }) {
  return (
    <header className="dash-head">
      <strong className="dash-title">PACE Patient Dashboard</strong>
      <div className="dash-tools">
        {onSignOut && (
          <button className="icon-link" onClick={onSignOut} aria-label="Sign out" title="Sign out">
            <ExitIcon />
          </button>
        )}
      </div>
    </header>
  );
}
