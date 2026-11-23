import { NotificationBell } from '../../../shared/components/NotificationBell';
import { ExitIcon } from '../../../shared/components/icons';
import { useApp } from '../../../shared/state/store';
import type { Doctor } from '../../../shared/types';

/** Title bar. The exit icon goes back to "who is using this screen". */
export function DoctorHeader({ doctor, onExit }: { doctor: Doctor | null; onExit: () => void }) {
  const { setDoctorOnDuty } = useApp();
  return (
    <header className="dash-head">
      <strong className="dash-title">PACE Doctor Dashboard</strong>
      <div className="dash-tools">
        {doctor && (
          <>
            <span className="dash-who">
              {doctor.name}
              {doctor.assignment ? ` \u00b7 ${doctor.assignment}` : ''}
              {doctor.room ? ` \u00b7 ${doctor.room}` : ''}
            </span>
            <button className="btn btn-quiet btn-sm" onClick={() => void setDoctorOnDuty(doctor.id, !doctor.active)}>
              {doctor.active ? 'On duty' : 'Off duty'}
            </button>
          </>
        )}
        <NotificationBell />
        {doctor && (
          <button className="icon-link" onClick={onExit} aria-label="Switch doctor" title="Switch doctor">
            <ExitIcon />
          </button>
        )}
      </div>
    </header>
  );
}
