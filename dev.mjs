import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";

function getDbPath() {
  if (process.platform === "win32") {
    const appData =
      process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
    return path.join(appData, "com.pace.queue", "clinic.db");
  }
  if (process.platform === "darwin") {
    return path.join(
      os.homedir(),
      "Library",
      "Application Support",
      "com.pace.queue",
      "clinic.db",
    );
  }
  const configHome =
    process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
  return path.join(configHome, "com.pace.queue", "clinic.db");
}

const dbPath = getDbPath();
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;
`);

const sseClients = new Set();

function broadcastChanged() {
  for (const res of sseClients) {
    res.write("data: changed\n\n");
  }
}

function cleanParams(params = []) {
  return params.map((p) => {
    if (p === undefined || p === null) return null;
    if (typeof p === "boolean") return p ? 1 : 0;
    if (typeof p === "object" && !(p instanceof Uint8Array))
      return JSON.stringify(p);
    return p;
  });
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(data));
}

function sendText(res, status, text) {
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(text);
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    return res.end();
  }

  const url = (req.url || "/").split("?")[0];

  if (req.method === "GET" && url === "/api/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
    });
    res.write(": connected\n\n");
    sseClients.add(res);
    const keepAlive = setInterval(() => res.write(": ping\n\n"), 25000);
    req.on("close", () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
    return;
  }

  if (req.method === "POST" && url === "/api/select") {
    try {
      const body = await readJson(req);
      const rows = db.prepare(body.sql).all(...cleanParams(body.params));
      return sendJson(res, 200, rows);
    } catch (e) {
      return sendText(res, 400, e instanceof Error ? e.message : String(e));
    }
  }

  if (req.method === "POST" && url === "/api/execute") {
    try {
      const body = await readJson(req);
      db.prepare(body.sql).run(...cleanParams(body.params));
      const upper = String(body.sql || "")
        .trimStart()
        .toUpperCase();
      if (
        upper.startsWith("INSERT") ||
        upper.startsWith("UPDATE") ||
        upper.startsWith("DELETE")
      ) {
        broadcastChanged();
      }
      return sendJson(res, 200, { ok: true });
    } catch (e) {
      return sendText(res, 400, e instanceof Error ? e.message : String(e));
    }
  }

  if (req.method === "POST" && url === "/api/checkin") {
    try {
      const body = await readJson(req);
      db.exec("BEGIN IMMEDIATE");
      try {
        const active = db
          .prepare(
            `SELECT COUNT(*) AS n FROM queue_entries
             WHERE patient_id = ? AND queue_date = ? AND status IN ('waiting','called','in_consult')`,
          )
          .get(body.patient_id, body.queue_date);

        if ((active?.n ?? 0) > 0) {
          db.exec("ROLLBACK");
          return sendText(
            res,
            400,
            "This patient is already in today’s queue.",
          );
        }

        const activeDocs = db
          .prepare(
            `SELECT id, code, name FROM doctors WHERE active = 1 ORDER BY code ASC, created_at ASC`,
          )
          .all();

        if (activeDocs.length === 0) {
          db.exec("ROLLBACK");
          return sendText(res, 400, "No doctors are currently on duty.");
        }

        const maxRow = db
          .prepare(
            `SELECT MAX(ticket_no) AS m FROM queue_entries WHERE queue_date = ?`,
          )
          .get(body.queue_date);
        const ticketNo = (maxRow?.m ?? 0) + 1;

        let chosen;
        if (!body.doctor_id || body.doctor_id === "auto") {
          chosen = activeDocs[(ticketNo - 1) % activeDocs.length];
        } else {
          chosen = activeDocs.find((d) => d.id === body.doctor_id);
          if (!chosen) {
            db.exec("ROLLBACK");
            return sendText(res, 400, "Selected doctor is not on duty.");
          }
        }

        const ticket = `${chosen.code}-${String(ticketNo).padStart(3, "0")}`;

        db.prepare(
          `INSERT INTO queue_entries
             (id, patient_id, doctor_id, queue_date, ticket_no, ticket, priority, status, reason, checked_in_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'waiting', ?, ?, ?)`,
        ).run(
          body.id,
          body.patient_id,
          chosen.id,
          body.queue_date,
          ticketNo,
          ticket,
          body.priority,
          body.reason,
          body.now,
          body.now,
        );

        const row = db
          .prepare(
            `SELECT q.*, p.first_name, p.last_name,
                    p.first_name || ' ' || p.last_name AS patient_name,
                    p.allergies AS allergies, p.mrn AS mrn,
                    d.name AS doctor_name, d.room AS doctor_room
             FROM queue_entries q
             JOIN patients p ON p.id = q.patient_id
             LEFT JOIN doctors d ON d.id = q.doctor_id
             WHERE q.id = ?`,
          )
          .get(body.id);

        db.exec("COMMIT");
        broadcastChanged();
        return sendJson(res, 200, row);
      } catch (inner) {
        try {
          db.exec("ROLLBACK");
        } catch {}
        throw inner;
      }
    } catch (e) {
      return sendText(res, 500, e instanceof Error ? e.message : String(e));
    }
  }

  return sendText(res, 404, "Not found");
});

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.log(
      "[dev-db] Port 3420 already active, reusing existing SQLite server.",
    );
  } else {
    console.error("[dev-db] Server error:", err);
  }
});

server.listen(3420, "0.0.0.0", () => {
  console.log(
    `[dev-db] SQLite server listening on http://0.0.0.0:3420 -> ${dbPath}`,
  );
});

const vite = spawn("npm --prefix frontend run dev", {
  stdio: "inherit",
  shell: true,
});

function shutdown() {
  try {
    server.close();
  } catch {}
  try {
    db.close();
  } catch {}
  vite.kill();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
vite.on("exit", (code) => {
  try {
    server.close();
    db.close();
  } catch {}
  process.exit(code ?? 0);
});
