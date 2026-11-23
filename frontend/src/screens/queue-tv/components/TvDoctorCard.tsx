import type { Doctor, QueueRow } from "../../../shared/types";

interface Props {
  doctor: Doctor;
  rows: QueueRow[];
  lit: boolean;
}

export function TvDoctorCard({ doctor, rows, lit }: Props) {
  const current =
    rows.find((r) => r.status === "in_consult") ??
    rows.find((r) => r.status === "called") ??
    null;

  return (
    <div className={`tv-doctor-card${lit ? " is-lit" : ""}`}>
      <h2 className="tv-doctor-name">{doctor.name}</h2>

      <div className="tv-serving">
        <div className="tv-ticket-number">{current ? current.ticket : "0"}</div>
      </div>
    </div>
  );
}
