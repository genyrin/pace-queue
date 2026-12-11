import React, { useMemo } from "react";
import type { Doctor, QueueRow } from "../../../shared/types";

interface TvDoctorCardProps {
  doctor: Doctor;
  rows: QueueRow[];
  lit?: boolean;
}

export const TvDoctorCard: React.FC<TvDoctorCardProps> = ({ doctor, rows }) => {
  // Current ticket being served
  const current = useMemo(() => {
    return (
      rows.find((r) => r.status === "in_consult") ||
      rows.find((r) => r.status === "called") ||
      null
    );
  }, [rows]);

  // Previous completed ticket
  const prev = useMemo(() => {
    const doneRows = rows
      .filter((r) => r.status === "done")
      .sort((a, b) => {
        const timeA = a.completed_at || a.updated_at || "";
        const timeB = b.completed_at || b.updated_at || "";
        return timeB.localeCompare(timeA) || b.ticket_no - a.ticket_no;
      });
    return doneRows[0] || null;
  }, [rows]);

  // Next ticket in line (urgent/priority takes precedence)
  const next = useMemo(() => {
    const waitingRows = rows
      .filter((r) => r.status === "waiting")
      .sort((a, b) => {
        if (a.priority !== b.priority) {
          return a.priority === "urgent" ? -1 : 1;
        }
        return a.ticket_no - b.ticket_no;
      });
    return waitingRows[0] || null;
  }, [rows]);

  // Triggers [PRIORITY] if next ticket is urgent
  const isNextPriority = next?.priority === "urgent";

  const currentNumber = current ? current.ticket : "0";
  const prevNumber = prev ? prev.ticket : "---";
  const nextNumber = next ? next.ticket : "---";

  // Character counts let the CSS shrink long names / tickets (e.g. "A-001")
  // so they always fit on one line inside the card.
  const nameStyle = {
    "--name-chars": Math.max(doctor.name.length, 1),
  } as React.CSSProperties;
  const ticketStyle = {
    "--ticket-chars": Math.max(currentNumber.length, 1),
  } as React.CSSProperties;

  return (
    <div className="tv-card">
      <div className="tv-card-inner">
        <div className="tv-card-header">
          <h2 className="doctor-name" style={nameStyle}>
            {doctor.name}
          </h2>
        </div>

        <div className="tv-card-body">
          <div className="current-ticket" style={ticketStyle}>
            {currentNumber}
          </div>
        </div>

        <div className="tv-card-footer">
          {/* Shows [PRIORITY] in red if the next patient is priority.
              It floats above PREV/NEXT, so the footer never shifts. */}
          <div className="priority-slot">
            {isNextPriority && (
              <span className="tv-priority-tag">[PRIORITY]</span>
            )}
          </div>

          <div className="queue-nav-info">
            <div className="tv-nav-row">
              <span className="tv-nav-label">PREV #:</span>
              <span className="tv-nav-value">{prevNumber}</span>
            </div>
            <div className="tv-nav-row">
              <span className="tv-nav-label">NEXT #:</span>
              <span className="tv-nav-value">{nextNumber}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
