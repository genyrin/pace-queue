import { useState } from "react";
import { useApp } from "../../../shared/state/store";
import { CIVIL_STATUSES } from "../../../shared/lib/options";
import { digitsOnly, isValidPin } from "../../../shared/lib/philhealth";
import type { Patient, NameSuffix, FamilyMember } from "../../../shared/types";
import type { NewPatient } from "../../../shared/db/repo";

const SUFFIX_OPTIONS: NameSuffix[] = [
  "N/A",
  "Jr.",
  "Sr.",
  "II",
  "III",
  "IV",
  "V",
];

interface Props {
  /** Called with the new patient when they have a PhilHealth ID, so they are signed in right away. */
  onRegistered: (patient: Patient) => void;
  onBack: () => void;
}

export function PatientRegistration({ onRegistered, onBack }: Props) {
  const { selfRegister } = useApp();

  // 1. Personal Details
  const [first, setFirst] = useState("");
  const [middle, setMiddle] = useState("");
  const [last, setLast] = useState("");
  const [initials, setInitials] = useState<NameSuffix>("N/A");
  const [birth, setBirth] = useState("");
  const [age, setAge] = useState<number | "">("");
  const [sex, setSex] = useState("");
  const [phone, setPhone] = useState("");
  const [civil, setCivil] = useState("");
  const [allergies, setAllergies] = useState("");

  // 2. Educational Background
  const [school, setSchool] = useState("");
  const [yearGraduated, setYearGraduated] = useState("");
  const [honors, setHonors] = useState("");

  // 3. Work Details
  const [workType, setWorkType] = useState("");
  const [salary, setSalary] = useState("");

  // 4. Family Composition CRUD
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

  // 5. PhilHealth
  const [pin, setPin] = useState("");
  const [noPin, setNoPin] = useState(false);

  // Status
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [doneWithoutPin, setDoneWithoutPin] = useState(false);

  function handleBirthChange(val: string) {
    setBirth(val);
    if (!val) {
      setAge("");
      return;
    }
    const bDate = new Date(val);
    const today = new Date();
    let calculatedAge = today.getFullYear() - bDate.getFullYear();
    const m = today.getMonth() - bDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < bDate.getDate())) {
      calculatedAge--;
    }
    setAge(calculatedAge >= 0 ? calculatedAge : 0);
  }

  function addChild() {
    setChildren((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).slice(2, 9),
        first_name: "",
        middle_name: "",
        last_name: last || "",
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

  async function submit() {
    if (!first.trim() || !last.trim() || !birth) {
      setError("Please enter your first name, last name, and date of birth.");
      return;
    }
    if (!noPin && !isValidPin(pin)) {
      setError(
        "A PhilHealth ID number has 12 digits. If you do not have one, tick the box below.",
      );
      return;
    }

    setBusy(true);
    setError(null);

    const familyData = {
      spouse: hasSpouse ? spouse : null,
      children,
      education: {
        school: school.trim(),
        year_graduated: yearGraduated.trim(),
        honors: honors.trim(),
      },
      work: {
        work_type: workType.trim(),
        salary: salary.trim(),
      },
      name_details: {
        first_name: first.trim(),
        middle_name: middle.trim(),
        last_name: last.trim(),
        initials,
      },
      age: age !== "" ? Number(age) : null,
    };

    const formattedFirstName = middle.trim()
      ? `${first.trim()} ${middle.trim()}`
      : first.trim();
    const formattedLastName =
      initials !== "N/A" ? `${last.trim()} ${initials}` : last.trim();
    const occupationString = workType.trim()
      ? salary.trim()
        ? `${workType.trim()} (Salary: ${salary.trim()})`
        : workType.trim()
      : null;

    const payload: NewPatient = {
      first_name: formattedFirstName,
      middle_name: middle.trim(),
      last_name: formattedLastName,
      birth_date: birth,
      sex: sex || null,
      phone: phone.trim() || null,
      allergies: allergies.trim(),
      civil_status: civil || null,
      occupation: occupationString,
      family_composition: JSON.stringify(familyData),
      philhealth_member: noPin ? 0 : 1,
      philhealth_no: noPin ? null : digitsOnly(pin),
    };

    try {
      const patient = await selfRegister(payload);
      if (noPin) setDoneWithoutPin(true);
      else onRegistered(patient);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not register you. Please see the help desk.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (doneWithoutPin) {
    return (
      <section
        className="card kiosk-login"
        style={{ maxWidth: "640px", margin: "2rem auto" }}
      >
        <h2 className="pace-h">You are registered</h2>
        <p>
          Your details were sent to the help desk. Without a PhilHealth ID
          number you cannot sign in on this screen, so please proceed to the
          help desk to join the queue.
        </p>
        <button className="pace-btn" onClick={onBack}>
          Back
        </button>
      </section>
    );
  }

  return (
    <section
      className="card kiosk-register"
      style={{
        maxWidth: "960px",
        width: "95%",
        margin: "1.5rem auto",
        padding: "2rem 2.5rem",
      }}
    >
      <h2 className="pace-h">Patient Registration</h2>
      <p className="muted" style={{ marginBottom: "1.5rem" }}>
        Please enter your complete information below.
      </p>

      {/* 1. Personal Information */}
      <fieldset
        style={{
          border: "1px solid var(--border, #d9d9d9)",
          padding: "1.25rem",
          borderRadius: "8px",
          marginBottom: "1.5rem",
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

        {/* Row 1: First, Middle, Last, Initials side by side */}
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
              value={first}
              onChange={(e) => setFirst(e.target.value)}
              required
              autoComplete="off"
              placeholder="First name"
            />
          </label>
          <label>
            Middle Name
            <input
              value={middle}
              onChange={(e) => setMiddle(e.target.value)}
              autoComplete="off"
              placeholder="Middle name"
            />
          </label>
          <label>
            Last Name *
            <input
              value={last}
              onChange={(e) => setLast(e.target.value)}
              required
              autoComplete="off"
              placeholder="Last name"
            />
          </label>
          <label>
            Initials / Suffix *
            <select
              value={initials}
              onChange={(e) => setInitials(e.target.value as NameSuffix)}
            >
              {SUFFIX_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Row 2: Date of Birth, Age, Sex, Civil Status */}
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
              value={birth}
              onChange={(e) => handleBirthChange(e.target.value)}
              required
            />
          </label>
          <label>
            Age
            <input
              type="number"
              min="0"
              value={age}
              onChange={(e) =>
                setAge(e.target.value === "" ? "" : Number(e.target.value))
              }
              placeholder="Age"
            />
          </label>
          <label>
            Sex
            <select value={sex} onChange={(e) => setSex(e.target.value)}>
              <option value="">Choose</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </label>
          <label>
            Civil Status
            <select
              value={civil}
              onChange={(e) => {
                const val = e.target.value;
                setCivil(val);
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

        {/* Row 3: Phone & Allergies */}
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
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09XXXXXXXXX"
            />
          </label>
          <label>
            Allergies
            <input
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              placeholder="e.g. Penicillin, Pollen (or None)"
            />
          </label>
        </div>
      </fieldset>

      {/* 2. Educational Background in a single row */}
      <fieldset
        style={{
          border: "1px solid var(--border, #d9d9d9)",
          padding: "1.25rem",
          borderRadius: "8px",
          marginBottom: "1.5rem",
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
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder="School or University name"
            />
          </label>
          <label>
            Year Graduated
            <input
              value={yearGraduated}
              onChange={(e) => setYearGraduated(e.target.value)}
              placeholder="e.g. 2020"
            />
          </label>
          <label>
            Honors / Awards
            <input
              value={honors}
              onChange={(e) => setHonors(e.target.value)}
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
              value={workType}
              onChange={(e) => setWorkType(e.target.value)}
              placeholder="e.g. Clerk, Teacher, Self-employed"
            />
          </label>
          <label>
            Salary / Monthly Income
            <input
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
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
            <strong> Include Spouse Information (Only one spouse)</strong>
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
                      setSpouse({ ...spouse, first_name: e.target.value })
                    }
                    placeholder="First name"
                  />
                </label>
                <label>
                  Spouse Middle Name
                  <input
                    value={spouse.middle_name}
                    onChange={(e) =>
                      setSpouse({ ...spouse, middle_name: e.target.value })
                    }
                    placeholder="Middle name"
                  />
                </label>
                <label>
                  Spouse Last Name
                  <input
                    value={spouse.last_name}
                    onChange={(e) =>
                      setSpouse({ ...spouse, last_name: e.target.value })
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
                          e.target.value === "" ? "" : Number(e.target.value),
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

        {/* Children CRUD List */}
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
            <button type="button" className="btn btn-sm" onClick={addChild}>
              + Add Child
            </button>
          </div>

          {children.length === 0 ? (
            <p className="muted" style={{ margin: 0, fontStyle: "italic" }}>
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

                  {/* Child Name Row */}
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
                          updateChild(idx, "middle_name", e.target.value)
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

                  {/* Child Age and Sex */}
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
                            e.target.value === "" ? "" : Number(e.target.value),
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
      <div style={{ marginBottom: "1.25rem" }}>
        {!noPin && (
          <label style={{ marginBottom: "0.5rem", display: "block" }}>
            PhilHealth ID number
            <input
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              autoComplete="off"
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
          I do not have a PhilHealth ID number
        </label>
      </div>

      {error && (
        <p
          className="alert alert-danger"
          role="alert"
          style={{ marginBottom: "1.25rem" }}
        >
          {error}
        </p>
      )}

      <button
        className="pace-btn"
        disabled={busy}
        onClick={() => void submit()}
        style={{
          width: "100%",
          padding: "0.85rem",
          fontSize: "1.05rem",
          fontWeight: 600,
        }}
      >
        {busy ? "Registering..." : "REGISTER"}
      </button>

      <p className="muted" style={{ marginTop: "1rem", textAlign: "center" }}>
        Already registered?{" "}
        <button className="link" onClick={onBack}>
          Sign in
        </button>
      </p>
    </section>
  );
}
