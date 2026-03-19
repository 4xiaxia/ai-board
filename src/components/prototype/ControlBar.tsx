import styles from './ControlBar.module.css';
import type { ChangeEvent } from 'react';

interface ControlBarProps {
  title: string;
  currentMs: number;
  totalMs: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onExport: () => void;
  onSeek: (nextMs: number) => void;
  hasContent: boolean;
  onTestCapture?: () => void; // 临时：测试捕获
}

function ControlBar({
  title,
  currentMs,
  totalMs,
  isPlaying,
  onTogglePlay,
  onExport,
  onSeek,
  hasContent,
  onTestCapture, // 临时：测试捕获
}: ControlBarProps) {
  const progressPercent = totalMs > 0 ? Math.round((currentMs / totalMs) * 100) : 0;

  const formatTime = (ms: number): string => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  };

  const handleSeekChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextMs = Number(event.target.value);
    onSeek(nextMs);
  };

  return (
    <header className={styles.container}>
      <div className={styles.titleWrap}>
        <h1 className={styles.title}>AI白板视频制作</h1>
        <p className={styles.caption}>输入LLM模型接口 - 上传字幕 - 查看效果 - 导出视频</p>
      </div>

      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={onTogglePlay} disabled={!hasContent}>
          {isPlaying ? '暂停' : '播放'}
        </button>
        {/* 临时：测试捕获按钮 */}
        {onTestCapture && (
          <button type="button" className={styles.button} onClick={onTestCapture} disabled={!hasContent}>
            测试捕获
          </button>
        )}
        <button type="button" className={`${styles.button} ${styles.buttonPrimary}`} onClick={onExport} disabled={!hasContent}>
          导出视频
        </button>
      </div>

      <div className={styles.progressWrap}>
        <input
          className={styles.progress}
          type="range"
          min={0}
          max={totalMs}
          value={currentMs}
          onChange={handleSeekChange}
          aria-label="时间轴"
          style={{
            background: `linear-gradient(to right, #111111 ${progressPercent}%, #d9d9d9 ${progressPercent}%)`,
          }}
        />
        <span className={styles.percent}>{formatTime(currentMs)} / {formatTime(totalMs)}</span>
      </div>
    </header>
  );
}

export default ControlBar;
