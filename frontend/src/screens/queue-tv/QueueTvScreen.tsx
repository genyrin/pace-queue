import { useEffect } from 'react';
import { useApp } from '../../shared/state/store';
import { toggleFullscreen } from '../../shared/lib/screens';
import { TvBanner } from './components/TvBanner';
import { TvDoctorCard } from './components/TvDoctorCard';
import { useCallAnnouncer } from './useCallAnnouncer';
import './queue-tv.css';

/**
 * Waiting-room TV: one card per on-duty doctor with the queue number being served.
 * No patient names are shown. Keys: S toggles sound, F toggles full screen.
 */
export function QueueTvScreen() {
  const { queue, doctors, settings } = useApp();
  const { banner, litDoctorId, soundOn, toggleSound } = useCallAnnouncer(queue);
  const onDuty = doctors.filter((d) => d.active);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') void toggleFullscreen();
      if (e.key === 's' || e.key === 'S') toggleSound();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="tv">
      <h1 className="tv-title">{settings.clinic_name} Queueing System</h1>
      <TvBanner banner={banner} />

      {onDuty.length === 0 ? (
        <p className="tv-empty">No doctors are on duty right now.</p>
      ) : (
        <div className="tv-cards">
          {onDuty.map((d) => (
            <TvDoctorCard
              key={d.id}
              doctor={d}
              rows={queue.filter((q) => q.doctor_id === d.id)}
              lit={litDoctorId === d.id}
            />
          ))}
        </div>
      )}

      <footer className="tv-controls">
        <button className="btn btn-sm" onClick={toggleSound} aria-pressed={soundOn}>
          {soundOn ? 'Sound on (S)' : 'Turn on sound (S)'}
        </button>
        <button className="btn btn-sm" onClick={() => void toggleFullscreen()}>
          Full screen (F)
        </button>
      </footer>
    </div>
  );
}
