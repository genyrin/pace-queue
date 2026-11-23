import { fullName, ageFrom } from "../../../shared/lib/format";
import type { FullPrescription, Patient } from "../../../shared/types";

interface Props {
  patient: Patient;
  history: FullPrescription[];
  onPrint: (rx: FullPrescription) => void;
}

function parseFamilyData(raw: string | null) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return isNaN(d.getTime()) ? iso : d.toLocaleDateString();
  } catch {
    return String(iso);
  }
}

export function HelpDeskPatientDetail({ patient, history, onPrint }: Props) {
  const familyData = parseFamilyData(patient.family_composition);

  return (
    <div className="patient-detail-preview">
      {/* Header Info */}
      <h2
        style={{
          margin: "0 0 0.35rem 0",
          fontSize: "1.35rem",
          color: "var(--text-heading, #1f4d36)",
        }}
      >
        {fullName(patient)}
      </h2>
      <p
        className="muted"
        style={{ margin: "0 0 1.25rem 0", fontSize: "0.9rem" }}
      >
        {patient.mrn} &middot; {ageFrom(patient.birth_date)} &middot;{" "}
        {patient.sex || "Unspecified"} &middot; {patient.phone || "No phone"}{" "}
        &middot; registered at{" "}
        {patient.registered_via === "kiosk"
          ? "the patient kiosk"
          : "the help desk"}
      </p>

      {/* Read-Only Details Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "0.75rem",
          padding: "1rem",
          background: "var(--bg-subtle, #f9fafb)",
          border: "1px solid var(--border, #e5e7eb)",
          borderRadius: "8px",
          marginBottom: "1.5rem",
        }}
      >
        <div>
          <span
            style={{
              fontSize: "0.75rem",
              textTransform: "uppercase",
              color: "var(--muted, #6b7280)",
              fontWeight: 600,
            }}
          >
            Allergies
          </span>
          <p style={{ margin: "0.2rem 0 0 0", fontWeight: 500 }}>
            {patient.allergies || "None reported"}
          </p>
        </div>

        <div>
          <span
            style={{
              fontSize: "0.75rem",
              textTransform: "uppercase",
              color: "var(--muted, #6b7280)",
              fontWeight: 600,
            }}
          >
            Civil Status
          </span>
          <p style={{ margin: "0.2rem 0 0 0", fontWeight: 500 }}>
            {patient.civil_status || "—"}
          </p>
        </div>

        <div>
          <span
            style={{
              fontSize: "0.75rem",
              textTransform: "uppercase",
              color: "var(--muted, #6b7280)",
              fontWeight: 600,
            }}
          >
            Occupation / Work
          </span>
          <p style={{ margin: "0.2rem 0 0 0", fontWeight: 500 }}>
            {patient.occupation || "—"}
          </p>
        </div>

        <div>
          <span
            style={{
              fontSize: "0.75rem",
              textTransform: "uppercase",
              color: "var(--muted, #6b7280)",
              fontWeight: 600,
            }}
          >
            PhilHealth Status
          </span>
          <p style={{ margin: "0.2rem 0 0 0", fontWeight: 500 }}>
            {patient.philhealth_no
              ? `Member (${patient.philhealth_no})`
              : patient.philhealth_member
                ? "Member (No ID entered)"
                : "Non-member"}
          </p>
        </div>

        {/* Education (if present) */}
        {familyData?.education?.school && (
          <div style={{ gridColumn: "1 / -1" }}>
            <span
              style={{
                fontSize: "0.75rem",
                textTransform: "uppercase",
                color: "var(--muted, #6b7280)",
                fontWeight: 600,
              }}
            >
              Education
            </span>
            <p style={{ margin: "0.2rem 0 0 0", fontWeight: 500 }}>
              {familyData.education.school}
              {familyData.education.year_graduated
                ? ` (Graduated: ${familyData.education.year_graduated})`
                : ""}
              {familyData.education.honors
                ? ` — ${familyData.education.honors}`
                : ""}
            </p>
          </div>
        )}

        {/* Family Summary (if present) */}
        {(familyData?.spouse ||
          (familyData?.children && familyData.children.length > 0)) && (
          <div style={{ gridColumn: "1 / -1" }}>
            <span
              style={{
                fontSize: "0.75rem",
                textTransform: "uppercase",
                color: "var(--muted, #6b7280)",
                fontWeight: 600,
              }}
            >
              Family Composition
            </span>
            <p style={{ margin: "0.2rem 0 0 0", fontWeight: 500 }}>
              {familyData.spouse && (
                <span>
                  Spouse: {familyData.spouse.first_name}{" "}
                  {familyData.spouse.last_name} ({familyData.spouse.age || "—"}{" "}
                  y/o, {familyData.spouse.sex}) &middot;{" "}
                </span>
              )}
              {familyData.children && familyData.children.length > 0 && (
                <span>Children: {familyData.children.length}</span>
              )}
            </p>
          </div>
        )}
      </div>

      {/* Prescription History */}
      <h3
        style={{
          fontSize: "1.05rem",
          margin: "0 0 0.75rem 0",
          fontWeight: 600,
        }}
      >
        Prescription History
      </h3>
      {history.length === 0 ? (
        <p className="muted" style={{ fontStyle: "italic", margin: 0 }}>
          No prescriptions yet.
        </p>
      ) : (
        <div className="stack" style={{ gap: "0.75rem" }}>
          {history.map((rx) => (
            <div
              key={rx.id}
              style={{
                border: "1px solid var(--border, #e5e7eb)",
                padding: "0.85rem 1rem",
                borderRadius: "6px",
                background: "var(--bg-surface, #fff)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "0.35rem",
                }}
              >
                <strong style={{ fontSize: "0.95rem" }}>
                  {rx.prescriber || "Prescribing Doctor"}
                </strong>
                <span className="muted" style={{ fontSize: "0.85rem" }}>
                  {formatDate(rx.issued_at || rx.created_at)}
                </span>
              </div>
              <p
                style={{
                  margin: "0 0 0.5rem 0",
                  fontSize: "0.9rem",
                  color: "var(--text-body, #374151)",
                }}
              >
                {rx.assessment || "No diagnosis assessment specified."}
              </p>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span className="muted" style={{ fontSize: "0.8rem" }}>
                  {rx.items?.length ?? 0} medication
                  {(rx.items?.length ?? 0) === 1 ? "" : "s"}
                </span>
                <button className="btn btn-sm" onClick={() => onPrint(rx)}>
                  Print Rx
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
