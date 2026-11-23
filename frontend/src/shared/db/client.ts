import type { Database as SqlJsDatabase } from "sql.js";
import { migrate } from "./schema";

/** Minimal async SQL surface shared by the Tauri and browser backends. */
export interface Db {
  select<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<void>;
}

export const isTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

let dbPromise: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = (isTauri() ? openTauri() : openBrowser()).then(async (db) => {
      await migrate(db);
      return db;
    });
  }
  return dbPromise;
}

/* ---------- Desktop: real SQLite file through tauri-plugin-sql ---------- */

async function openTauri(): Promise<Db> {
  const { default: Database } = await import("@tauri-apps/plugin-sql");
  const conn = await Database.load("sqlite:clinic.db");
  return {
    async select<T>(sql: string, params: unknown[] = []) {
      return conn.select<T[]>(sql, params);
    },
    async execute(sql: string, params: unknown[] = []) {
      await conn.execute(sql, params);
    },
  };
}

/* ---------- Browser (dev only): SQLite via sql.js, persisted in localStorage ---------- */

const STORAGE_KEY = "clinic-queue.sqlite.b64";

function toBase64(bytes: Uint8Array): string {
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + chunk)),
    );
  }
  return btoa(s);
}

function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function openBrowser(): Promise<Db> {
  const mod = await import("sql.js");
  const wasm = (await import("sql.js/dist/sql-wasm.wasm?url")).default;
  const SQL = await mod.default({
    locateFile: () => wasm,
    useOldExtensionFunctions: true,
  });

  const saved = localStorage.getItem(STORAGE_KEY);
  const db: SqlJsDatabase = saved
    ? new SQL.Database(fromBase64(saved))
    : new SQL.Database();
  const persist = () =>
    localStorage.setItem(STORAGE_KEY, toBase64(db.export()));

  const clean = (params: unknown[]) =>
    params.map((p) => (p === undefined ? null : p)) as (
      | string
      | number
      | null
    )[];

  return {
    async select<T>(sql: string, params: unknown[] = []) {
      const stmt = db.prepare(sql);
      try {
        stmt.bind(clean(params));
        const rows: T[] = [];
        while (stmt.step()) rows.push(stmt.getAsObject() as unknown as T);
        return rows;
      } finally {
        stmt.free();
      }
    },
    async execute(sql: string, params: unknown[] = []) {
      db.run(sql, clean(params));
      persist();
    },
  };
}
