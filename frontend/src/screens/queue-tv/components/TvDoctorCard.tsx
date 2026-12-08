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

  return (
    <div className="tv-card">
      <div className="tv-card-header">
        <h2 className="doctor-name">{doctor.name}</h2>
      </div>

      <div className="tv-card-body">
        <div className="current-ticket">{currentNumber}</div>
      </div>

      <div className="tv-card-footer">
        {/* Shows [PRIORITY] in red if the next patient is priority */}
        <div className="priority-slot">
          {isNextPriority && (
            <span className="tv-priority-tag">[PRIORITY]</span>
          )}
        </div>

        <div className="queue-nav-info">
          <div className="nav-row">
            <span className="nav-label">PREV #:</span>
            <span className="nav-value">{prevNumber}</span>
          </div>
          <div className="nav-row">
            <span className="nav-label">NEXT #:</span>
            <span className="nav-value">{nextNumber}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
