import { migrate } from "./schema";

/** Minimal async SQL surface shared across all clinic stations. */
export interface Db {
  select<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<void>;
}

export const isTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/**
 * Resolves the Host PC's SQLite server URL:
 * - On LAN browsers (e.g. http://192.168.1.50:3420): uses window.location.origin automatically.
 * - On Host Tauri desktop app: defaults to http://127.0.0.1:3420.
 * - On a separate client PC running Tauri .exe: set localStorage.setItem('pace.server_url', 'http://192.168.1.50:3420')
 *   or VITE_SERVER_URL in .env.
 */
export function getServerUrl(): string {
  const saved =
    typeof localStorage !== "undefined"
      ? localStorage.getItem("pace.server_url")
      : null;
  if (saved) return saved.replace(/\/+$/, "");

  const envUrl = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (envUrl) return envUrl.replace(/\/+$/, "");

  if (isTauri()) return "http://127.0.0.1:3420";

  if (typeof window !== "undefined") {
    if (window.location.port === "1420") {
      return `${window.location.protocol}//${window.location.hostname}:3420`;
    }
    return window.location.origin;
  }

  return "http://127.0.0.1:3420";
}
let dbPromise: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = openRemote().then(async (db) => {
      await migrate(db);
      return db;
    });
  }
  return dbPromise;
}

async function openRemote(): Promise<Db> {
  const base = getServerUrl();
  const clean = (params: unknown[]) =>
    params.map((p) => (p === undefined ? null : p));

  return {
    async select<T>(sql: string, params: unknown[] = []) {
      const res = await fetch(`${base}/api/select`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sql, params: clean(params) }),
      });
      if (!res.ok) throw new Error(await res.text());
      return (await res.json()) as T[];
    },
    async execute(sql: string, params: unknown[] = []) {
      const res = await fetch(`${base}/api/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sql, params: clean(params) }),
      });
      if (!res.ok) throw new Error(await res.text());
    },
  };
}
