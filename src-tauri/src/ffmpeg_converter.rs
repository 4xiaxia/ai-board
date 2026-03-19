use std::fs;
use std::process::Command;

pub fn convert_webm_to_mp4(webm_data: &str, output_path: &str) -> Result<(), String> {
    // 解码 base64
    let decoded = base64::decode(webm_data).map_err(|e| format!("Base64 解码失败: {}", e))?;

    // 创建临时文件
    let temp_webm = format!("{}.temp.webm", output_path);
    fs::write(&temp_webm, decoded).map_err(|e| format!("写入临时文件失败: {}", e))?;

    // 调用 ffmpeg
    let output = Command::new("ffmpeg")
        .args(&[
            "-i", &temp_webm,
            "-c:v", "libx264",
            "-preset", "medium",
            "-crf", "23",
            "-pix_fmt", "yuv420p",
            "-y",
            output_path,
        ])
        .output()
        .map_err(|e| format!("执行 ffmpeg 失败: {}", e))?;

    // 删除临时文件
    let _ = fs::remove_file(&temp_webm);

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("ffmpeg 转换失败: {}", stderr));
    }

    Ok(())
}

pub fn convert_webm_to_mp4_from_file(input_path: &str, output_path: &str) -> Result<(), String> {
    // 直接调用 ffmpeg 转换文件，使用 copy 编码避免重新编码丢帧
    let output = Command::new("ffmpeg")
        .args(&[
            "-i", input_path,
            "-c:v", "libx264",
            "-preset", "medium",
            "-crf", "23",
            "-pix_fmt", "yuv420p",
            "-r", "30",  // 强制输出帧率为 30fps
            "-vsync", "cfr",  // 使用恒定帧率
            "-y",
            output_path,
        ])
        .output()
        .map_err(|e| format!("执行 ffmpeg 失败: {}", e))?;

    // 删除临时文件
    let _ = fs::remove_file(input_path);

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("ffmpeg 转换失败: {}", stderr));
    }

    Ok(())
}

pub fn convert_webm_to_mp4_direct(webm_data: Vec<u8>, output_path: &str) -> Result<(), String> {
    // 创建临时文件（使用系统临时目录）
    let temp_dir = std::env::temp_dir();
    let temp_webm = temp_dir.join(format!("nao-temp-{}.webm", std::process::id()));
    let temp_webm_str = temp_webm.to_str().ok_or("临时路径转换失败")?;

    fs::write(&temp_webm, webm_data).map_err(|e| format!("写入临时文件失败: {}", e))?;

    // 调用 ffmpeg
    let output = Command::new("ffmpeg")
        .args(&[
            "-i", temp_webm_str,
            "-c:v", "libx264",
            "-preset", "medium",
            "-crf", "23",
            "-pix_fmt", "yuv420p",
            "-r", "30",
            "-vsync", "cfr",
            "-y",
            output_path,
        ])
        .output()
        .map_err(|e| format!("执行 ffmpeg 失败: {}", e))?;

    // 删除临时文件
    let _ = fs::remove_file(&temp_webm);

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("ffmpeg 转换失败: {}", stderr));
    }

    Ok(())
}

pub fn convert_webm_to_mp4_with_temp(webm_data: Vec<u8>, output_path: &str) -> Result<(), String> {
    // 使用用户选择的输出路径同目录作为临时文件位置
    let temp_webm = format!("{}.temp.webm", output_path);

    fs::write(&temp_webm, webm_data).map_err(|e| format!("写入临时文件失败: {}", e))?;

    // 调用 ffmpeg
    let output = Command::new("ffmpeg")
        .args(&[
            "-i", &temp_webm,
            "-c:v", "libx264",
            "-preset", "medium",
            "-crf", "23",
            "-pix_fmt", "yuv420p",
            "-r", "30",
            "-vsync", "cfr",
            "-y",
            output_path,
        ])
        .output()
        .map_err(|e| format!("执行 ffmpeg 失败: {}", e))?;

    // 删除临时文件
    let _ = fs::remove_file(&temp_webm);

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("ffmpeg 转换失败: {}", stderr));
    }

    Ok(())
}
