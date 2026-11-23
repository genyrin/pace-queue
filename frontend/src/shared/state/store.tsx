import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as repo from "../db/repo";
import { getDb, getServerUrl } from "../db/client";
import { chime, nativeNotify } from "../lib/notify";
import { minutesSince, uid } from "../lib/format";
import type {
  AppNotification,
  Doctor,
  NotificationKind,
  Patient,
  Priority,
  QueueRow,
  Settings,
} from "../types";
import type { DoctorInput, NewPatient } from "../db/repo";

export interface Toast {
  id: string;
  title: string;
  body: string;
  tone: "info" | "alert";
}

interface PushOptions {
  kind: NotificationKind;
  title: string;
  body: string;
  native?: boolean;
  sound?: boolean;
  tone?: "info" | "alert";
}

interface AppContextValue {
  ready: boolean;
  error: string | null;
  settings: Settings;
  patients: Patient[];
  doctors: Doctor[];
  queue: QueueRow[];
  notifications: AppNotification[];
  unread: number;
  toasts: Toast[];
  dismissToast: (id: string) => void;
  refresh: () => Promise<void>;
  push: (n: PushOptions) => Promise<void>;
  registerPatient: (input: NewPatient) => Promise<Patient>;
  /** Registration done by the patient on the kiosk. It shows up in the help desk automatically. */
  selfRegister: (input: NewPatient) => Promise<Patient>;
  addDoctor: (input: DoctorInput) => Promise<void>;
  editDoctor: (
    id: string,
    input: Pick<DoctorInput, "name" | "assignment" | "room">,
  ) => Promise<void>;
  setDoctorOnDuty: (id: string, active: boolean) => Promise<void>;
  checkInPatient: (
    patientId: string,
    doctorId: string,
    priority: Priority,
    reason: string,
  ) => Promise<QueueRow>;
  saveConcern: (entryId: string, concern: string) => Promise<void>;
  callNext: (doctorId: string) => Promise<void>;
  recall: (id: string) => Promise<void>;
  startConsult: (id: string) => Promise<void>;
  finish: (id: string) => Promise<void>;
  markNoShow: (id: string) => Promise<void>;
  markNotificationsRead: () => Promise<void>;
  saveSettings: (values: Settings) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <AppProvider>");
  return ctx;
}

export function AppProvider({
  children,
  pollMs = 15000,
  alerts = true,
  loadPatients = true,
}: {
  children: ReactNode;
  /** How often to re-read the database. Screens that must stay live poll faster. */
  pollMs?: number;
  /** Only one window (the help desk) should raise long-wait alerts. */
  alerts?: boolean;
  /** The patient kiosk does not load the patient list; it looks up one patient at sign-in. */
  loadPatients?: boolean;
}) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>({});
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [queue, setQueue] = useState<QueueRow[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const settingsRef = useRef<Settings>({});
  const waitAlerted = useRef<Set<string>>(new Set());

  const refresh = useCallback(async () => {
    const [s, p, d, q, n] = await Promise.all([
      repo.getSettings(),
      loadPatients ? repo.listPatients() : Promise.resolve([] as Patient[]),
      repo.listDoctors(),
      repo.listQueue(),
      repo.listNotifications(),
    ]);
    settingsRef.current = s;
    setSettings(s);
    setPatients(p);
    setDoctors(d);
    setQueue(q);
    setNotifications(n);
  }, [loadPatients]);

  // Tells the other windows (TV, doctor, kiosk) on the same browser/machine that the database changed.
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel("pace-queue");
    ch.onmessage = () => void refresh();
    channel.current = ch;
    return () => {
      ch.close();
      channel.current = null;
    };
  }, [refresh]);

  // Real-time sync across all PCs/tablets/TVs connected to the Host SQLite server.
  useEffect(() => {
    if (!ready) return;
    const es = new EventSource(`${getServerUrl()}/api/events`);
    es.onmessage = () => void refresh();
    return () => es.close();
  }, [ready, refresh]);

  const afterWrite = useCallback(async () => {
    await refresh();
    channel.current?.postMessage("changed");
  }, [refresh]);

  const dismissToast = useCallback((id: string) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const push = useCallback(
    async (n: PushOptions) => {
      await repo.addNotification(n.kind, n.title, n.body);
      const id = uid();
      setToasts((t) => [
        ...t.slice(-3),
        { id, title: n.title, body: n.body, tone: n.tone ?? "info" },
      ]);
      window.setTimeout(() => dismissToast(id), 7000);
      if (n.sound && settingsRef.current.sound !== "off") chime();
      if (n.native && settingsRef.current.native_notifications !== "off") {
        void nativeNotify(n.title, n.body);
      }
      setNotifications(await repo.listNotifications());
      channel.current?.postMessage("changed");
    },
    [dismissToast],
  );

  // Boot: open the database, run migrations, load state.
  useEffect(() => {
    getDb()
      .then(refresh)
      .then(() => setReady(true))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [refresh]);

  // Light polling keeps the board correct across midnight and across multiple windows.
  useEffect(() => {
    if (!ready) return;
    const t = window.setInterval(() => void refresh(), pollMs);
    return () => window.clearInterval(t);
  }, [ready, refresh, pollMs]);

  // Long-wait alerts.
  useEffect(() => {
    const limit = Number(settings.wait_alert_minutes ?? "30");
    if (!alerts || !ready || !limit) return;
    for (const q of queue) {
      if (q.status !== "waiting" || waitAlerted.current.has(q.id)) continue;
      if (minutesSince(q.checked_in_at) >= limit) {
        waitAlerted.current.add(q.id);
        void push({
          kind: "wait",
          title: `Long wait: ${q.ticket}`,
          body: `${q.patient_name} has been waiting over ${limit} minutes.`,
          tone: "alert",
          native: true,
        });
      }
    }
  }, [queue, ready, alerts, settings.wait_alert_minutes, push]);

  const registerPatient = useCallback(
    async (input: NewPatient) => {
      const p = await repo.createPatient(input);
      await afterWrite();
      return p;
    },
    [afterWrite],
  );

  const selfRegister = useCallback(
    async (input: NewPatient) => {
      const p = await repo.createPatient(input, "kiosk");
      await afterWrite();
      await push({
        kind: "registration",
        title: "New patient registered at the kiosk",
        body: `${p.first_name} ${p.last_name} (${p.mrn})`,
      });
      return p;
    },
    [afterWrite, push],
  );

  const addDoctor = useCallback(
    async (input: DoctorInput) => {
      await repo.createDoctor(input);
      await afterWrite();
    },
    [afterWrite],
  );

  const editDoctor = useCallback(
    async (
      id: string,
      input: Pick<DoctorInput, "name" | "assignment" | "room">,
    ) => {
      await repo.updateDoctor(id, input);
      await afterWrite();
    },
    [afterWrite],
  );

  const setDoctorOnDuty = useCallback(
    async (id: string, active: boolean) => {
      await repo.setDoctorActive(id, active);
      await afterWrite();
    },
    [afterWrite],
  );

  const checkInPatient = useCallback(
    async (
      patientId: string,
      doctorId: string,
      priority: Priority,
      reason: string,
    ) => {
      const row = await repo.checkIn(patientId, doctorId, priority, reason);
      await afterWrite();
      if (priority === "urgent") {
        await push({
          kind: "urgent",
          title: `Urgent check-in: ${row.ticket}`,
          body: `${row.patient_name} for ${row.doctor_name ?? "a doctor"}${reason ? ` \u2013 ${reason}` : ""}`,
          tone: "alert",
          native: true,
          sound: true,
        });
      } else {
        await push({
          kind: "queue",
          title: `Checked in: ${row.ticket}`,
          body: `${row.patient_name} for ${row.doctor_name ?? "a doctor"}`,
        });
      }
      return row;
    },
    [push, afterWrite],
  );

  const announceCall = useCallback(
    async (row: QueueRow) => {
      await push({
        kind: "call",
        title: `Now calling ${row.ticket}`,
        body: `${row.patient_name}${row.doctor_name ? ` \u2192 ${row.doctor_name}` : ""}${row.doctor_room ? `, ${row.doctor_room}` : ""}`,
        native: true,
        sound: true,
      });
    },
    [push],
  );

  const saveConcern = useCallback(
    async (entryId: string, concern: string) => {
      const row = await repo.updateQueueReason(entryId, concern);
      await afterWrite();
      await push({
        kind: "queue",
        title: `Concern from ${row.ticket}`,
        body: `${row.patient_name}: ${concern.length > 80 ? `${concern.slice(0, 80)}\u2026` : concern}`,
      });
    },
    [afterWrite, push],
  );

  const callNext = useCallback(
    async (doctorId: string) => {
      const next = await repo.nextWaiting(doctorId);
      if (!next) return;
      const row = await repo.setQueueStatus(next.id, "called");
      await afterWrite();
      await announceCall(row);
    },
    [announceCall, afterWrite],
  );

  const recall = useCallback(
    async (id: string) => {
      const row = await repo.setQueueStatus(id, "called");
      await afterWrite();
      await announceCall(row);
    },
    [announceCall, afterWrite],
  );

  const startConsult = useCallback(
    async (id: string) => {
      await repo.setQueueStatus(id, "in_consult");
      await afterWrite();
    },
    [afterWrite],
  );

  const finish = useCallback(
    async (id: string) => {
      await repo.setQueueStatus(id, "done");
      await afterWrite();
    },
    [afterWrite],
  );

  const markNoShow = useCallback(
    async (id: string) => {
      const row = await repo.setQueueStatus(id, "no_show");
      await afterWrite();
      await push({
        kind: "queue",
        title: `No-show: ${row.ticket}`,
        body: row.patient_name,
      });
    },
    [push, afterWrite],
  );

  const markNotificationsRead = useCallback(async () => {
    await repo.markAllNotificationsRead();
    setNotifications(await repo.listNotifications());
  }, []);

  const saveSettings = useCallback(
    async (values: Settings) => {
      for (const [k, v] of Object.entries(values)) await repo.setSetting(k, v);
      await afterWrite();
    },
    [afterWrite],
  );

  const unread = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const value: AppContextValue = {
    ready,
    error,
    settings,
    patients,
    doctors,
    queue,
    notifications,
    unread,
    toasts,
    dismissToast,
    refresh,
    push,
    registerPatient,
    selfRegister,
    addDoctor,
    editDoctor,
    setDoctorOnDuty,
    checkInPatient,
    saveConcern,
    callNext,
    recall,
    startConsult,
    finish,
    markNoShow,
    markNotificationsRead,
    saveSettings,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
