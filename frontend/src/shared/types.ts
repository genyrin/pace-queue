export type Priority = "normal" | "urgent";
export type QueueStatus =
  | "waiting"
  | "called"
  | "in_consult"
  | "done"
  | "no_show";
export type RxStatus = "draft" | "issued";
export type NotificationKind =
  | "call"
  | "urgent"
  | "queue"
  | "prescription"
  | "wait"
  | "registration"
  | "system";

export type NameSuffix = "N/A" | "Jr." | "Sr." | "II" | "III" | "IV" | "V";

export interface FamilyMember {
  id?: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  initials: NameSuffix | string;
  age: number | "";
  sex: "Male" | "Female" | "Other" | string;
}

export interface FamilyComposition {
  spouse: FamilyMember | null;
  children: FamilyMember[];
}

export interface Patient {
  id: string;
  mrn: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  birth_date: string | null;
  sex: string | null;
  phone: string | null;
  allergies: string;
  civil_status: string | null;
  occupation: string | null;
  family_composition: string | null;
  philhealth_member: number;
  philhealth_no: string | null;
  registered_via: "helpdesk" | "kiosk";
  created_at: string;
  updated_at: string;
}

export interface Doctor {
  id: string;
  code: string;
  name: string;
  assignment: string; // Type of consultation (e.g. General, Pediatrics)
  room: string; // Shift assigned (e.g. Morning 8AM-12PM)
  active: number;
  created_at: string;
  updated_at: string;
}

export interface QueueEntry {
  id: string;
  patient_id: string;
  doctor_id: string | null;
  queue_date: string;
  ticket_no: number;
  ticket: string;
  priority: Priority;
  status: QueueStatus;
  reason: string;
  checked_in_at: string;
  called_at: string | null;
  completed_at: string | null;
  updated_at: string;
}

export interface QueueRow extends QueueEntry {
  first_name: string;
  last_name: string;
  patient_name: string;
  allergies: string;
  mrn: string;
  doctor_name: string | null;
  doctor_room: string | null;
}

export interface Prescription {
  id: string;
  patient_id: string;
  queue_id: string | null;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  prescriber: string;
  status: RxStatus;
  issued_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrescriptionItem {
  id: string;
  prescription_id: string;
  position: number;
  drug: string;
  strength: string;
  form: string;
  dose: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
}

export interface FullPrescription extends Prescription {
  items: PrescriptionItem[];
}

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  read: number;
  created_at: string;
}

export type Settings = Record<string, string>;
