import { useEffect } from "react";
import { useApp } from "../../shared/state/store";
import { toggleFullscreen } from "../../shared/lib/screens";
import { TvBanner } from "./components/TvBanner";
import { TvDoctorCard } from "./components/TvDoctorCard";
import { TvTicker } from "./components/TvTicker"; // <-- Add this import
import { useCallAnnouncer } from "./useCallAnnouncer";
import "./queue-tv.css";

export function QueueTvScreen() {
  const { queue, doctors, settings } = useApp();
  const { banner, litDoctorId, soundOn, toggleSound } = useCallAnnouncer(queue);
  const onDuty = doctors.filter((d) => Boolean(d.active));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      if (e.key === "f" || e.key === "F") void toggleFullscreen();
      if (e.key === "s" || e.key === "S") toggleSound();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleSound]);

  const clinicTitle = settings.clinic_name
    ? `${settings.clinic_name.toUpperCase()} QUEUEING SYSTEM`
    : "LIMAY MUNICIPAL HEALTH CENTER QUEUEING SYSTEM";

  return (
    <div className="tv">
      <header className="tv-header">
        <h1 className="tv-title">{clinicTitle}</h1>
      </header>

      {/* Thin Live Announcement Ticker Line */}
      <TvTicker queue={queue} />

      {banner && <TvBanner banner={banner} />}

      {onDuty.length === 0 ? (
        <p className="tv-empty">No doctors are on duty right now.</p>
      ) : (
        <main className="tv-cards">
          {onDuty.map((d) => (
            <TvDoctorCard
              key={d.id}
              doctor={d}
              rows={queue.filter((q) => q.doctor_id === d.id)}
              lit={litDoctorId === d.id}
            />
          ))}
        </main>
      )}

      <footer className="tv-controls">
        <button
          className={`tv-btn ${soundOn ? "active" : ""}`}
          onClick={toggleSound}
          aria-pressed={soundOn}
        >
          {soundOn ? "Turn off sound (S)" : "Turn on sound (S)"}
        </button>
        <button className="tv-btn" onClick={() => void toggleFullscreen()}>
          Full screen (F)
        </button>
      </footer>
    </div>
  );
}

export default QueueTvScreen;
