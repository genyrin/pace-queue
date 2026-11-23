import { useEffect, useMemo, useState } from "react";
import { useApp } from "../../../shared/state/store";
import { usePrint } from "../../../shared/print/PrintHost";
import * as repo from "../../../shared/db/repo";
import { getDb } from "../../../shared/db/client";
import { ageFrom, fullName } from "../../../shared/lib/format";
import { CIVIL_STATUSES } from "../../../shared/lib/options";
import { digitsOnly } from "../../../shared/lib/philhealth";
import type {
  FullPrescription,
  Patient,
  NameSuffix,
  FamilyMember,
} from "../../../shared/types";

const SUFFIX_OPTIONS: NameSuffix[] = [
  "N/A",
  "Jr.",
  "Sr.",
  "II",
  "III",
  "IV",
  "V",
];

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return isNaN(d.getTime()) ? iso : d.toLocaleDateString();
  } catch {
    return String(iso);
  }
}

export function HelpDeskPatients(_props?: { startRegistering?: boolean }) {
  const { patients, settings } = useApp();
  const { print } = usePrint();
  const [term, setTerm] = useState("");
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [history, setHistory] = useState<FullPrescription[]>([]);
  const [localPatients, setLocalPatients] = useState<Patient[]>(patients);

  // --- Edit Form States (Identical structure to PatientRegistration) ---
  const [editFirst, setEditFirst] = useState("");
  const [editMiddle, setEditMiddle] = useState("");
  const [editLast, setEditLast] = useState("");
  const [editInitials, setEditInitials] = useState<NameSuffix>("N/A");
  const [editBirth, setEditBirth] = useState("");
  const [editAge, setEditAge] = useState<number | "">("");
  const [editSex, setEditSex] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editCivil, setEditCivil] = useState("");
  const [editAllergies, setEditAllergies] = useState("");

  // Educational Background
  const [editSchool, setEditSchool] = useState("");
  const [editYearGraduated, setEditYearGraduated] = useState("");
  const [editHonors, setEditHonors] = useState("");

  // Work Information
  const [editWorkType, setEditWorkType] = useState("");
  const [editSalary, setEditSalary] = useState("");

  // Family Composition CRUD
  const [hasSpouse, setHasSpouse] = useState(false);
  const [spouse, setSpouse] = useState<FamilyMember>({
    first_name: "",
    middle_name: "",
    last_name: "",
    initials: "N/A",
    age: "",
    sex: "Female",
  });
  const [children, setChildren] = useState<FamilyMember[]>([]);

  // PhilHealth
  const [editPin, setEditPin] = useState("");
  const [noPin, setNoPin] = useState(false);

  // Status
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    setLocalPatients(patients);
  }, [patients]);

  // Load prescription history whenever a patient is edited
  useEffect(() => {
    if (!editingPatient) {
      setHistory([]);
      return;
    }
    void repo.listPrescriptionsForPatient(editingPatient.id).then(setHistory);
  }, [editingPatient]);

  const list = useMemo(() => {
    const t = term.trim().toLowerCase();
    return t
      ? localPatients.filter((p) =>
          `${fullName(p)} ${p.mrn} ${p.phone ?? ""}`.toLowerCase().includes(t),
        )
      : localPatients;
  }, [localPatients, term]);

  function handleBirthChange(val: string) {
    setEditBirth(val);
    if (!val) {
      setEditAge("");
      return;
    }
    const bDate = new Date(val);
    const today = new Date();
    let calculatedAge = today.getFullYear() - bDate.getFullYear();
    const m = today.getMonth() - bDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < bDate.getDate())) {
      calculatedAge--;
    }
    setEditAge(calculatedAge >= 0 ? calculatedAge : 0);
  }

  function addChild() {
    setChildren((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).slice(2, 9),
        first_name: "",
        middle_name: "",
        last_name: editLast || "",
        initials: "N/A",
        age: "",
        sex: "Male",
      },
    ]);
  }

  function removeChild(index: number) {
    setChildren((prev) => prev.filter((_, i) => i !== index));
  }

  function updateChild(index: number, key: keyof FamilyMember, val: any) {
    setChildren((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [key]: val };
      return copy;
    });
  }

  function startEdit(p: Patient) {
    setEditingPatient(p);
    setEditError(null);

    let parsedFamily: any = null;
    if (p.family_composition) {
      try {
        parsedFamily = JSON.parse(p.family_composition);
      } catch {
        parsedFamily = null;
      }
    }

    if (parsedFamily?.name_details) {
      setEditFirst(parsedFamily.name_details.first_name || "");
      setEditMiddle(parsedFamily.name_details.middle_name || "");
      setEditLast(parsedFamily.name_details.last_name || "");
      setEditInitials(parsedFamily.name_details.initials || "N/A");
    } else {
      setEditFirst(p.first_name || "");
      setEditMiddle("");
      setEditLast(p.last_name || "");
      setEditInitials("N/A");
    }

    setEditBirth(p.birth_date ?? "");
    if (p.birth_date) {
      handleBirthChange(p.birth_date);
    } else {
      setEditAge(parsedFamily?.age ?? "");
    }

    setEditSex(p.sex ?? "");
    setEditPhone(p.phone ?? "");
    setEditCivil(p.civil_status ?? "");
    setEditAllergies(p.allergies ?? "");

    setEditSchool(parsedFamily?.education?.school || "");
    setEditYearGraduated(parsedFamily?.education?.year_graduated || "");
    setEditHonors(parsedFamily?.education?.honors || "");

    if (parsedFamily?.work) {
      setEditWorkType(parsedFamily.work.work_type || "");
      setEditSalary(parsedFamily.work.salary || "");
    } else {
      setEditWorkType(p.occupation || "");
      setEditSalary("");
    }

    if (parsedFamily?.spouse) {
      setHasSpouse(true);
      setSpouse({
        first_name: parsedFamily.spouse.first_name || "",
        middle_name: parsedFamily.spouse.middle_name || "",
        last_name: parsedFamily.spouse.last_name || "",
        initials: parsedFamily.spouse.initials || "N/A",
        age: parsedFamily.spouse.age ?? "",
        sex: parsedFamily.spouse.sex || "Female",
      });
    } else {
      setHasSpouse(false);
      setSpouse({
        first_name: "",
        middle_name: "",
        last_name: "",
        initials: "N/A",
        age: "",
        sex: "Female",
      });
    }

    setChildren(
      Array.isArray(parsedFamily?.children) ? parsedFamily.children : [],
    );

    setEditPin(p.philhealth_no ?? "");
    setNoPin(!p.philhealth_no && p.philhealth_member === 0);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPatient) return;
    if (!editFirst.trim() || !editLast.trim() || !editBirth) {
      setEditError("First name, last name, and date of birth are required.");
      return;
    }

    setEditBusy(true);
    setEditError(null);

    const familyData = {
      spouse: hasSpouse ? spouse : null,
      children,
      education: {
        school: editSchool.trim(),
        year_graduated: editYearGraduated.trim(),
        honors: editHonors.trim(),
      },
      work: {
        work_type: editWorkType.trim(),
        salary: editSalary.trim(),
      },
      name_details: {
        first_name: editFirst.trim(),
        middle_name: editMiddle.trim(),
        last_name: editLast.trim(),
        initials: editInitials,
      },
      age: editAge !== "" ? Number(editAge) : null,
    };

    const formattedFirstName = editMiddle.trim()
      ? `${editFirst.trim()} ${editMiddle.trim()}`
      : editFirst.trim();
    const formattedLastName =
      editInitials !== "N/A"
        ? `${editLast.trim()} ${editInitials}`
        : editLast.trim();
    const occupationString = editWorkType.trim()
      ? editSalary.trim()
        ? `${editWorkType.trim()} (Salary: ${editSalary.trim()})`
        : editWorkType.trim()
      : null;
    const cleanedPin = noPin ? null : digitsOnly(editPin) || null;

    try {
      const db = await getDb();
      await db.execute(
        `UPDATE patients SET
          first_name = ?,
          last_name = ?,
          birth_date = ?,
          sex = ?,
          phone = ?,
          civil_status = ?,
          occupation = ?,
          family_composition = ?,
          allergies = ?,
          philhealth_member = ?,
          philhealth_no = ?,
          updated_at = datetime('now')
        WHERE id = ?`,
        [
          formattedFirstName,
          formattedLastName,
          editBirth || null,
          editSex || null,
          editPhone.trim() || null,
          editCivil || null,
          occupationString,
          JSON.stringify(familyData),
          editAllergies.trim(),
          noPin ? 0 : 1,
          cleanedPin,
          editingPatient.id,
        ],
      );

      setLocalPatients((prev) =>
        prev.map((p) =>
          p.id === editingPatient.id
            ? {
                ...p,
                first_name: formattedFirstName,
                last_name: formattedLastName,
                birth_date: editBirth || null,
                sex: editSex || null,
                phone: editPhone.trim() || null,
                civil_status: editCivil || null,
                occupation: occupationString,
                family_composition: JSON.stringify(familyData),
                allergies: editAllergies.trim(),
                philhealth_member: noPin ? 0 : 1,
                philhealth_no: cleanedPin,
                updated_at: new Date().toISOString(),
              }
            : p,
        ),
      );

      setEditingPatient(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Could not save patient updates.",
      );
    } finally {
      setEditBusy(false);
    }
  }

  return (
    <div style={{ width: "100%", maxWidth: "100%", padding: "0 0.5rem" }}>
      {editingPatient ? (
        /* --- FULL WIDTH EDIT VIEW WITH PRESCRIPTION HISTORY BESIDE IT --- */
        <section
          className="card"
          style={{ width: "100%", padding: "2rem", boxSizing: "border-box" }}
        >
          <header
            className="card-head"
            style={{
              marginBottom: "1rem",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
              <button
                type="button"
                className="btn btn-sm btn-quiet"
                onClick={() => setEditingPatient(null)}
                style={{ fontWeight: 600 }}
              >
                &larr; Back to Directory
              </button>
              <h1 style={{ margin: 0, fontSize: "1.5rem" }}>
                Edit Patient Record
              </h1>
            </div>
            <span className="muted" style={{ fontSize: "0.95rem" }}>
              MRN: <strong>{editingPatient.mrn}</strong>
            </span>
          </header>

          <p className="muted" style={{ marginBottom: "1.75rem" }}>
            Editing patient profile for{" "}
            <strong>{fullName(editingPatient)}</strong>
          </p>

          {/* 2-Column Grid: Form on the Left, Prescription History on the Right */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1.85fr) minmax(320px, 1fr)",
              gap: "2rem",
              alignItems: "start",
            }}
          >
            {/* Left Column: Comprehensive Edit Form */}
            <form onSubmit={handleSaveEdit}>
              {/* 1. Personal Information */}
              <fieldset
                style={{
                  border: "1px solid var(--border, #d9d9d9)",
                  padding: "1.25rem",
                  borderRadius: "8px",
                  marginBottom: "1.5rem",
                  background: "var(--bg-surface, #fff)",
                }}
              >
                <legend
                  style={{
                    fontWeight: 600,
                    padding: "0 0.5rem",
                    color: "var(--text-heading, #1f4d36)",
                  }}
                >
                  Personal Information
                </legend>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "2fr 1.6fr 2fr 1fr",
                    gap: "0.85rem",
                    marginBottom: "1rem",
                  }}
                >
                  <label>
                    First Name *
                    <input
                      value={editFirst}
                      onChange={(e) => setEditFirst(e.target.value)}
                      required
                      autoComplete="off"
                      placeholder="First name"
                    />
                  </label>
                  <label>
                    Middle Name
                    <input
                      value={editMiddle}
                      onChange={(e) => setEditMiddle(e.target.value)}
                      autoComplete="off"
                      placeholder="Middle name"
                    />
                  </label>
                  <label>
                    Last Name *
                    <input
                      value={editLast}
                      onChange={(e) => setEditLast(e.target.value)}
                      required
                      autoComplete="off"
                      placeholder="Last name"
                    />
                  </label>
                  <label>
                    Initials / Suffix *
                    <select
                      value={editInitials}
                      onChange={(e) =>
                        setEditInitials(e.target.value as NameSuffix)
                      }
                    >
                      {SUFFIX_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1.6fr 0.8fr 1.3fr 1.3fr",
                    gap: "0.85rem",
                    marginBottom: "1rem",
                  }}
                >
                  <label>
                    Date of Birth *
                    <input
                      type="date"
                      value={editBirth}
                      onChange={(e) => handleBirthChange(e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Age
                    <input
                      type="number"
                      min="0"
                      value={editAge}
                      onChange={(e) =>
                        setEditAge(
                          e.target.value === "" ? "" : Number(e.target.value),
                        )
                      }
                      placeholder="Age"
                    />
                  </label>
                  <label>
                    Sex
                    <select
                      value={editSex}
                      onChange={(e) => setEditSex(e.target.value)}
                    >
                      <option value="">Choose</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </select>
                  </label>
                  <label>
                    Civil Status
                    <select
                      value={editCivil}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditCivil(val);
                        if (val.toLowerCase() === "married") setHasSpouse(true);
                      }}
                    >
                      <option value="">Choose</option>
                      {CIVIL_STATUSES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1.5fr 2fr",
                    gap: "0.85rem",
                  }}
                >
                  <label>
                    Phone Number
                    <input
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="09XXXXXXXXX"
                    />
                  </label>
                  <label>
                    Allergies
                    <input
                      value={editAllergies}
                      onChange={(e) => setEditAllergies(e.target.value)}
                      placeholder="e.g. Penicillin, Pollen (or None)"
                    />
                  </label>
                </div>
              </fieldset>

              {/* 2. Educational Background */}
              <fieldset
                style={{
                  border: "1px solid var(--border, #d9d9d9)",
                  padding: "1.25rem",
                  borderRadius: "8px",
                  marginBottom: "1.5rem",
                  background: "var(--bg-surface, #fff)",
                }}
              >
                <legend
                  style={{
                    fontWeight: 600,
                    padding: "0 0.5rem",
                    color: "var(--text-heading, #1f4d36)",
                  }}
                >
                  Educational Background
                </legend>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "2.5fr 1.2fr 1.5fr",
                    gap: "0.85rem",
                  }}
                >
                  <label>
                    School / University
                    <input
                      value={editSchool}
                      onChange={(e) => setEditSchool(e.target.value)}
                      placeholder="School or University name"
                    />
                  </label>
                  <label>
                    Year Graduated
                    <input
                      value={editYearGraduated}
                      onChange={(e) => setEditYearGraduated(e.target.value)}
                      placeholder="e.g. 2020"
                    />
                  </label>
                  <label>
                    Honors / Awards
                    <input
                      value={editHonors}
                      onChange={(e) => setEditHonors(e.target.value)}
                      placeholder="e.g. With Honors, None"
                    />
                  </label>
                </div>
              </fieldset>

              {/* 3. Work & Employment */}
              <fieldset
                style={{
                  border: "1px solid var(--border, #d9d9d9)",
                  padding: "1.25rem",
                  borderRadius: "8px",
                  marginBottom: "1.5rem",
                  background: "var(--bg-surface, #fff)",
                }}
              >
                <legend
                  style={{
                    fontWeight: 600,
                    padding: "0 0.5rem",
                    color: "var(--text-heading, #1f4d36)",
                  }}
                >
                  Work & Employment
                </legend>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1.5fr 1.2fr",
                    gap: "0.85rem",
                  }}
                >
                  <label>
                    What type of work? (Occupation)
                    <input
                      value={editWorkType}
                      onChange={(e) => setEditWorkType(e.target.value)}
                      placeholder="e.g. Clerk, Teacher, Self-employed"
                    />
                  </label>
                  <label>
                    Salary / Monthly Income
                    <input
                      value={editSalary}
                      onChange={(e) => setEditSalary(e.target.value)}
                      placeholder="e.g. 20,000 / month"
                    />
                  </label>
                </div>
              </fieldset>

              {/* 4. Family Composition CRUD */}
              <fieldset
                style={{
                  border: "1px solid var(--border, #d9d9d9)",
                  padding: "1.25rem",
                  borderRadius: "8px",
                  marginBottom: "1.5rem",
                  background: "var(--bg-surface, #fff)",
                }}
              >
                <legend
                  style={{
                    fontWeight: 600,
                    padding: "0 0.5rem",
                    color: "var(--text-heading, #1f4d36)",
                  }}
                >
                  Family Composition
                </legend>

                {/* Spouse */}
                <div style={{ marginBottom: "1.25rem" }}>
                  <label
                    className="check"
                    style={{ marginBottom: "0.75rem", cursor: "pointer" }}
                  >
                    <input
                      type="checkbox"
                      checked={hasSpouse}
                      onChange={(e) => setHasSpouse(e.target.checked)}
                    />
                    <strong>
                      {" "}
                      Include Spouse Information (Only one spouse)
                    </strong>
                  </label>

                  {hasSpouse && (
                    <div
                      style={{
                        background: "var(--bg-subtle, #f9fafb)",
                        padding: "1rem",
                        borderRadius: "8px",
                        border: "1px solid var(--border, #eee)",
                        marginTop: "0.5rem",
                      }}
                    >
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "2fr 1.6fr 2fr 1fr",
                          gap: "0.85rem",
                          marginBottom: "0.85rem",
                        }}
                      >
                        <label>
                          Spouse First Name
                          <input
                            value={spouse.first_name}
                            onChange={(e) =>
                              setSpouse({
                                ...spouse,
                                first_name: e.target.value,
                              })
                            }
                            placeholder="First name"
                          />
                        </label>
                        <label>
                          Spouse Middle Name
                          <input
                            value={spouse.middle_name}
                            onChange={(e) =>
                              setSpouse({
                                ...spouse,
                                middle_name: e.target.value,
                              })
                            }
                            placeholder="Middle name"
                          />
                        </label>
                        <label>
                          Spouse Last Name
                          <input
                            value={spouse.last_name}
                            onChange={(e) =>
                              setSpouse({
                                ...spouse,
                                last_name: e.target.value,
                              })
                            }
                            placeholder="Last name"
                          />
                        </label>
                        <label>
                          Initials / Suffix
                          <select
                            value={spouse.initials}
                            onChange={(e) =>
                              setSpouse({
                                ...spouse,
                                initials: e.target.value as NameSuffix,
                              })
                            }
                          >
                            {SUFFIX_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1.5fr",
                          gap: "0.85rem",
                          maxWidth: "400px",
                        }}
                      >
                        <label>
                          Spouse Age
                          <input
                            type="number"
                            min="0"
                            value={spouse.age}
                            onChange={(e) =>
                              setSpouse({
                                ...spouse,
                                age:
                                  e.target.value === ""
                                    ? ""
                                    : Number(e.target.value),
                              })
                            }
                            placeholder="Age"
                          />
                        </label>
                        <label>
                          Spouse Sex
                          <select
                            value={spouse.sex}
                            onChange={(e) =>
                              setSpouse({ ...spouse, sex: e.target.value })
                            }
                          >
                            <option value="Female">Female</option>
                            <option value="Male">Male</option>
                            <option value="Other">Other</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                {/* Children List */}
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "0.75rem",
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>
                      Children ({children.length})
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={addChild}
                    >
                      + Add Child
                    </button>
                  </div>

                  {children.length === 0 ? (
                    <p
                      className="muted"
                      style={{ margin: 0, fontStyle: "italic" }}
                    >
                      No children added yet.
                    </p>
                  ) : (
                    <div className="stack" style={{ gap: "0.85rem" }}>
                      {children.map((child, idx) => (
                        <div
                          key={child.id || idx}
                          style={{
                            background: "var(--bg-subtle, #f9fafb)",
                            padding: "1rem",
                            borderRadius: "8px",
                            border: "1px solid var(--border, #eee)",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              marginBottom: "0.75rem",
                            }}
                          >
                            <span
                              style={{
                                fontWeight: 600,
                                color: "var(--text-heading, #1f4d36)",
                              }}
                            >
                              Child #{idx + 1}
                            </span>
                            <button
                              type="button"
                              className="btn btn-sm btn-quiet"
                              style={{
                                color: "var(--danger, #d32f2f)",
                                fontWeight: 600,
                              }}
                              onClick={() => removeChild(idx)}
                            >
                              ✕ Remove
                            </button>
                          </div>

                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "2fr 1.6fr 2fr 1fr",
                              gap: "0.85rem",
                              marginBottom: "0.85rem",
                            }}
                          >
                            <label>
                              First Name
                              <input
                                value={child.first_name}
                                onChange={(e) =>
                                  updateChild(idx, "first_name", e.target.value)
                                }
                                placeholder="First name"
                              />
                            </label>
                            <label>
                              Middle Name
                              <input
                                value={child.middle_name}
                                onChange={(e) =>
                                  updateChild(
                                    idx,
                                    "middle_name",
                                    e.target.value,
                                  )
                                }
                                placeholder="Middle name"
                              />
                            </label>
                            <label>
                              Last Name
                              <input
                                value={child.last_name}
                                onChange={(e) =>
                                  updateChild(idx, "last_name", e.target.value)
                                }
                                placeholder="Last name"
                              />
                            </label>
                            <label>
                              Initials / Suffix
                              <select
                                value={child.initials}
                                onChange={(e) =>
                                  updateChild(
                                    idx,
                                    "initials",
                                    e.target.value as NameSuffix,
                                  )
                                }
                              >
                                {SUFFIX_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>

                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1fr 1.5fr",
                              gap: "0.85rem",
                              maxWidth: "400px",
                            }}
                          >
                            <label>
                              Age
                              <input
                                type="number"
                                min="0"
                                value={child.age}
                                onChange={(e) =>
                                  updateChild(
                                    idx,
                                    "age",
                                    e.target.value === ""
                                      ? ""
                                      : Number(e.target.value),
                                  )
                                }
                                placeholder="Age"
                              />
                            </label>
                            <label>
                              Sex
                              <select
                                value={child.sex}
                                onChange={(e) =>
                                  updateChild(idx, "sex", e.target.value)
                                }
                              >
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                              </select>
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </fieldset>

              {/* 5. PhilHealth Identification */}
              <div style={{ marginBottom: "1.5rem" }}>
                {!noPin && (
                  <label style={{ marginBottom: "0.5rem", display: "block" }}>
                    PhilHealth ID number
                    <input
                      value={editPin}
                      onChange={(e) => setEditPin(e.target.value)}
                      placeholder="00-000000000-0"
                    />
                  </label>
                )}
                <label className="check" style={{ cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={noPin}
                    onChange={(e) => setNoPin(e.target.checked)}
                  />
                  Patient does not have a PhilHealth ID number
                </label>
              </div>

              {editError && (
                <p
                  className="alert alert-danger"
                  style={{ marginBottom: "1.25rem" }}
                >
                  {editError}
                </p>
              )}

              <div className="actions" style={{ display: "flex", gap: "1rem" }}>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => setEditingPatient(null)}
                  style={{ flex: 1, padding: "0.85rem" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={editBusy}
                  style={{ flex: 2, padding: "0.85rem", fontWeight: 600 }}
                >
                  {editBusy ? "Saving Changes..." : "Save Changes"}
                </button>
              </div>
            </form>

            {/* Right Column: Prescription History Beside Edit */}
            <div
              style={{
                background: "var(--bg-subtle, #f9fafb)",
                border: "1px solid var(--border, #e5e7eb)",
                borderRadius: "8px",
                padding: "1.25rem",
                position: "sticky",
                top: "1rem",
              }}
            >
              <h3
                style={{
                  margin: "0 0 1rem 0",
                  fontSize: "1.15rem",
                  color: "var(--text-heading, #1f4d36)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span>Prescription History</span>
                <span className="pill" style={{ fontSize: "0.75rem" }}>
                  {history.length}
                </span>
              </h3>

              {history.length === 0 ? (
                <p
                  className="muted"
                  style={{
                    fontStyle: "italic",
                    margin: 0,
                    padding: "1.5rem 0",
                    textAlign: "center",
                  }}
                >
                  No prescriptions on record for this patient.
                </p>
              ) : (
                <div
                  className="stack"
                  style={{
                    gap: "0.85rem",
                    maxHeight: "70vh",
                    overflowY: "auto",
                    paddingRight: "0.35rem",
                  }}
                >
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
                        <span className="muted" style={{ fontSize: "0.8rem" }}>
                          {formatDate(rx.issued_at || rx.created_at)}
                        </span>
                      </div>
                      <p
                        style={{
                          margin: "0 0 0.5rem 0",
                          fontSize: "0.88rem",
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
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            print({
                              kind: "prescription",
                              rx,
                              patient: editingPatient,
                              settings,
                            })
                          }
                        >
                          Print Rx
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      ) : (
        /* --- FULL WIDTH DIRECTORY TABLE VIEW (CLICKING NAME DOES NOTHING) --- */
        <section
          className="card"
          style={{ width: "100%", boxSizing: "border-box" }}
        >
          <header className="card-head" style={{ marginBottom: "1rem" }}>
            <h1 style={{ fontSize: "1.45rem", margin: 0 }}>
              Patients Directory
            </h1>
          </header>

          <label style={{ display: "block", marginBottom: "1.25rem" }}>
            Search
            <input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Search by name, MRN, or phone number..."
              style={{ width: "100%", marginTop: "0.35rem" }}
            />
          </label>

          {list.length === 0 ? (
            <p className="empty">
              {localPatients.length === 0
                ? "No registered patients found. Patients register via the Kiosk."
                : "No matching patient records."}
            </p>
          ) : (
            <table className="table" style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>Name</th>
                  <th style={{ textAlign: "left" }}>MRN</th>
                  <th style={{ textAlign: "left" }}>Age</th>
                  <th style={{ textAlign: "left" }}>Phone</th>
                  <th style={{ width: "60px", textAlign: "center" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {/* Name is unclickable plain text */}
                      <span
                        style={{
                          fontWeight: 600,
                          color: "var(--text-body, #1f2937)",
                        }}
                      >
                        {fullName(p)}
                      </span>
                      {p.registered_via === "kiosk" && (
                        <span
                          className="pill"
                          style={{ marginLeft: "0.5rem", fontSize: "0.75rem" }}
                        >
                          Kiosk
                        </span>
                      )}
                    </td>
                    <td>{p.mrn}</td>
                    <td>{ageFrom(p.birth_date)}</td>
                    <td>{p.phone || "—"}</td>
                    <td style={{ textAlign: "center" }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{
                          minWidth: "34px",
                          fontWeight: "bold",
                          fontSize: "1.05rem",
                          padding: "0.2rem 0.65rem",
                          lineHeight: 1,
                          cursor: "pointer",
                        }}
                        title="Edit patient"
                        onClick={() => startEdit(p)}
                      >
                        &gt;
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}
