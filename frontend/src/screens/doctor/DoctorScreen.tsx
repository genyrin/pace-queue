import { useMemo, useState } from "react";
import { useApp } from "../../shared/state/store";
import { Toasts } from "../../shared/components/Toasts";
import { DoctorHeader } from "./components/DoctorHeader";
import { DoctorPicker } from "./components/DoctorPicker";
import { DoctorQueueList } from "./components/DoctorQueueList";
import { DoctorRxPanel } from "./components/DoctorRxPanel";
import "../../shared/styles/pace-screen.css";
import "./doctor.css";

const STORAGE_KEY = "pace.doctorId";

function remembered(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function remember(id: string | null): void {
  try {
    if (id) localStorage.setItem(STORAGE_KEY, id);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* remembering the doctor is optional */
  }
}

/** Doctor dashboard: Ongoing Queue on the left, the Rx (SOAP) card on the right. */
export function DoctorScreen() {
  const { doctors, queue, callNext } = useApp();
  const [doctorId, setDoctorId] = useState<string | null>(remembered);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const doctor = doctors.find((d) => d.id === doctorId) ?? null;
  const mine = useMemo(
    () => (doctor ? queue.filter((q) => q.doctor_id === doctor.id) : []),
    [queue, doctor],
  );

  // CHANGED: 'active' now only tracks 'in_consult'.
  // 'called' patients will immediately drop out of the ongoing queue list display.
  const active = mine.filter((q) => q.status === "in_consult");
  const waiting = mine.filter((q) => q.status === "waiting");
  const finished = mine.filter(
    (q) => q.status === "done" || q.status === "no_show",
  );

  // Fallback to the currently called patient or first waiting if nothing is selected yet
  const calledOrInConsult = mine.find(
    (q) => q.status === "called" || q.status === "in_consult",
  );
  const selected =
    mine.find((q) => q.id === selectedId) ?? calledOrInConsult ?? null;

  function choose(id: string | null) {
    setDoctorId(id);
    setSelectedId(null);
    remember(id);
  }

  return (
    <div className="dash pace-screen">
      <DoctorHeader doctor={doctor} onExit={() => choose(null)} />
      {!doctor ? (
        <div className="dash-body">
          <DoctorPicker onChoose={choose} />
        </div>
      ) : (
        <div className="dash-body dash-cols">
          <DoctorQueueList
            active={active}
            waiting={waiting}
            finished={finished}
            selectedId={selected?.id ?? null}
            onSelect={setSelectedId}
            onCallNext={() => void callNext(doctor.id)}
          />
          <div className="rx-col">
            <DoctorRxPanel entry={selected} />
          </div>
        </div>
      )}
      <Toasts />
    </div>
  );
}
