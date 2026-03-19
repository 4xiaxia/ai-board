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
  setCurrentMs?: (ms: number) => void;
}

export async function exportVideo(options: ExportOptions): Promise<void> {
  const { stageElement, boardRows, totalDurationMs, onProgress, setCurrentMs } = options;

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
    const recorder = new VideoRecorder({
      element: stageElement,
      boardRows,
      totalDurationMs,
      fps: 30,
      onProgress,
    });

    // 监听时间跳转事件
    const seekHandler = (e: Event) => {
      const ms = (e as CustomEvent).detail.ms;
      if (setCurrentMs) {
        setCurrentMs(ms);
      }
    };
    window.addEventListener('video-recorder-seek', seekHandler);

    // 开始录制（会自动捕获关键帧）
    console.log('[导出] 开始捕获关键帧...');
    const videoBlob = await recorder.start();

    // 移除监听
    window.removeEventListener('video-recorder-seek', seekHandler);

    console.log('[导出] 录制完成，视频大小:', videoBlob.size);

    // 使用 Rust 后端调用 ffmpeg 转换
    console.log('[导出] 开始转换为 mp4...');
    await convertToMp4WithRust(videoBlob, outputPath, onProgress);
    console.log('[导出] 导出成功');
  } catch (error) {
    console.error('[导出] 导出失败:', error);
    throw error;
  }
}

async function convertToMp4WithRust(webmBlob: Blob, outputPath: string, onProgress?: (progress: number) => void): Promise<void> {
  const { invoke } = await import('@tauri-apps/api/core');

  // 将 blob 转为 Uint8Array
  const arrayBuffer = await webmBlob.arrayBuffer();
  const uint8Array = new Uint8Array(arrayBuffer);
  const dataArray = Array.from(uint8Array);

  console.log('[转换] 调用 Rust 后端转换...');

  try {
    await invoke('convert_webm_to_mp4_with_temp', {
      webmData: dataArray,
      outputPath: outputPath
    });

    console.log('[转换] mp4 转换完成');
    if (onProgress) {
      onProgress(100);
    }
  } catch (error) {
    throw new Error(`ffmpeg 转换失败: ${error}`);
  }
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
