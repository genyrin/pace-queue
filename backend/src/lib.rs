pub fn run() {
    tauri::Builder::default()
        // SQLite access from the frontend. The database file lives in the app data directory.
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_notification::init())
        .run(tauri::generate_context!())
        .expect("error while running the PACE Queue app");
}
