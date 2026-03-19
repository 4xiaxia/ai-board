#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod video_export;
mod video_recorder;
mod ffmpeg_converter;

use video_export::{export_video, ExportRequest};
use video_recorder::SaveVideoRequest;

#[tauri::command]
fn export_video_command(request: ExportRequest) -> Result<String, String> {
    export_video(request)
}

#[tauri::command]
fn save_recorded_video(request: SaveVideoRequest) -> Result<String, String> {
    video_recorder::save_recorded_video(request)
}

#[tauri::command]
fn convert_webm_to_mp4(webm_data: String, output_path: String) -> Result<(), String> {
    ffmpeg_converter::convert_webm_to_mp4(&webm_data, &output_path)
}

#[tauri::command]
fn convert_webm_to_mp4_from_file(input_path: String, output_path: String) -> Result<(), String> {
    ffmpeg_converter::convert_webm_to_mp4_from_file(&input_path, &output_path)
}

#[tauri::command]
fn convert_webm_to_mp4_direct(webm_data: Vec<u8>, output_path: String) -> Result<(), String> {
    ffmpeg_converter::convert_webm_to_mp4_direct(webm_data, &output_path)
}

#[tauri::command]
fn convert_webm_to_mp4_with_temp(webm_data: Vec<u8>, output_path: String) -> Result<(), String> {
    ffmpeg_converter::convert_webm_to_mp4_with_temp(webm_data, &output_path)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            export_video_command,
            save_recorded_video,
            convert_webm_to_mp4,
            convert_webm_to_mp4_from_file,
            convert_webm_to_mp4_direct,
            convert_webm_to_mp4_with_temp
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
