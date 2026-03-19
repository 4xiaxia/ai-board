import { invoke } from '@tauri-apps/api/core';
import { VideoRecorder } from './videoRecorder';
import type { BoardRow, SubtitleCue } from '../shared/types/timeline';

interface ExportOptions {
  boardRows: BoardRow[];
  subtitleCues: SubtitleCue[];
  totalDurationMs: number;
  fontSize: string;
  fontFileName: string;
  stageElement: HTMLElement;
  onProgress?: (progress: number) => void;
  onPlaybackControl?: (action: 'play' | 'pause' | 'stop') => void;
  getCurrentMs?: () => number;
}

let activeRecorder: VideoRecorder | null = null;

export async function exportVideo(options: ExportOptions): Promise<void> {
  const { stageElement, totalDurationMs, onProgress, onPlaybackControl, getCurrentMs } = options;

  console.log('[导出] 开始录制视频');

  if (!stageElement) {
    throw new Error('找不到白板元素');
  }

  // 先选择保存位置
  console.log('[导出] 打开文件保存对话框');
  const outputPath = await getOutputPath();
  console.log('[导出] 用户选择的保存路径:', outputPath);

  try {
    // 创建录制器
    activeRecorder = new VideoRecorder({
      element: stageElement,
      fps: 30,
      onProgress: (timeMs) => {
        if (onProgress) {
          const progress = Math.min(100, Math.round((timeMs / totalDurationMs) * 100));
          onProgress(progress);
        }
      },
    });

    // 开始录制
    await activeRecorder.start();
    console.log('[导出] 录制器已启动');

    // 触发播放
    if (onPlaybackControl) {
      onPlaybackControl('play');
    }

    // 等待播放完成
    await waitForPlaybackComplete(totalDurationMs, getCurrentMs);

    // 停止录制
    const videoBlob = await activeRecorder.stop();
    activeRecorder = null;
    console.log('[导出] 录制完成，视频大小:', videoBlob.size);

    // 停止播放
    if (onPlaybackControl) {
      onPlaybackControl('stop');
    }

    // 将 blob 转为 ArrayBuffer
    const arrayBuffer = await videoBlob.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);

    // 调用 Tauri 后端保存视频
    console.log('[导出] 调用后端保存视频');
    await invoke('save_recorded_video', {
      request: {
        video_data: Array.from(uint8Array),
        output_path: outputPath,
      },
    });

    console.log('[导出] 导出成功');
  } catch (error) {
    console.error('[导出] 导出失败:', error);

    // 清理录制器
    if (activeRecorder) {
      try {
        await activeRecorder.stop();
      } catch (e) {
        console.error('[导出] 停止录制器失败:', e);
      }
      activeRecorder = null;
    }

    // 停止播放
    if (onPlaybackControl) {
      onPlaybackControl('stop');
    }

    throw error;
  }
}

async function waitForPlaybackComplete(
  totalDurationMs: number,
  getCurrentMs?: () => number
): Promise<void> {
  return new Promise((resolve) => {
    const checkInterval = 100;
    let elapsed = 0;

    const timer = setInterval(() => {
      // 如果提供了 getCurrentMs，使用实际播放进度
      if (getCurrentMs) {
        const currentMs = getCurrentMs();
        if (currentMs >= totalDurationMs) {
          clearInterval(timer);
          resolve();
          return;
        }
      } else {
        // 否则使用计时器
        elapsed += checkInterval;
        if (elapsed >= totalDurationMs) {
          clearInterval(timer);
          resolve();
          return;
        }
      }
    }, checkInterval);
  });
}

async function getOutputPath(): Promise<string> {
  const { save } = await import('@tauri-apps/plugin-dialog');

  const path = await save({
    defaultPath: 'ai-board-video.mp4',
    filters: [{
      name: 'Video',
      extensions: ['mp4'],
    }],
  });

  if (!path) {
    throw new Error('用户取消了保存');
  }

  return path;
}

// 保留旧的接口供其他地方使用
let currentMsGetter: () => number = () => 0;
let currentMsSetter: (ms: number) => void = () => {};

export function setCurrentMsHandlers(getter: () => number, setter: (ms: number) => void) {
  currentMsGetter = getter;
  currentMsSetter = setter;
}
