import initSqlJs, { type Database as SqlJsDatabase } from "sql.js";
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
    dbPromise = (async () => {
      // 1. Try connecting to the remote/host server first
      try {
        const remoteDb = await openRemote();
        // Test connectivity with a quick query
        await remoteDb.select("SELECT 1");
        await migrate(remoteDb);
        console.log("Connected to remote PACE database server.");
        return remoteDb;
      } catch (err) {
        console.warn(
          "Could not connect to remote backend server (port 3420). Falling back to local browser storage (sql.js).",
          err,
        );
        // 2. Fallback to local browser WebAssembly SQLite if server is down
        const localDb = await openLocalWasm();
        await migrate(localDb);
        return localDb;
      }
    })();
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

/** Fallback local browser engine using sql.js (WASM) so the website works offline/standalone */
async function openLocalWasm(): Promise<Db> {
  const SQL = await initSqlJs({
    locateFile: (file: string) => `/${file}`,
  } as any);

  const STORAGE_KEY = "pace_queue_sqlite_v1";
  let sqlDb: SqlJsDatabase;

  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const u8arr = Uint8Array.from(JSON.parse(saved));
    sqlDb = new SQL.Database(u8arr);
  } else {
    sqlDb = new SQL.Database();
  }

  const saveToStorage = () => {
    const data = sqlDb.export();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(data)));
  };

  return {
    async select<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const stmt = sqlDb.prepare(sql);
      if (params && params.length > 0) {
        stmt.bind(params as any);
      }
      const results: T[] = [];
      while (stmt.step()) {
        results.push(stmt.getAsObject() as unknown as T);
      }
      stmt.free();
      return results;
    },
    async execute(sql: string, params: unknown[] = []): Promise<void> {
      if (params && params.length > 0) {
        sqlDb.run(sql, params as any);
      } else {
        sqlDb.run(sql);
      }
      saveToStorage();
    },
  };
}
