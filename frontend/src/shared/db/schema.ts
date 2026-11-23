import type { Db } from "./client";

/** Idempotent schema. Every statement is safe to run on each start. */
const STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS doctors (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    assignment TEXT NOT NULL DEFAULT '',
    room TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS patients (
    id TEXT PRIMARY KEY,
    mrn TEXT NOT NULL UNIQUE,
    first_name TEXT NOT NULL,
    middle_name TEXT,
    last_name TEXT NOT NULL,
    birth_date TEXT,
    sex TEXT,
    phone TEXT,
    allergies TEXT NOT NULL DEFAULT '',
    civil_status TEXT,
    occupation TEXT,
    family_composition TEXT,
    philhealth_member INTEGER NOT NULL DEFAULT 0,
    philhealth_no TEXT,
    registered_via TEXT NOT NULL DEFAULT 'helpdesk',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_patients_name ON patients(last_name, first_name)`,

  `CREATE TABLE IF NOT EXISTS queue_entries (
    id TEXT PRIMARY KEY,
    patient_id TEXT NOT NULL REFERENCES patients(id),
    doctor_id TEXT REFERENCES doctors(id),
    queue_date TEXT NOT NULL,
    ticket_no INTEGER NOT NULL,
    ticket TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'normal',
    status TEXT NOT NULL DEFAULT 'waiting',
    reason TEXT NOT NULL DEFAULT '',
    checked_in_at TEXT NOT NULL,
    called_at TEXT,
    completed_at TEXT,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_queue_date_status ON queue_entries(queue_date, status)`,

  `CREATE TABLE IF NOT EXISTS prescriptions (
    id TEXT PRIMARY KEY,
    patient_id TEXT NOT NULL REFERENCES patients(id),
    queue_id TEXT REFERENCES queue_entries(id),
    subjective TEXT NOT NULL DEFAULT '',
    objective TEXT NOT NULL DEFAULT '',
    assessment TEXT NOT NULL DEFAULT '',
    plan TEXT NOT NULL DEFAULT '',
    prescriber TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft',
    issued_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_rx_patient ON prescriptions(patient_id)`,
  `CREATE INDEX IF NOT EXISTS idx_rx_queue ON prescriptions(queue_id)`,

  `CREATE TABLE IF NOT EXISTS prescription_items (
    id TEXT PRIMARY KEY,
    prescription_id TEXT NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    drug TEXT NOT NULL,
    strength TEXT NOT NULL DEFAULT '',
    form TEXT NOT NULL DEFAULT '',
    dose TEXT NOT NULL DEFAULT '',
    frequency TEXT NOT NULL DEFAULT '',
    duration TEXT NOT NULL DEFAULT '',
    quantity TEXT NOT NULL DEFAULT '',
    instructions TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE INDEX IF NOT EXISTS idx_rx_items ON prescription_items(prescription_id, position)`,

  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
];

export const DEFAULT_SETTINGS: Record<string, string> = {
  clinic_name: "Limay Municipal Health Center",
  clinic_address: "",
  prescriber: "",
  wait_alert_minutes: "30",
  sound: "on",
  native_notifications: "on",
};

async function columnsOf(db: Db, table: string): Promise<Set<string>> {
  const rows = await db.select<{ name: string }>(`PRAGMA table_info(${table})`);
  return new Set(rows.map((r) => r.name));
}

export async function migrate(db: Db): Promise<void> {
  for (const sql of STATEMENTS) await db.execute(sql);

  // Upgrade databases created by earlier versions.
  const queueCols = await columnsOf(db, "queue_entries");
  if (!queueCols.has("doctor_id")) {
    await db.execute(
      `ALTER TABLE queue_entries ADD COLUMN doctor_id TEXT REFERENCES doctors(id)`,
    );
  }

  const patientCols = await columnsOf(db, "patients");
  const patientAdds: [string, string][] = [
    ["middle_name", "TEXT"],
    ["civil_status", "TEXT"],
    ["occupation", "TEXT"],
    ["family_composition", "TEXT"],
    ["philhealth_member", "INTEGER NOT NULL DEFAULT 0"],
    ["philhealth_no", "TEXT"],
    ["registered_via", "TEXT NOT NULL DEFAULT 'helpdesk'"],
  ];
  for (const [name, ddl] of patientAdds) {
    if (!patientCols.has(name))
      await db.execute(`ALTER TABLE patients ADD COLUMN ${name} ${ddl}`);
  }

  // Doctors are described by what they are assigned for, not by specialty.
  const doctorCols = await columnsOf(db, "doctors");
  if (doctorCols.has("specialty") && !doctorCols.has("assignment")) {
    await db.execute(
      `ALTER TABLE doctors RENAME COLUMN specialty TO assignment`,
    );
  }

  // One patient record per PhilHealth number.
  await db.execute(
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_patients_philhealth ON patients(philhealth_no) WHERE philhealth_no IS NOT NULL`,
  );

  // Prescriptions moved to SOAP: diagnosis became assessment, notes became plan.
  const rxCols = await columnsOf(db, "prescriptions");
  for (const name of ["subjective", "objective"]) {
    if (!rxCols.has(name)) {
      await db.execute(
        `ALTER TABLE prescriptions ADD COLUMN ${name} TEXT NOT NULL DEFAULT ''`,
      );
    }
  }
  if (rxCols.has("diagnosis") && !rxCols.has("assessment")) {
    await db.execute(
      `ALTER TABLE prescriptions RENAME COLUMN diagnosis TO assessment`,
    );
  }
  if (rxCols.has("notes") && !rxCols.has("plan")) {
    await db.execute(`ALTER TABLE prescriptions RENAME COLUMN notes TO plan`);
  }
  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_queue_doctor ON queue_entries(doctor_id, queue_date, status)`,
  );

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.execute(
      `INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`,
      [key, value],
    );
  }
}
