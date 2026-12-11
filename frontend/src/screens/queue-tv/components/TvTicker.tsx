import React from "react";
import type { QueueRow } from "../../../shared/types";

interface TvTickerProps {
  queue: QueueRow[];
}

export const TvTicker: React.FC<TvTickerProps> = ({ queue }) => {
  // Find recently called or in-consult patients to show on the live ticker
  const activeAnnouncements = queue
    .filter((q) => q.status === "called" || q.status === "in_consult")
    .map(
      (q) =>
        `Now Serving: Ticket ${q.ticket} (${q.patient_name}) -> ${q.doctor_name || "Doctor"}${q.doctor_room ? ` (${q.doctor_room})` : ""}`,
    );

  const tickerText =
    activeAnnouncements.length > 0
      ? activeAnnouncements.join("   •   ")
      : "Welcome to Limay Municipal Health Center. Please wait for your number to be called.";

  return (
    <div className="tv-ticker-container">
      <div className="tv-ticker-track">
        <span className="tv-ticker-item">{tickerText}</span>
      </div>
    </div>
  );
};
