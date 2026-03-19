use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use base64::Engine;

#[derive(Debug, Serialize, Deserialize)]
pub struct FrameData {
    pub timestamp_ms: u32,
    pub image_base64: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ExportRequest {
    pub frames: Vec<FrameData>,
    pub fps: u32,
    pub output_path: String,
}

pub fn export_video(request: ExportRequest) -> Result<String, String> {
    // 创建临时目录存放帧图片
    let temp_dir = std::env::temp_dir().join(format!("ai-board-{}", std::process::id()));
    fs::create_dir_all(&temp_dir).map_err(|e| format!("创建临时目录失败: {}", e))?;

    // 保存所有帧为图片
    for (index, frame) in request.frames.iter().enumerate() {
        let image_data = base64::engine::general_purpose::STANDARD
            .decode(&frame.image_base64)
            .map_err(|e| format!("解码图片失败: {}", e))?;

        let frame_path = temp_dir.join(format!("frame_{:05}.png", index));
        fs::write(&frame_path, image_data)
            .map_err(|e| format!("写入图片失败: {}", e))?;
    }

    // 获取 ffmpeg 路径
    let ffmpeg_path = get_ffmpeg_path()?;

    // 调用 ffmpeg 合成视频
    let output = Command::new(ffmpeg_path)
        .args(&[
            "-framerate", &request.fps.to_string(),
            "-i", &format!("{}/frame_%05d.png", temp_dir.display()),
            "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", // 确保宽高是偶数
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-y",
            &request.output_path,
        ])
        .output()
        .map_err(|e| format!("执行 ffmpeg 失败: {}", e))?;

    // 清理临时文件
    let _ = fs::remove_dir_all(&temp_dir);

    if output.status.success() {
        Ok(request.output_path)
    } else {
        let error = String::from_utf8_lossy(&output.stderr);
        Err(format!("ffmpeg 执行失败: {}", error))
    }
}

fn get_ffmpeg_path() -> Result<PathBuf, String> {
    // 首先尝试使用打包的 ffmpeg
    if let Ok(exe_dir) = std::env::current_exe() {
        if let Some(parent) = exe_dir.parent() {
            let bundled_ffmpeg = parent.join("resources").join("ffmpeg");

            #[cfg(target_os = "windows")]
            let bundled_ffmpeg = bundled_ffmpeg.with_extension("exe");

            if bundled_ffmpeg.exists() {
                return Ok(bundled_ffmpeg);
            }
        }
    }

    // 如果没有打包的 ffmpeg，尝试使用系统的
    #[cfg(target_os = "windows")]
    let ffmpeg_name = "ffmpeg.exe";

    #[cfg(not(target_os = "windows"))]
    let ffmpeg_name = "ffmpeg";

    // 检查系统 PATH 中是否有 ffmpeg
    if let Ok(output) = Command::new("which").arg(ffmpeg_name).output() {
        if output.status.success() {
            let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
            return Ok(PathBuf::from(path));
        }
    }

    Err("找不到 ffmpeg，请确保已安装 ffmpeg 或将其打包到应用中".to_string())
}
