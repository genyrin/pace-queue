import { ageFrom, fullName } from "../../../shared/lib/format";
import { maskPin } from "../../../shared/lib/philhealth";
import type { FamilyMember, Patient } from "../../../shared/types";

interface ParsedFamilyData {
  spouse?: FamilyMember | null;
  children?: FamilyMember[];
  education?: {
    school?: string;
    year_graduated?: string;
    honors?: string;
  };
  work?: {
    work_type?: string;
    salary?: string;
  };
  age?: number | null;
}

function parseFamilyComposition(raw: string | null): {
  structured: ParsedFamilyData | null;
  plainText: string | null;
} {
  if (!raw || !raw.trim()) return { structured: null, plainText: null };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
    ) {
      return { structured: parsed as ParsedFamilyData, plainText: null };
    }
  } catch {
    // Legacy or help-desk plain-text entry
  }
  return { structured: null, plainText: raw.trim() };
}

function formatMemberName(m: FamilyMember): string {
  return [
    m.first_name,
    m.middle_name,
    m.last_name,
    m.initials && m.initials !== "N/A" ? m.initials : "",
  ]
    .map((s) => (s ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

function formatBirthDate(iso: string | null): string {
  if (!iso) return "Not recorded";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/** "Personal Information": patient details, education/work, and structured family composition. */
export function PatientInfoPanel({ patient }: { patient: Patient }) {
  const { structured, plainText } = parseFamilyComposition(
    patient.family_composition,
  );

  const computedAge =
    ageFrom(patient.birth_date) ||
    (structured?.age != null ? `${structured.age} yrs` : "Not recorded");

  const workSummary = structured?.work?.work_type
    ? structured.work.salary
      ? `${structured.work.work_type} (${structured.work.salary})`
      : structured.work.work_type
    : patient.occupation || "Not recorded";

  const edu = structured?.education;
  const hasEducation = Boolean(
    edu?.school || edu?.year_graduated || edu?.honors,
  );

  const spouse = structured?.spouse ?? null;
  const spouseName = spouse ? formatMemberName(spouse) : "";
  const children = Array.isArray(structured?.children)
    ? structured.children.filter(
        (c) => formatMemberName(c) !== "" || c.age !== "",
      )
    : [];

  return (
    <section className="card">
      <h2 className="pace-h">Personal Information</h2>

      <dl className="info">
        <dt>Name:</dt>
        <dd>{fullName(patient)}</dd>

        <dt>Patient ID (MRN):</dt>
        <dd>{patient.mrn}</dd>

        <dt>Date of birth:</dt>
        <dd>{formatBirthDate(patient.birth_date)}</dd>

        <dt>Age:</dt>
        <dd>{computedAge}</dd>

        <dt>Sex:</dt>
        <dd>{patient.sex || "Not recorded"}</dd>

        <dt>Civil status:</dt>
        <dd>{patient.civil_status || "Not recorded"}</dd>

        <dt>Phone:</dt>
        <dd>{patient.phone || "Not recorded"}</dd>

        <dt>Occupation:</dt>
        <dd>{workSummary}</dd>

        {hasEducation && (
          <>
            <dt>Education:</dt>
            <dd>
              {[
                edu?.school,
                edu?.year_graduated ? `Class of ${edu.year_graduated}` : "",
                edu?.honors && edu.honors.toLowerCase() !== "none"
                  ? edu.honors
                  : "",
              ]
                .filter(Boolean)
                .join(" • ")}
            </dd>
          </>
        )}

        <dt>PhilHealth ID:</dt>
        <dd>
          {patient.philhealth_no
            ? maskPin(patient.philhealth_no)
            : patient.philhealth_member
              ? "Member, number not on file"
              : "Not a member"}
        </dd>

        <dt>Allergies:</dt>
        <dd>{patient.allergies || "None recorded"}</dd>
      </dl>

      {/* Family Composition */}
      <div
        style={{
          marginTop: "1.25rem",
          paddingTop: "1rem",
          borderTop: "1px solid var(--border, #d9d9d9)",
        }}
      >
        <h3
          style={{
            margin: "0 0 0.75rem",
            fontSize: "1rem",
            fontWeight: 600,
            color: "var(--text-heading, #1f4d36)",
          }}
        >
          Family Composition
        </h3>

        {plainText && <p style={{ margin: 0 }}>{plainText}</p>}

        {!plainText && !structured && (
          <p className="muted" style={{ margin: 0 }}>
            Not recorded
          </p>
        )}

        {structured && (
          <div style={{ display: "grid", gap: "0.85rem" }}>
            {/* Spouse */}
            <div
              style={{
                background: "var(--bg-subtle, #f9fafb)",
                border: "1px solid var(--border, #e5e7eb)",
                borderRadius: "8px",
                padding: "0.75rem 1rem",
              }}
            >
              <div
                style={{
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  marginBottom: "0.25rem",
                }}
              >
                Spouse
              </div>
              {spouse && spouseName ? (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                    flexWrap: "wrap",
                  }}
                >
                  <span>{spouseName}</span>
                  <span className="muted">
                    {[
                      spouse.age !== "" && spouse.age != null
                        ? `${spouse.age} yrs`
                        : "",
                      spouse.sex || "",
                    ]
                      .filter(Boolean)
                      .join(" • ") || "—"}
                  </span>
                </div>
              ) : (
                <span className="muted">None recorded</span>
              )}
            </div>

            {/* Children */}
            <div
              style={{
                background: "var(--bg-subtle, #f9fafb)",
                border: "1px solid var(--border, #e5e7eb)",
                borderRadius: "8px",
                padding: "0.75rem 1rem",
              }}
            >
              <div
                style={{
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  marginBottom: "0.5rem",
                }}
              >
                Children ({children.length})
              </div>

              {children.length === 0 ? (
                <span className="muted">No children recorded</span>
              ) : (
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "0.92rem",
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        textAlign: "left",
                        borderBottom: "1px solid var(--border, #e5e7eb)",
                      }}
                    >
                      <th style={{ padding: "0.35rem 0.25rem" }}>#</th>
                      <th style={{ padding: "0.35rem 0.25rem" }}>Name</th>
                      <th style={{ padding: "0.35rem 0.25rem" }}>Age</th>
                      <th style={{ padding: "0.35rem 0.25rem" }}>Sex</th>
                    </tr>
                  </thead>
                  <tbody>
                    {children.map((child, idx) => (
                      <tr
                        key={child.id || idx}
                        style={{
                          borderBottom:
                            idx < children.length - 1
                              ? "1px solid var(--border, #eee)"
                              : "none",
                        }}
                      >
                        <td style={{ padding: "0.4rem 0.25rem" }}>{idx + 1}</td>
                        <td style={{ padding: "0.4rem 0.25rem" }}>
                          {formatMemberName(child) || "—"}
                        </td>
                        <td style={{ padding: "0.4rem 0.25rem" }}>
                          {child.age !== "" && child.age != null
                            ? `${child.age}`
                            : "—"}
                        </td>
                        <td style={{ padding: "0.4rem 0.25rem" }}>
                          {child.sex || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>

      <p className="muted" style={{ marginTop: "1rem", marginBottom: 0 }}>
        To change any of this, please tell the help desk.
      </p>
    </section>
  );
}
