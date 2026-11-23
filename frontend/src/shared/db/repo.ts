import { getDb } from './client';
import { DEFAULT_SETTINGS } from './schema';
import { digitsOnly, isValidPin, normalizeName } from '../lib/philhealth';
import { localDateKey, nowIso, ticketLabel, uid } from '../lib/format';
import type {
  AppNotification,
  Doctor,
  FullPrescription,
  NotificationKind,
  Patient,
  Prescription,
  PrescriptionItem,
  Priority,
  QueueEntry,
  QueueRow,
  QueueStatus,
  Settings,
} from '../types';

/* ------------------------------ settings ------------------------------ */

export async function getSettings(): Promise<Settings> {
  const db = await getDb();
  const rows = await db.select<{ key: string; value: string }>(`SELECT key, value FROM settings`);
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value],
  );
}

/* ------------------------------ patients ------------------------------ */

export async function listPatients(): Promise<Patient[]> {
  const db = await getDb();
  return db.select<Patient>(`SELECT * FROM patients ORDER BY last_name, first_name`);
}

export interface NewPatient {
  first_name: string;
  last_name: string;
  birth_date: string | null;
  sex: string | null;
  phone: string | null;
  allergies: string;
  civil_status: string | null;
  occupation: string | null;
  family_composition: string | null;
  philhealth_member: number;
  /** 12 digits, or null when the patient has none on file. */
  philhealth_no: string | null;
}

/** Checks the PIN and that no other patient already has it. Returns the digits to store, or null. */
async function checkedPin(raw: string | null, exceptId?: string): Promise<string | null> {
  if (!raw || !digitsOnly(raw)) return null;
  if (!isValidPin(raw)) throw new Error('A PhilHealth ID number has 12 digits.');
  const pin = digitsOnly(raw);
  const db = await getDb();
  const dup = await db.select<{ n: number }>(
    `SELECT COUNT(*) AS n FROM patients WHERE philhealth_no = ? AND id <> ?`,
    [pin, exceptId ?? ''],
  );
  if ((dup[0]?.n ?? 0) > 0) throw new Error('This PhilHealth ID number is already registered.');
  return pin;
}

/** `via` records where the registration was made: the help desk, or the patient kiosk. */
export async function createPatient(
  input: NewPatient,
  via: 'helpdesk' | 'kiosk' = 'helpdesk',
): Promise<Patient> {
  const db = await getDb();
  const now = nowIso();
  const pin = await checkedPin(input.philhealth_no);
  const patient: Patient = {
    id: uid(),
    mrn: `P-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    ...input,
    philhealth_no: pin,
    philhealth_member: pin ? 1 : input.philhealth_member,
    registered_via: via,
    created_at: now,
    updated_at: now,
  };
  await db.execute(
    `INSERT INTO patients
       (id, mrn, first_name, last_name, birth_date, sex, phone, allergies,
        civil_status, occupation, family_composition, philhealth_member, philhealth_no,
        registered_via, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      patient.id, patient.mrn, patient.first_name, patient.last_name, patient.birth_date,
      patient.sex, patient.phone, patient.allergies, patient.civil_status, patient.occupation,
      patient.family_composition, patient.philhealth_member, patient.philhealth_no,
      patient.registered_via, patient.created_at, patient.updated_at,
    ],
  );
  return patient;
}

export async function getPatient(id: string): Promise<Patient | null> {
  const db = await getDb();
  const rows = await db.select<Patient>(`SELECT * FROM patients WHERE id = ?`, [id]);
  return rows[0] ?? null;
}

/** Patient kiosk sign-in: the name must match the record that owns this PhilHealth ID number. */
export async function findPatientForLogin(
  firstName: string,
  lastName: string,
  pinRaw: string,
): Promise<Patient | null> {
  if (!isValidPin(pinRaw)) return null;
  const db = await getDb();
  const rows = await db.select<Patient>(`SELECT * FROM patients WHERE philhealth_no = ?`, [
    digitsOnly(pinRaw),
  ]);
  const p = rows[0];
  if (!p) return null;
  const same =
    normalizeName(p.first_name) === normalizeName(firstName) &&
    normalizeName(p.last_name) === normalizeName(lastName);
  return same ? p : null;
}

export type PatientProfile = Pick<
  NewPatient,
  'allergies' | 'civil_status' | 'occupation' | 'family_composition' | 'philhealth_member' | 'philhealth_no'
>;

export async function updatePatientProfile(patientId: string, p: PatientProfile): Promise<void> {
  const db = await getDb();
  const pin = await checkedPin(p.philhealth_no, patientId);
  await db.execute(
    `UPDATE patients
     SET allergies = ?, civil_status = ?, occupation = ?, family_composition = ?,
         philhealth_member = ?, philhealth_no = ?, updated_at = ?
     WHERE id = ?`,
    [
      p.allergies, p.civil_status, p.occupation, p.family_composition,
      pin ? 1 : p.philhealth_member, pin, nowIso(), patientId,
    ],
  );
}

/* ------------------------------ doctors ------------------------------- */

export interface DoctorInput {
  code: string;
  name: string;
  assignment: string;
  room: string;
}

export async function listDoctors(): Promise<Doctor[]> {
  const db = await getDb();
  return db.select<Doctor>(`SELECT * FROM doctors ORDER BY active DESC, name`);
}

export async function createDoctor(input: DoctorInput): Promise<Doctor> {
  const db = await getDb();
  const code = input.code.trim().toUpperCase();
  const dup = await db.select<{ n: number }>(`SELECT COUNT(*) AS n FROM doctors WHERE code = ?`, [code]);
  if ((dup[0]?.n ?? 0) > 0) throw new Error(`The ticket code ${code} is already used by another doctor.`);
  const now = nowIso();
  const doctor: Doctor = {
    id: uid(), code, name: input.name.trim(), assignment: input.assignment.trim(),
    room: input.room.trim(), active: 1, created_at: now, updated_at: now,
  };
  await db.execute(
    `INSERT INTO doctors (id, code, name, assignment, room, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
    [doctor.id, doctor.code, doctor.name, doctor.assignment, doctor.room, now, now],
  );
  return doctor;
}

/** The ticket code is not editable: tickets already issued carry it. */
export async function updateDoctor(
  id: string,
  input: Pick<DoctorInput, 'name' | 'assignment' | 'room'>,
): Promise<void> {
  const db = await getDb();
  await db.execute(`UPDATE doctors SET name = ?, assignment = ?, room = ?, updated_at = ? WHERE id = ?`, [
    input.name.trim(), input.assignment.trim(), input.room.trim(), nowIso(), id,
  ]);
}

export async function setDoctorActive(id: string, active: boolean): Promise<void> {
  const db = await getDb();
  await db.execute(`UPDATE doctors SET active = ?, updated_at = ? WHERE id = ?`, [
    active ? 1 : 0, nowIso(), id,
  ]);
}

/* ------------------------------- queue -------------------------------- */

const QUEUE_SELECT = `
  SELECT q.*, p.first_name, p.last_name,
         p.first_name || ' ' || p.last_name AS patient_name,
         p.allergies AS allergies, p.mrn AS mrn,
         d.name AS doctor_name, d.room AS doctor_room
  FROM queue_entries q
  JOIN patients p ON p.id = q.patient_id
  LEFT JOIN doctors d ON d.id = q.doctor_id`;

export async function listQueue(date: string = localDateKey()): Promise<QueueRow[]> {
  const db = await getDb();
  return db.select<QueueRow>(
    `${QUEUE_SELECT} WHERE q.queue_date = ?
     ORDER BY CASE q.priority WHEN 'urgent' THEN 0 ELSE 1 END, q.checked_in_at`,
    [date],
  );
}

export async function checkIn(
  patientId: string,
  doctorId: string,
  priority: Priority,
  reason: string,
): Promise<QueueRow> {
  const db = await getDb();
  const date = localDateKey();

  const docs = await db.select<Doctor>(`SELECT * FROM doctors WHERE id = ?`, [doctorId]);
  const doctor = docs[0];
  if (!doctor) throw new Error('Choose a doctor for this visit.');
  if (!doctor.active) throw new Error(`${doctor.name} is not on duty.`);

  const active = await db.select<{ n: number }>(
    `SELECT COUNT(*) AS n FROM queue_entries
     WHERE patient_id = ? AND queue_date = ? AND status IN ('waiting','called','in_consult')`,
    [patientId, date],
  );
  if ((active[0]?.n ?? 0) > 0) throw new Error('This patient is already in today\u2019s queue.');

  const max = await db.select<{ m: number | null }>(
    `SELECT MAX(ticket_no) AS m FROM queue_entries WHERE queue_date = ? AND doctor_id = ?`,
    [date, doctorId],
  );
  const ticketNo = (max[0]?.m ?? 0) + 1;
  const now = nowIso();
  const entry: QueueEntry = {
    id: uid(),
    patient_id: patientId,
    doctor_id: doctorId,
    queue_date: date,
    ticket_no: ticketNo,
    ticket: ticketLabel(doctor.code, ticketNo),
    priority,
    status: 'waiting',
    reason,
    checked_in_at: now,
    called_at: null,
    completed_at: null,
    updated_at: now,
  };
  await db.execute(
    `INSERT INTO queue_entries
       (id, patient_id, doctor_id, queue_date, ticket_no, ticket, priority, status, reason, checked_in_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entry.id, entry.patient_id, doctorId, entry.queue_date, entry.ticket_no, entry.ticket,
      entry.priority, entry.status, entry.reason, entry.checked_in_at, entry.updated_at,
    ],
  );
  const rows = await db.select<QueueRow>(`${QUEUE_SELECT} WHERE q.id = ?`, [entry.id]);
  return rows[0];
}

export async function setQueueStatus(id: string, status: QueueStatus): Promise<QueueRow> {
  const db = await getDb();
  const now = nowIso();
  if (status === 'called') {
    await db.execute(
      `UPDATE queue_entries SET status = ?, called_at = ?, updated_at = ? WHERE id = ?`,
      [status, now, now, id],
    );
  } else if (status === 'done' || status === 'no_show') {
    await db.execute(
      `UPDATE queue_entries SET status = ?, completed_at = ?, updated_at = ? WHERE id = ?`,
      [status, now, now, id],
    );
  } else {
    await db.execute(`UPDATE queue_entries SET status = ?, updated_at = ? WHERE id = ?`, [
      status, now, id,
    ]);
  }
  const rows = await db.select<QueueRow>(`${QUEUE_SELECT} WHERE q.id = ?`, [id]);
  return rows[0];
}

/** The patient's own words about how they feel today, shown to the doctor as the reason for the visit. */
export async function updateQueueReason(id: string, reason: string): Promise<QueueRow> {
  const db = await getDb();
  await db.execute(`UPDATE queue_entries SET reason = ?, updated_at = ? WHERE id = ?`, [reason, nowIso(), id]);
  const rows = await db.select<QueueRow>(`${QUEUE_SELECT} WHERE q.id = ?`, [id]);
  return rows[0];
}

/** Next waiting patient for one doctor: urgent first, then longest wait. */
export async function nextWaiting(doctorId: string): Promise<QueueRow | null> {
  const db = await getDb();
  const rows = await db.select<QueueRow>(
    `${QUEUE_SELECT} WHERE q.queue_date = ? AND q.doctor_id = ? AND q.status = 'waiting'
     ORDER BY CASE q.priority WHEN 'urgent' THEN 0 ELSE 1 END, q.checked_in_at LIMIT 1`,
    [localDateKey(), doctorId],
  );
  return rows[0] ?? null;
}

/* ---------------------------- prescriptions --------------------------- */

export interface ItemDraft {
  drug: string;
  strength: string;
  form: string;
  dose: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
}

export interface RxDraft {
  id?: string;
  patient_id: string;
  queue_id: string | null;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  prescriber: string;
  items: ItemDraft[];
}

async function loadItems(prescriptionId: string): Promise<PrescriptionItem[]> {
  const db = await getDb();
  return db.select<PrescriptionItem>(
    `SELECT * FROM prescription_items WHERE prescription_id = ? ORDER BY position`,
    [prescriptionId],
  );
}

export async function getPrescription(id: string): Promise<FullPrescription | null> {
  const db = await getDb();
  const rows = await db.select<Prescription>(`SELECT * FROM prescriptions WHERE id = ?`, [id]);
  if (!rows[0]) return null;
  return { ...rows[0], items: await loadItems(id) };
}

export async function getPrescriptionForQueue(queueId: string): Promise<FullPrescription | null> {
  const db = await getDb();
  const rows = await db.select<Prescription>(
    `SELECT * FROM prescriptions WHERE queue_id = ? ORDER BY created_at DESC LIMIT 1`,
    [queueId],
  );
  if (!rows[0]) return null;
  return { ...rows[0], items: await loadItems(rows[0].id) };
}

export async function listPrescriptionsForPatient(patientId: string): Promise<FullPrescription[]> {
  const db = await getDb();
  const rows = await db.select<Prescription>(
    `SELECT * FROM prescriptions WHERE patient_id = ? ORDER BY created_at DESC`,
    [patientId],
  );
  const out: FullPrescription[] = [];
  for (const r of rows) out.push({ ...r, items: await loadItems(r.id) });
  return out;
}

/** Saves a prescription and its items. `issue` marks it as issued. Returns the prescription id. */
export async function savePrescription(draft: RxDraft, issue: boolean): Promise<string> {
  const db = await getDb();
  const now = nowIso();
  const existing = draft.id ? await getPrescription(draft.id) : null;
  const id = existing?.id ?? uid();
  const status = issue ? 'issued' : existing?.status ?? 'draft';
  const issuedAt = issue ? existing?.issued_at ?? now : existing?.issued_at ?? null;

  if (existing) {
    await db.execute(
      `UPDATE prescriptions
       SET subjective = ?, objective = ?, assessment = ?, plan = ?, prescriber = ?,
           status = ?, issued_at = ?, updated_at = ?
       WHERE id = ?`,
      [
        draft.subjective, draft.objective, draft.assessment, draft.plan, draft.prescriber,
        status, issuedAt, now, id,
      ],
    );
    await db.execute(`DELETE FROM prescription_items WHERE prescription_id = ?`, [id]);
  } else {
    await db.execute(
      `INSERT INTO prescriptions
         (id, patient_id, queue_id, subjective, objective, assessment, plan, prescriber,
          status, issued_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, draft.patient_id, draft.queue_id, draft.subjective, draft.objective, draft.assessment,
        draft.plan, draft.prescriber, status, issuedAt, now, now,
      ],
    );
  }

  let position = 0;
  for (const it of draft.items) {
    await db.execute(
      `INSERT INTO prescription_items
         (id, prescription_id, position, drug, strength, form, dose, frequency, duration, quantity, instructions)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uid(), id, position++, it.drug, it.strength, it.form, it.dose, it.frequency,
        it.duration, it.quantity, it.instructions,
      ],
    );
  }
  return id;
}

/* ---------------------------- notifications --------------------------- */

export async function addNotification(
  kind: NotificationKind,
  title: string,
  body: string,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO notifications (id, kind, title, body, read, created_at) VALUES (?, ?, ?, ?, 0, ?)`,
    [uid(), kind, title, body, nowIso()],
  );
}

export async function listNotifications(limit = 50): Promise<AppNotification[]> {
  const db = await getDb();
  return db.select<AppNotification>(
    `SELECT * FROM notifications ORDER BY created_at DESC LIMIT ?`,
    [limit],
  );
}

export async function markAllNotificationsRead(): Promise<void> {
  const db = await getDb();
  await db.execute(`UPDATE notifications SET read = 1 WHERE read = 0`);
}
