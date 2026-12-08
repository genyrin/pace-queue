import { useState, useEffect } from "react";
import { EntryActions } from "../../../shared/components/EntryActions";
import type { QueueRow } from "../../../shared/types";
import { RxPrintSheet } from "./RxPrintSheet";

export function DoctorRxPanel({ entry }: { entry: QueueRow | null }) {
  const extraData = (entry as any) || {};

  let patientData: any = {};
  try {
    const rawData = extraData.patient_data || extraData.patient;
    patientData =
      typeof rawData === "string" ? JSON.parse(rawData) : rawData || {};
  } catch (e) {
    patientData = {};
  }

  const fullName = patientData.name_details
    ? `${patientData.name_details.first_name || ""} ${patientData.name_details.middle_name || ""} ${patientData.name_details.last_name || ""}`.trim()
    : entry?.patient_name || "Catherine Gonzales";

  const age = patientData.age ?? "53";
  const sex = patientData.sex || "Female";
  const civilStatus = patientData.civil_status || "Married";
  const address = patientData.address || "";

  const patientReason =
    entry?.reason || extraData.concern || "No concern entered.";

  const [soap, setSoap] = useState({
    subjective: patientReason,
    objective: extraData.objective || "",
    assessment: extraData.assessment || "",
    plan: extraData.plan || "",
  });

  useEffect(() => {
    setSoap((prev) => ({
      ...prev,
      subjective: entry?.reason || extraData.concern || "No concern entered.",
      objective: extraData.objective || "",
      assessment: extraData.assessment || "",
      plan: extraData.plan || "",
    }));
  }, [entry?.id]);

  const [medications, setMedications] = useState<any[]>(
    extraData.medications || [
      {
        drug: "",
        strength: "500 mg",
        form: "",
        dose: "1 tablet",
        frequency: "",
        duration: "7 days",
        quantity: "",
        instructions: "Take after meals",
      },
    ],
  );

  const [prescriber, setPrescriber] = useState(
    extraData.prescriber || "Dr. John",
  );
  const currentDate = new Date().toLocaleDateString();

  const handleSoapChange = (field: string, val: string) => {
    setSoap((prev) => ({ ...prev, [field]: val }));
  };

  const handleMedChange = (index: number, field: string, val: string) => {
    setMedications((prev) =>
      prev.map((m, i) => (i === index ? { ...m, [field]: val } : m)),
    );
  };

  const addMedication = () => {
    setMedications([
      ...medications,
      {
        drug: "",
        strength: "",
        form: "",
        dose: "1 tablet",
        frequency: "",
        duration: "",
        quantity: "",
        instructions: "",
      },
    ]);
  };

  const removeMedication = (index: number) => {
    setMedications(medications.filter((_, i) => i !== index));
  };

  const handlePrint = () => window.print();

  // Early return goes AFTER all hooks
  if (!entry) {
    return (
      <section className="card">
        <h2 className="rx-title">Rx</h2>
        <p className="muted">
          Select a patient from the queue, or call the next patient.
        </p>
      </section>
    );
  }

  const canWrite =
    entry.status === "called" ||
    entry.status === "in_consult" ||
    entry.status === "done";

  return (
    <>
      <EntryActions entry={entry} />
      {canWrite ? (
        <section className="card rx-paper-sheet">
          <div className="rx-sheet-header">
            <h2 className="rx-title">Rx</h2>
            <div className="rx-queue">
              <span>QUEUE NO.</span>
              <strong>{entry.ticket}</strong>
            </div>
          </div>

          <div
            className="rx-patient-banner"
            style={{
              marginBottom: "1.5rem",
              fontSize: "0.95rem",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <strong>{fullName}</strong> · {age} y · {sex} – {civilStatus}
              {address ? `, ${address}` : ""}, PhilHealth member
            </div>
            <div
              className="rx-date-display"
              style={{ fontSize: "0.85rem", color: "var(--muted)" }}
            >
              Date: <strong>{currentDate}</strong>
            </div>
          </div>

          <div className="soap-grid-pad">
            <div className="soap">
              <label className="soap-key">
                S <span>Subjective</span>{" "}
                <span
                  style={{
                    fontSize: "0.75rem",
                    color: "var(--muted)",
                    fontWeight: "normal",
                  }}
                >
                  (Locked: Patient's reported concern)
                </span>
              </label>
              <small>
                Current condition: what the patient feels and reports
              </small>
              <textarea
                rows={2}
                value={soap.subjective}
                readOnly
                style={{
                  backgroundColor: "#f1f5f9",
                  cursor: "not-allowed",
                  color: "#475569",
                }}
              />
            </div>
            <div className="soap">
              <label className="soap-key">
                O <span>Objective</span>
              </label>
              <small>What you observed: vitals, examination findings</small>
              <textarea
                rows={2}
                value={soap.objective}
                onChange={(e) => handleSoapChange("objective", e.target.value)}
              />
            </div>
            <div className="soap">
              <label className="soap-key">
                A <span>Assessment</span>
              </label>
              <small>Clinical diagnosis</small>
              <textarea
                rows={2}
                value={soap.assessment}
                onChange={(e) => handleSoapChange("assessment", e.target.value)}
              />
            </div>
            <div className="soap">
              <label className="soap-key">
                P <span>Plan</span>
              </label>
              <small>
                What the patient should do: treatment, advice, follow-up
              </small>
              <textarea
                rows={2}
                value={soap.plan}
                onChange={(e) => handleSoapChange("plan", e.target.value)}
              />
            </div>
          </div>

          <div className="rx-rows">
            <div
              className="rx-rows-header"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "0.5rem",
              }}
            >
              <h3>Medications</h3>
              <button
                type="button"
                className="btn-add-med"
                onClick={addMedication}
              >
                + Add medication
              </button>
            </div>

            {medications.map((med, index) => (
              <fieldset key={index} className="rx-row">
                <div
                  className="rx-row-top"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "0.4rem",
                  }}
                >
                  <legend>Medication {index + 1}</legend>
                  {medications.length > 1 && (
                    <button
                      type="button"
                      className="btn-remove-med"
                      onClick={() => removeMedication(index)}
                      title="Remove medication"
                    >
                      ✕ Remove
                    </button>
                  )}
                </div>

                <div className="med-grid-inputs">
                  {(
                    [
                      ["drug", "Drug"],
                      ["strength", "Strength"],
                      ["form", "Form"],
                      ["dose", "Dose"],
                      ["frequency", "Frequency"],
                      ["duration", "Duration"],
                      ["quantity", "Quantity"],
                    ] as const
                  ).map(([field, label]) => (
                    <input
                      key={field}
                      type="text"
                      placeholder={label}
                      value={med[field]}
                      onChange={(e) =>
                        handleMedChange(index, field, e.target.value)
                      }
                    />
                  ))}
                </div>
                <input
                  type="text"
                  className="med-sig-input"
                  placeholder="Instructions (e.g., Take after meals)"
                  value={med.instructions}
                  onChange={(e) =>
                    handleMedChange(index, "instructions", e.target.value)
                  }
                />
              </fieldset>
            ))}
          </div>

          <div className="rx-pad-footer-area">
            <div className="rx-prescriber-field">
              <label>Prescriber</label>
              <input
                type="text"
                value={prescriber}
                onChange={(e) => setPrescriber(e.target.value)}
              />
            </div>
            <div className="rx-signature-block">
              <div className="rx-signature-line"></div>
              <p className="rx-signature-caption">
                Signature, Address, and Registration Number
              </p>
            </div>
          </div>

          <div className="rx-editor-actions">
            <button type="button" className="btn btn-secondary">
              Save changes
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handlePrint}
            >
              Print again
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handlePrint}
            >
              Re-issue and print
            </button>
          </div>

          {/* Print-only sheet: hidden on screen, shown by @media print */}
          <RxPrintSheet
            date={currentDate}
            name={fullName}
            age={age}
            sex={sex}
            address={address}
            soap={soap}
            medications={medications}
            prescriber={prescriber}
          />
        </section>
      ) : (
        <section className="card">
          <h2 className="rx-title">Rx</h2>
          <p className="muted">
            {entry.status === "waiting"
              ? `Call ${entry.ticket} to start the consultation.`
              : `${entry.ticket} was marked as a no-show.`}
          </p>
        </section>
      )}
    </>
  );
}
