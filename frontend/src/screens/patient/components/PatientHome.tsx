import { useState } from "react";
import { useApp } from "../../../shared/state/store";
import { usePrint } from "../../../shared/print/PrintHost";
import type { Patient } from "../../../shared/types";
import { PatientInfoPanel } from "./PatientInfoPanel";
import { PatientTicketCard } from "./PatientTicketCard";
import { PatientPrescriptions } from "./PatientPrescriptions";
import { PatientConcernCard } from "./PatientConcernCard";
import { TicketPopupModal } from "./TicketPopUpModal";

/** Signed-in view. Left: personal information, queue number, prescriptions. Right: the concern card. */
export function PatientHome({ patient }: { patient: Patient }) {
  const { queue, settings, checkInPatient, saveConcern } = useApp();
  const { print } = usePrint();

  // State for the 5-second popup modal
  const [popupTicket, setPopupTicket] = useState<string | null>(null);

  const mine = queue
    .filter((q) => q.patient_id === patient.id)
    .sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at));
  const active =
    mine.find((q) => ["waiting", "called", "in_consult"].includes(q.status)) ??
    null;
  const last = mine[0] ?? null;
  const visitDone = !active && last?.status === "done";

  return (
    <div className="dash-body dash-cols">
      <div className="stack-lg">
        <PatientInfoPanel patient={patient} />

        {active && (
          <PatientTicketCard
            entry={active}
            onPrint={() => print({ kind: "ticket", entry: active, settings })}
          />
        )}

        {visitDone && (
          <section className="card">
            <h2 className="pace-h">Your visit is complete</h2>
            <p className="muted">
              Thank you. If you need anything else today, please see the help
              desk.
            </p>
          </section>
        )}

        <PatientPrescriptions patient={patient} />
      </div>

      {!visitDone && (
        <PatientConcernCard
          active={active}
          wasNoShow={!active && last?.status === "no_show"}
          onSubmit={async (text) => {
            if (active) {
              await saveConcern(active.id, text);
              setPopupTicket(active.ticket);
            } else {
              const row = await checkInPatient(
                patient.id,
                "auto",
                "normal",
                text,
              );
              setPopupTicket(row.ticket);
            }
          }}
        />
      )}

      {/* Ticket Popup Modal */}
      <TicketPopupModal
        isOpen={Boolean(popupTicket)}
        ticketNumber={popupTicket || "0"}
        onClose={() => setPopupTicket(null)}
        autoCloseSeconds={5}
      />
    </div>
  );
}
