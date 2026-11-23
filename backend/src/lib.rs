use axum::{
    extract::State,
    http::{header, StatusCode, Uri},
    response::{
        sse::{Event, KeepAlive, Sse},
        IntoResponse,
    },
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sqlx::{
    sqlite::{
        SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions, SqliteRow, SqliteSynchronous,
    },
    Column, Pool, Row, Sqlite, TypeInfo, ValueRef,
};
use std::{convert::Infallible, net::SocketAddr, sync::Arc, time::Duration};
use tauri::{AppHandle, Manager};
use tokio::sync::{broadcast, Mutex};
use tokio_stream::{wrappers::BroadcastStream, StreamExt};
use tower_http::cors::{Any, CorsLayer};

#[derive(Clone)]
struct AppState {
    pool: Pool<Sqlite>,
    tx: broadcast::Sender<String>,
    checkin_lock: Arc<Mutex<()>>,
    app: AppHandle,
}

#[derive(Deserialize)]
struct SqlReq {
    sql: String,
    #[serde(default)]
    params: Vec<Value>,
}

#[derive(Deserialize)]
struct CheckInReq {
    id: String,
    patient_id: String,
    doctor_id: Option<String>, // None or "auto" = round-robin across active doctors
    priority: String,
    reason: String,
    queue_date: String,
    now: String,
}

#[derive(Serialize)]
struct OkResp {
    ok: bool,
}

fn bind_json<'q>(
    q: sqlx::query::Query<'q, Sqlite, sqlx::sqlite::SqliteArguments<'q>>,
    v: &'q Value,
) -> sqlx::query::Query<'q, Sqlite, sqlx::sqlite::SqliteArguments<'q>> {
    match v {
        Value::Null => q.bind(None::<String>),
        Value::Bool(b) => q.bind(if *b { 1_i64 } else { 0_i64 }),
        Value::Number(n) => {
            if let Some(i) = n.as_i64() {
                q.bind(i)
            } else if let Some(f) = n.as_f64() {
                q.bind(f)
            } else {
                q.bind(n.to_string())
            }
        }
        Value::String(s) => q.bind(s.as_str()),
        _ => q.bind(v.to_string()),
    }
}

fn row_to_json(row: &SqliteRow) -> Value {
    let mut map = serde_json::Map::new();
    for (i, col) in row.columns().iter().enumerate() {
        let val = match row.try_get_raw(i) {
            Ok(raw) if raw.is_null() => Value::Null,
            Ok(raw) => match raw.type_info().name() {
                "INTEGER" => row
                    .try_get::<i64, _>(i)
                    .map(Value::from)
                    .unwrap_or(Value::Null),
                "REAL" => row
                    .try_get::<f64, _>(i)
                    .ok()
                    .and_then(serde_json::Number::from_f64)
                    .map(Value::Number)
                    .unwrap_or(Value::Null),
                "BLOB" => row
                    .try_get::<Vec<u8>, _>(i)
                    .map(|b| json!(b))
                    .unwrap_or(Value::Null),
                _ => row
                    .try_get::<String, _>(i)
                    .map(Value::from)
                    .unwrap_or(Value::Null),
            },
            Err(_) => Value::Null,
        };
        map.insert(col.name().to_string(), val);
    }
    Value::Object(map)
}

async fn api_select(
    State(state): State<AppState>,
    Json(body): Json<SqlReq>,
) -> Result<Json<Vec<Value>>, (StatusCode, String)> {
    let mut q = sqlx::query(&body.sql);
    for p in &body.params {
        q = bind_json(q, p);
    }
    let rows = q
        .fetch_all(&state.pool)
        .await
        .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?;

    Ok(Json(rows.iter().map(row_to_json).collect()))
}

async fn api_execute(
    State(state): State<AppState>,
    Json(body): Json<SqlReq>,
) -> Result<Json<OkResp>, (StatusCode, String)> {
    let mut q = sqlx::query(&body.sql);
    for p in &body.params {
        q = bind_json(q, p);
    }
    q.execute(&state.pool)
        .await
        .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?;

    let upper = body.sql.trim_start().to_ascii_uppercase();
    if upper.starts_with("INSERT") || upper.starts_with("UPDATE") || upper.starts_with("DELETE") {
        let _ = state.tx.send("changed".to_string());
    }

    Ok(Json(OkResp { ok: true }))
}

async fn api_checkin(
    State(state): State<AppState>,
    Json(body): Json<CheckInReq>,
) -> Result<Json<Value>, (StatusCode, String)> {
    let _guard = state.checkin_lock.lock().await;

    let active_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM queue_entries
         WHERE patient_id = ? AND queue_date = ? AND status IN ('waiting','called','in_consult')",
    )
    .bind(&body.patient_id)
    .bind(&body.queue_date)
    .fetch_one(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if active_count > 0 {
        return Err((
            StatusCode::BAD_REQUEST,
            "This patient is already in today’s queue.".into(),
        ));
    }

    let active_docs = sqlx::query(
        "SELECT id, code, name FROM doctors WHERE active = 1 ORDER BY code ASC, created_at ASC",
    )
    .fetch_all(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if active_docs.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            "No doctors are currently on duty.".into(),
        ));
    }

    // Global queue number for today: 1, 2, 3, 4, 5, 6...
    let max_no: Option<i64> =
        sqlx::query_scalar("SELECT MAX(ticket_no) FROM queue_entries WHERE queue_date = ?")
            .bind(&body.queue_date)
            .fetch_one(&state.pool)
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let ticket_no = max_no.unwrap_or(0) + 1;

    // Pick doctor: round-robin if doctor_id is None or "auto"
    let chosen = match body.doctor_id.as_deref() {
        None | Some("") | Some("auto") => {
            let idx = ((ticket_no - 1) as usize) % active_docs.len();
            &active_docs[idx]
        }
        Some(wanted_id) => active_docs
            .iter()
            .find(|r| r.get::<String, _>("id") == wanted_id)
            .ok_or_else(|| {
                (
                    StatusCode::BAD_REQUEST,
                    "Selected doctor is not on duty.".to_string(),
                )
            })?,
    };

    let doc_id: String = chosen.get("id");
    let doc_code: String = chosen.get("code");
    let ticket = format!("{}-{:03}", doc_code, ticket_no);

    sqlx::query(
        "INSERT INTO queue_entries
           (id, patient_id, doctor_id, queue_date, ticket_no, ticket, priority, status, reason, checked_in_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'waiting', ?, ?, ?)",
    )
    .bind(&body.id)
    .bind(&body.patient_id)
    .bind(&doc_id)
    .bind(&body.queue_date)
    .bind(ticket_no)
    .bind(&ticket)
    .bind(&body.priority)
    .bind(&body.reason)
    .bind(&body.now)
    .bind(&body.now)
    .execute(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let row = sqlx::query(
        "SELECT q.*, p.first_name, p.last_name,
                p.first_name || ' ' || p.last_name AS patient_name,
                p.allergies AS allergies, p.mrn AS mrn,
                d.name AS doctor_name, d.room AS doctor_room
         FROM queue_entries q
         JOIN patients p ON p.id = q.patient_id
         LEFT JOIN doctors d ON d.id = q.doctor_id
         WHERE q.id = ?",
    )
    .bind(&body.id)
    .fetch_one(&state.pool)
    .await
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let _ = state.tx.send("changed".to_string());
    Ok(Json(row_to_json(&row)))
}

async fn api_events(
    State(state): State<AppState>,
) -> Sse<impl tokio_stream::Stream<Item = Result<Event, Infallible>>> {
    let rx = state.tx.subscribe();
    let stream = BroadcastStream::new(rx).filter_map(|msg| match msg {
        Ok(data) => Some(Ok(Event::default().data(data))),
        Err(_) => None,
    });
    Sse::new(stream).keep_alive(KeepAlive::default())
}

async fn serve_spa(State(state): State<AppState>, uri: Uri) -> impl IntoResponse {
    let raw = uri.path().trim_start_matches('/');
    let path = if raw.is_empty() { "index.html" } else { raw };

    if let Some(asset) = state.app.asset_resolver().get(path.to_string()) {
        return ([(header::CONTENT_TYPE, asset.mime_type)], asset.bytes).into_response();
    }
    if let Some(asset) = state.app.asset_resolver().get("index.html".to_string()) {
        return ([(header::CONTENT_TYPE, asset.mime_type)], asset.bytes).into_response();
    }
    (
        StatusCode::NOT_FOUND,
        "Run `npm --prefix frontend run build` (or launch a release build) to serve LAN browsers.",
    )
        .into_response()
}

async fn start_lan_server(app: AppHandle) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let dir = app.path().app_config_dir()?;
    std::fs::create_dir_all(&dir)?;
    let db_path = dir.join("clinic.db");

    let opts = SqliteConnectOptions::new()
        .filename(&db_path)
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Wal)
        .synchronous(SqliteSynchronous::Normal)
        .busy_timeout(Duration::from_secs(5))
        .foreign_keys(true);

    // 1 serialized connection avoids SQLITE_BUSY across concurrent LAN writes.
    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(opts)
        .await?;

    let (tx, _) = broadcast::channel::<String>(64);
    let state = AppState {
        pool,
        tx,
        checkin_lock: Arc::new(Mutex::new(())),
        app,
    };

    let router = Router::new()
        .route("/api/select", post(api_select))
        .route("/api/execute", post(api_execute))
        .route("/api/checkin", post(api_checkin))
        .route("/api/events", get(api_events))
        .fallback(serve_spa)
        .layer(
            CorsLayer::new()
                .allow_origin(Any)
                .allow_methods(Any)
                .allow_headers(Any),
        )
        .with_state(state);

    let addr: SocketAddr = "0.0.0.0:3420".parse()?;
    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, router).await?;
    Ok(())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = start_lan_server(handle).await {
                    eprintln!("LAN SQLite server error: {e}");
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the PACE Queue app");
}
