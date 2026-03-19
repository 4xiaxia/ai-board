/**
 * 视频录制工具
 * 使用 MediaRecorder API 录制 DOM 元素
 */

export interface RecorderOptions {
  element: HTMLElement;
  fps?: number;
  videoBitsPerSecond?: number;
  onProgress?: (timeMs: number) => void;
}

export class VideoRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private startTime: number = 0;
  private progressTimer: number | null = null;
  private options: RecorderOptions;

  constructor(options: RecorderOptions) {
    this.options = options;
  }

  async start(): Promise<void> {
    const { element, fps = 30, videoBitsPerSecond = 5000000 } = this.options;

    // 使用 captureStream 捕获元素
    // 注意：需要将元素渲染到 canvas 或使用 getDisplayMedia
    try {
      // 方案1：使用 canvas 捕获
      const canvas = await this.elementToCanvas(element);
      this.stream = canvas.captureStream(fps);

      // 创建 MediaRecorder
      const mimeType = this.getSupportedMimeType();
      this.mediaRecorder = new MediaRecorder(this.stream, {
        mimeType,
        videoBitsPerSecond,
      });

      this.chunks = [];
      this.startTime = Date.now();

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.chunks.push(event.data);
        }
      };

      this.mediaRecorder.start(100); // 每100ms收集一次数据

      // 进度回调
      if (this.options.onProgress) {
        this.progressTimer = window.setInterval(() => {
          const elapsed = Date.now() - this.startTime;
          this.options.onProgress?.(elapsed);
        }, 100);
      }
    } catch (error) {
      console.error('录制启动失败:', error);
      throw error;
    }
  }

  async stop(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        reject(new Error('录制器未初始化'));
        return;
      }

      this.mediaRecorder.onstop = () => {
        const mimeType = this.mediaRecorder?.mimeType || 'video/webm';
        const blob = new Blob(this.chunks, { type: mimeType });

        // 清理
        if (this.progressTimer) {
          clearInterval(this.progressTimer);
          this.progressTimer = null;
        }
        if (this.stream) {
          this.stream.getTracks().forEach(track => track.stop());
          this.stream = null;
        }

        // 停止 canvas 绘制
        const canvas = this.stream?.getVideoTracks()[0]?.getSettings();
        if ((canvas as any)?.__stopDrawing) {
          (canvas as any).__stopDrawing();
        }

        resolve(blob);
      };

      this.mediaRecorder.stop();
    });
  }

  pause(): void {
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.pause();
      if (this.progressTimer) {
        clearInterval(this.progressTimer);
        this.progressTimer = null;
      }
    }
  }

  resume(): void {
    if (this.mediaRecorder && this.mediaRecorder.state === 'paused') {
      this.mediaRecorder.resume();
      if (this.options.onProgress && !this.progressTimer) {
        this.progressTimer = window.setInterval(() => {
          const elapsed = Date.now() - this.startTime;
          this.options.onProgress?.(elapsed);
        }, 100);
      }
    }
  }

  private async elementToCanvas(element: HTMLElement): Promise<HTMLCanvasElement> {
    const html2canvas = (await import('html2canvas')).default;

    // 创建离屏 canvas
    const canvas = document.createElement('canvas');

    // 设置 canvas 尺寸为 9:16 标准尺寸
    canvas.width = 1080;
    canvas.height = 1920;

    const ctx = canvas.getContext('2d')!;

    // 持续绘制元素到 canvas
    let isRunning = true;

    const draw = async () => {
      if (!isRunning) return;

      try {
        // 使用 html2canvas 捕获元素
        const snapshot = await html2canvas(element, {
          width: element.offsetWidth,
          height: element.offsetHeight,
          scale: 1,
          logging: false,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#f7f8fa',
        });

        // 清空并绘制到目标 canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 计算缩放比例以适配 9:16
        const scaleX = canvas.width / snapshot.width;
        const scaleY = canvas.height / snapshot.height;
        const scale = Math.min(scaleX, scaleY);

        const scaledWidth = snapshot.width * scale;
        const scaledHeight = snapshot.height * scale;
        const x = (canvas.width - scaledWidth) / 2;
        const y = (canvas.height - scaledHeight) / 2;

        // 绘制背景
        ctx.fillStyle = '#f7f8fa';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // 绘制快照
        ctx.drawImage(snapshot, x, y, scaledWidth, scaledHeight);

        // 继续下一帧（30fps）
        setTimeout(() => draw(), 1000 / 30);
      } catch (error) {
        console.error('绘制帧失败:', error);
        setTimeout(() => draw(), 1000 / 30);
      }
    };

    // 开始绘制
    draw();

    // 保存停止函数的引用
    (canvas as any).__stopDrawing = () => {
      isRunning = false;
    };

    return canvas;
  }

  private getSupportedMimeType(): string {
    const types = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4',
    ];

    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }

    return 'video/webm';
  }

  isRecording(): boolean {
    return this.mediaRecorder?.state === 'recording';
  }

  isPaused(): boolean {
    return this.mediaRecorder?.state === 'paused';
  }
}
