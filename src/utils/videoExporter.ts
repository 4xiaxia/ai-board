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
  const { stageElement, boardRows, totalDurationMs, onProgress, setCurrentMs, onPlaybackControl } = options;

  console.log('[导出] 开始录制视频');

  if (!stageElement) {
    throw new Error('找不到白板元素');
  }

  // 先选择保存位置
  console.log('[导出] 打开文件保存对话框');
  const outputPath = await getOutputPath();
  console.log('[导出] 用户选择的保存路径:', outputPath);

  // 保存原始滚动条样式
  const originalBodyOverflow = document.body.style.overflow;
  const originalHtmlOverflow = document.documentElement.style.overflow;

  const seekHandler = (e: Event) => {
    const ms = (e as CustomEvent).detail.ms;
    if (setCurrentMs) {
      setCurrentMs(ms);
    }
  };

  try {
    // 禁用页面滚动
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    // 导出前统一回到 0ms，并暂停播放避免定时器竞争
    onPlaybackControl?.('pause');
    setCurrentMs?.(0);

    // 创建录制器
    const recorder = new VideoRecorder({
      element: stageElement,
      boardRows,
      totalDurationMs,
      fps: 30,
      onProgress,
    });

    // 监听时间跳转事件
    window.addEventListener('video-recorder-seek', seekHandler);

    // 开始录制（会自动捕获关键帧）
    console.log('[导出] 开始捕获关键帧...');
    const videoBlob = await recorder.start();

    console.log('[导出] 录制完成，视频大小:', videoBlob.size);

    // 直接保存 WebM
    console.log('[导出] 保存 WebM 文件...');
    await saveWebmFile(videoBlob, outputPath);
    console.log('[导出] 导出成功');

    if (onProgress) {
      onProgress(100);
    }
  } catch (error) {
    console.error('[导出] 导出失败:', error);
    throw error;
  } finally {
    window.removeEventListener('video-recorder-seek', seekHandler);

    // 恢复原始滚动条样式
    document.body.style.overflow = originalBodyOverflow;
    document.documentElement.style.overflow = originalHtmlOverflow;
  }
}

async function saveWebmFile(webmBlob: Blob, outputPath: string): Promise<void> {
  const { writeFile } = await import('@tauri-apps/plugin-fs');

  const arrayBuffer = await webmBlob.arrayBuffer();
  const uint8Array = new Uint8Array(arrayBuffer);

  await writeFile(outputPath, uint8Array);
}

async function getOutputPath(): Promise<string> {
  const { save } = await import('@tauri-apps/plugin-dialog');

  const path = await save({
    defaultPath: 'ai-board-video.webm',
    filters: [{
      name: 'Video',
      extensions: ['webm'],
    }],
  });

  if (!path) {
    throw new Error('用户取消了保存');
  }

  return path;
}

export function setCurrentMsHandlers(_getter: () => number, _setter: (ms: number) => void) {
  // 保留接口供其他地方使用
}
