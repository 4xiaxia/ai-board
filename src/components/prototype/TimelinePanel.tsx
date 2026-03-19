import { useId, useRef, useState } from 'react';
import styles from './TimelinePanel.module.css';
import type { SubtitleCue, AnalysisStatus } from '../../shared/types/timeline';

interface TimelinePanelProps {
  cues: SubtitleCue[];
  currentMs: number;
  onJump: (nextMs: number) => void;
  onFileUpload: (file: File, isRegeneration?: boolean) => void;
  analysisStatus: AnalysisStatus;
  analysisError: string;
}

function TimelinePanel({ cues, currentMs, onJump, onFileUpload, analysisStatus, analysisError }: TimelinePanelProps) {
  const fileInputId = useId();
  const [selectedSubtitleName, setSelectedSubtitleName] = useState<string>('');
  const [fileInputKey, setFileInputKey] = useState(0);
  const lastFileRef = useRef<File | null>(null);

  return (
    <section className={styles.container}>
      <div className={styles.header}>
        <h2 className={styles.title}>字幕时间轴</h2>
        <div className={styles.headerActions}>
          <label className={`${styles.uploadButton} ${analysisStatus === 'loading' ? styles.uploadButtonDisabled : ''}`} htmlFor={fileInputId}>
            上传字幕
          </label>
          {lastFileRef.current && (
            <button
              type="button"
              className={styles.regenButton}
              title="重新生成"
              disabled={analysisStatus === 'loading'}
              onClick={() => {
                if (lastFileRef.current) {
                  onFileUpload(lastFileRef.current, true);
                }
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 2v6h-6" />
                <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
                <path d="M3 22v-6h6" />
                <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
              </svg>
            </button>
          )}
        </div>
        <input
          key={fileInputKey}
          id={fileInputId}
          className={styles.fileInput}
          type="file"
          accept=".srt,.vtt,.txt"
          disabled={analysisStatus === 'loading'}
          onChange={(event) => {
            const nextFile = event.target.files?.[0];
            if (nextFile) {
              setSelectedSubtitleName(nextFile.name);
              lastFileRef.current = nextFile;
              setTimeout(() => {
                onFileUpload(nextFile);
                setFileInputKey((k) => k + 1);
              }, 0);
            }
          }}
        />
      </div>
      {selectedSubtitleName && (
        <p className={styles.fileName} title={selectedSubtitleName}>
          {selectedSubtitleName}
        </p>
      )}

      {analysisStatus === 'loading' && (
        <div className={styles.statusMessage}>
          <span className={styles.loadingSpinner}></span>
          AI 分析中...
        </div>
      )}
      {analysisStatus === 'error' && analysisError && (
        <p className={styles.errorMessage}>{analysisError}</p>
      )}

      {cues.length === 0 && analysisStatus === 'idle' && (
        <p className={styles.emptyHint}>上传 SRT / VTT / TXT 字幕文件以开始</p>
      )}

      <ul className={styles.list}>
        {cues.map((cue, index) => {
          const isLastCue = index === cues.length - 1;
          const isActive =
            currentMs >= cue.startMs &&
            (isLastCue ? currentMs <= cue.endMs : currentMs < cue.endMs);
          return (
            <li key={cue.id}>
              <button
                type="button"
                className={`${styles.item} ${isActive ? styles.itemActive : ''}`}
                onClick={() => onJump(cue.startMs)}
              >
                <span className={styles.time}>{formatMs(cue.startMs)}</span>
                <span className={styles.text}>{cue.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function formatMs(value: number): string {
  const totalSeconds = Math.floor(value / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default TimelinePanel;
