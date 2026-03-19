use serde::{Deserialize, Serialize};
use std::fs;

#[derive(Debug, Serialize, Deserialize)]
pub struct SaveVideoRequest {
    pub video_data: Vec<u8>,
    pub output_path: String,
}

pub fn save_recorded_video(request: SaveVideoRequest) -> Result<String, String> {
    // 直接保存录制的视频文件
    fs::write(&request.output_path, &request.video_data)
        .map_err(|e| format!("保存视频失败: {}", e))?;

    Ok(request.output_path)
}
