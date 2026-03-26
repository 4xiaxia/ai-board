#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod video_recorder;

use video_recorder::SaveVideoRequest;

#[tauri::command]
fn save_recorded_video(request: SaveVideoRequest) -> Result<String, String> {
    video_recorder::save_recorded_video(request)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            save_recorded_video
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
