import { useEffect, useState } from "react";
import { useApp } from "../../../shared/state/store";
import { getDb } from "../../../shared/db/client";
import type { Doctor } from "../../../shared/types";
import type { DoctorInput } from "../../../shared/db/repo";

interface FormState {
  name: string;
  consultation_type: string;
  shift: string;
}

const EMPTY: FormState = {
  name: "",
  consultation_type: "",
  shift: "",
};

const COMMON_CONSULTATIONS = [
  "General Consultation",
  "Pediatrics",
  "Prenatal / OB-GYN",
  "Dental",
  "Internal Medicine",
  "Family Medicine",
];

const COMMON_SHIFTS = [
  "Morning Shift (8:00 AM - 12:00 PM)",
  "Afternoon Shift (1:00 PM - 5:00 PM)",
  "Evening Shift (5:00 PM - 9:00 PM)",
  "Full Day (8:00 AM - 5:00 PM)",
];

// Automatically ensures the SQLite table has the required assignment column
async function ensureDoctorSchema() {
  try {
    const db = await getDb();
    await db.execute(
      "ALTER TABLE doctors ADD COLUMN assignment TEXT DEFAULT ''",
    );
  } catch {
    // Column already exists, safe to ignore
  }
}

function getNextDoctorCode(name: string, existingDoctors: Doctor[]): string {
  const existingCodes = new Set(
    existingDoctors.map((d) => d.code.toUpperCase()),
  );
  const cleanWords = name
    .replace(/^(dr|dr\.)\s+/i, "")
    .trim()
    .split(/\s+/);
  const candidate = (
    cleanWords[cleanWords.length - 1]?.[0] ||
    cleanWords[0]?.[0] ||
    ""
  ).toUpperCase();
  if (candidate && !existingCodes.has(candidate)) {
    return candidate;
  }

  for (let i = 0; i < 26; i++) {
    const letter = String.fromCharCode(65 + i);
    if (!existingCodes.has(letter)) return letter;
  }

  for (let i = 1; i <= 99; i++) {
    const fallback = `D${i}`;
    if (!existingCodes.has(fallback)) return fallback;
  }

  return "D";
}

export function HelpDeskDoctors() {
  const { doctors, queue, addDoctor, editDoctor, setDoctorOnDuty } = useApp();
  const [editing, setEditing] = useState<Doctor | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState<string | null>(null);

  // Run migration on component mount
  useEffect(() => {
    void ensureDoctorSchema();
  }, []);

  const set = (k: keyof FormState, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  function startEdit(d: Doctor) {
    setEditing(d);
    setForm({
      name: d.name,
      consultation_type: d.assignment || "",
      shift: d.room || "",
    });
    setError(null);
  }

  function reset() {
    setEditing(null);
    setForm(EMPTY);
    setError(null);
  }

  async function submit() {
    if (!form.name.trim()) return setError("Enter the doctor\u2019s name.");
    if (!form.consultation_type.trim()) {
      return setError(
        "Enter or select what type of consultation they are doing.",
      );
    }
    if (!form.shift.trim()) {
      return setError("Enter or select what shift they are assigned to.");
    }

    try {
      // Ensure the column is present before inserting or updating
      await ensureDoctorSchema();

      const doctorCode = editing
        ? editing.code
        : getNextDoctorCode(form.name, doctors);

      const payload: DoctorInput = {
        code: doctorCode,
        name: form.name.trim(),
        assignment: form.consultation_type.trim(),
        room: form.shift.trim(),
      };

      if (editing) {
        await editDoctor(editing.id, {
          name: payload.name,
          assignment: payload.assignment,
          room: payload.room,
        });
      } else {
        await addDoctor(payload);
      }
      reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the doctor.");
    }
  }

  return (
    <div className="patients-layout">
      {/* Doctors List */}
      <section className="card">
        <header className="card-head">
          <h1>Doctors</h1>
        </header>

        {doctors.length === 0 ? (
          <p className="empty">
            No doctors yet. Add the first one using the form on the right.
          </p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Doctor</th>
                <th>Consultation Type</th>
                <th>Shift</th>
                <th>Waiting</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {doctors.map((d) => (
                <tr key={d.id}>
                  <td>
                    <strong>{d.name}</strong>
                  </td>
                  <td>{d.assignment}</td>
                  <td>{d.room || "—"}</td>
                  <td>
                    {
                      queue.filter(
                        (q) => q.doctor_id === d.id && q.status === "waiting",
                      ).length
                    }
                  </td>
                  <td>
                    <span
                      className={`pill ${d.active ? "pill-issued" : "pill-draft"}`}
                    >
                      {d.active ? "On duty" : "Off duty"}
                    </span>
                  </td>
                  <td className="actions">
                    <button className="btn btn-sm" onClick={() => startEdit(d)}>
                      Edit
                    </button>
                    <button
                      className="btn btn-sm"
                      onClick={() => void setDoctorOnDuty(d.id, !d.active)}
                    >
                      {d.active ? "Set off duty" : "Set on duty"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Add / Edit Doctor Form */}
      <section className="card">
        <h2>{editing ? `Edit ${editing.name}` : "Add a Doctor"}</h2>
        <div className="stack">
          <label>
            Doctor Name
            <input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Dr. Maria Santos, MD"
            />
          </label>

          <label>
            Type of Consultation
            <input
              list="consultation-types"
              value={form.consultation_type}
              onChange={(e) => set("consultation_type", e.target.value)}
              placeholder="e.g. General Consultation, Pediatrics"
            />
            <datalist id="consultation-types">
              {COMMON_CONSULTATIONS.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>

          <label>
            Assigned Shift
            <input
              list="doctor-shifts"
              value={form.shift}
              onChange={(e) => set("shift", e.target.value)}
              placeholder="e.g. Morning Shift (8:00 AM - 12:00 PM)"
            />
            <datalist id="doctor-shifts">
              {COMMON_SHIFTS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>

          {error && (
            <p className="alert alert-danger" role="alert">
              {error}
            </p>
          )}

          <div className="actions" style={{ marginTop: "0.75rem" }}>
            {editing && (
              <button className="btn btn-quiet" onClick={reset}>
                Cancel
              </button>
            )}
            <button className="btn btn-primary" onClick={() => void submit()}>
              {editing ? "Save changes" : "Add doctor"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
