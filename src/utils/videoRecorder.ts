/**
 * 视频录制工具 - 关键帧优化版本
 * 只在关键时刻捕获画面，其他帧复用
 */

import type { BoardRow } from '../shared/types/timeline';

export interface RecorderOptions {
  element: HTMLElement;
  boardRows: BoardRow[];
  totalDurationMs: number;
  fps?: number;
  onProgress?: (progress: number) => void;
}

interface KeyFrame {
  timestampMs: number;
  needCapture: boolean; // 是否需要真实捕获
}

export class VideoRecorder {
  private options: RecorderOptions;
  private keyFrames: KeyFrame[] = [];

  constructor(options: RecorderOptions) {
    this.options = options;
    this.calculateKeyFrames();
  }

  /**
   * 计算所有关键帧时刻
   */
  private calculateKeyFrames(): void {
    const { boardRows, totalDurationMs, fps = 30 } = this.options;
    const frameInterval = 1000 / fps;
    const totalFrames = Math.ceil(totalDurationMs / frameInterval);

    // 标记需要捕获的时刻
    const captureTimestamps = new Set<number>();

    // 1. 每个元素出现前后 1000ms 需要捕获
    boardRows.forEach(row => {
      const appearMs = row.appearAtMs;
      const startMs = Math.max(0, appearMs - 1000);
      const endMs = Math.min(totalDurationMs, appearMs + 1000);

      // 在这个时间段内每隔 33ms 捕获一次（30fps）
      for (let t = startMs; t <= endMs; t += 33) {
        const frameIndex = Math.round(t / frameInterval);
        const frameTime = frameIndex * frameInterval;
        captureTimestamps.add(frameTime);
      }
    });

    // 2. 生成所有帧，标记哪些需要捕获
    this.keyFrames = [];
    for (let i = 0; i < totalFrames; i++) {
      const timestampMs = Math.round(i * frameInterval);
      this.keyFrames.push({
        timestampMs,
        needCapture: captureTimestamps.has(timestampMs),
      });
    }

    console.log('[录制器] 总帧数:', totalFrames);
    console.log('[录制器] 需要捕获的帧数:', captureTimestamps.size);
    console.log('[录制器] 优化比例:', ((1 - captureTimestamps.size / totalFrames) * 100).toFixed(1) + '%');
  }

  /**
   * 开始录制
   */
  async start(): Promise<Blob> {
    const { element, onProgress } = this.options;
    const html2canvas = (await import('html2canvas')).default;

    console.log('[录制器] 开始捕获关键帧...');

    const capturedFrames = new Map<number, Blob>();
    let lastCapturedBlob: Blob | null = null;

    // 捕获所有需要的关键帧
    const captureTasks = this.keyFrames.filter(kf => kf.needCapture);

    for (let i = 0; i < captureTasks.length; i++) {
      const keyFrame = captureTasks[i];

      // 更新播放进度到这一帧
      await this.seekToTime(keyFrame.timestampMs);

      // 等待 DOM 更新
      await new Promise(resolve => setTimeout(resolve, 50));

      // 捕获当前画面
      try {
        // 使用 dom-to-image-more 替代 html2canvas
        const domtoimage = (await import('dom-to-image-more')).default;

        // 找到 .board 元素（不含头像）
        const boardElement = element.querySelector('[class*="board"]') as HTMLElement;
        if (!boardElement) {
          throw new Error('找不到 board 元素');
        }

        const rect = boardElement.getBoundingClientRect();
        const dataUrl = await domtoimage.toPng(boardElement, {
          width: rect.width * 3,
          height: rect.height * 3,
          style: {
            transform: 'scale(3)',
            transformOrigin: 'top left',
          },
          filter: (element: Element) => {
            if (!element || !element.classList) return true;
            return !element.classList.contains('measureLayer') &&
                   element.getAttribute('aria-hidden') !== 'true';
          },
        });

        // 加载图片
        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = dataUrl;
        });

        // 创建 9:16 的目标 canvas
        const targetCanvas = document.createElement('canvas');
        targetCanvas.width = 1080;
        targetCanvas.height = 1920;
        const ctx = targetCanvas.getContext('2d')!;

        // 绘制背景
        ctx.fillStyle = '#f7f8fa';
        ctx.fillRect(0, 0, 1080, 1920);

        // 直接按 9:16 比例缩放填充
        const targetRatio = 9 / 16;
        const sourceRatio = img.width / img.height;

        let drawWidth, drawHeight, drawX, drawY;

        if (sourceRatio > targetRatio) {
          drawHeight = 1920;
          drawWidth = img.width * (1920 / img.height);
          drawX = (1080 - drawWidth) / 2;
          drawY = 0;
        } else {
          drawWidth = 1080;
          drawHeight = img.height * (1080 / img.width);
          drawX = 0;
          drawY = (1920 - drawHeight) / 2;
        }

        ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);

        // 转为 blob
        const blob = await new Promise<Blob>((resolve) => {
          targetCanvas.toBlob((b) => resolve(b!), 'image/png');
        });

        capturedFrames.set(keyFrame.timestampMs, blob);
        lastCapturedBlob = blob;

        console.log(`[录制器] 捕获帧 ${i + 1}/${captureTasks.length} @ ${keyFrame.timestampMs}ms`);

        if (onProgress) {
          // 捕获阶段占 0-90%
          const captureProgress = Math.round(((i + 1) / captureTasks.length) * 90);
          onProgress(captureProgress);
        }
      } catch (error) {
        console.error('[录制器] 捕获失败:', error);
      }
    }

    console.log('[录制器] 关键帧捕获完成，开始合成视频...');

    // 合成所有帧
    return await this.composeVideo(capturedFrames, lastCapturedBlob, onProgress);
  }

  /**
   * 跳转到指定时间（需要外部配合）
   */
  private async seekToTime(ms: number): Promise<void> {
    // 触发外部的时间跳转
    const event = new CustomEvent('video-recorder-seek', { detail: { ms } });
    window.dispatchEvent(event);

    // 等待跳转完成
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * 合成视频
   */
  private async composeVideo(
    capturedFrames: Map<number, Blob>,
    fallbackBlob: Blob | null,
    onProgress?: (progress: number) => void
  ): Promise<Blob> {
    // 创建 canvas 用于合成
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d')!;

    // 使用 MediaRecorder 录制
    const stream = canvas.captureStream(30);
    const mediaRecorder = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp9',
      videoBitsPerSecond: 5000000,
    });

    const chunks: Blob[] = [];
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    mediaRecorder.start();

    // 逐帧绘制
    let lastImage: HTMLImageElement | null = null;
    const totalFrames = this.keyFrames.length;

    for (let i = 0; i < totalFrames; i++) {
      const keyFrame = this.keyFrames[i];
      const blob = capturedFrames.get(keyFrame.timestampMs);

      if (blob) {
        // 有新捕获的帧，加载并绘制
        const img = await this.blobToImage(blob);
        lastImage = img;
      }

      // 绘制当前帧（复用上一帧或新帧）
      if (lastImage) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(lastImage, 0, 0, canvas.width, canvas.height);
      }

      // 更新进度（合成阶段占 90-100%）
      if (onProgress && i % 10 === 0) {
        const composeProgress = 90 + Math.round((i / totalFrames) * 10);
        onProgress(composeProgress);
      }

      // 等待一帧时间
      await new Promise(resolve => setTimeout(resolve, 1000 / 30));
    }

    // 停止录制
    mediaRecorder.stop();

    return new Promise((resolve) => {
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        console.log('[录制器] 视频合成完成，大小:', blob.size);
        if (onProgress) {
          onProgress(100);
        }
        resolve(blob);
      };
    });
  }

  /**
   * Blob 转 Image
   */
  private blobToImage(blob: Blob): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(blob);
    });
  }
}
