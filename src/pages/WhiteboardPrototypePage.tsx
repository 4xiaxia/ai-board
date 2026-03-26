import { useEffect, useState, useCallback, useRef } from 'react';
import ControlBar from '../components/prototype/ControlBar';
import TimelinePanel from '../components/prototype/TimelinePanel';
import BoardStage from '../components/prototype/BoardStage';
import SettingsPanel from '../components/prototype/SettingsPanel';
import Toast from '../components/prototype/Toast';
import { parseSubtitleFile } from '../utils/subtitleParser';
import { analyzeSubtitles } from '../utils/aiAnalyzer';
import { exportVideo, setCurrentMsHandlers } from '../utils/videoExporter';
import type { PlaybackStatus, SubtitleCue, BoardRow, AnalysisStatus } from '../shared/types/timeline';
import styles from './WhiteboardPrototypePage.module.css';

const TICK_MS = 120;
const STORAGE_KEY = 'nao-settings';

interface SavedSettings {
  requestUrl: string;
  apiKey: string;
  modelName: string;
  fontSize: string;
  fontFileName: string;
}

function loadSettings(): SavedSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as SavedSettings;
  } catch { /* ignore */ }
  return { requestUrl: '', apiKey: '', modelName: '', fontSize: '1', fontFileName: '1.ttf' };
}

function saveSettings(settings: SavedSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

function WhiteboardPrototypePage() {
  const [currentMs, setCurrentMs] = useState<number>(0);
  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>('idle');

  const [subtitleCues, setSubtitleCues] = useState<SubtitleCue[]>([]);
  const [boardRows, setBoardRows] = useState<BoardRow[]>([]);
  const [title, setTitle] = useState<string>('');
  const [totalDurationMs, setTotalDurationMs] = useState<number>(0);
  const [analysisStatus, setAnalysisStatus] = useState<AnalysisStatus>('idle');
  const [analysisError, setAnalysisError] = useState<string>('');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const boardStageRef = useRef<HTMLDivElement | null>(null);

  const initial = loadSettings;
  const [requestUrl, setRequestUrl] = useState<string>(() => initial().requestUrl);
  const [apiKey, setApiKey] = useState<string>(() => initial().apiKey);
  const [modelName, setModelName] = useState<string>(() => initial().modelName);
  const [fontSize, setFontSize] = useState<string>(() => initial().fontSize);
  const [fontFileName, setFontFileName] = useState<string>(() => initial().fontFileName);
  const [showAvatar, setShowAvatar] = useState<boolean>(true);

  useEffect(() => {
    saveSettings({ requestUrl, apiKey, modelName, fontSize, fontFileName });
  }, [requestUrl, apiKey, modelName, fontSize, fontFileName]);

  // 设置视频导出的时间控制函数
  useEffect(() => {
    setCurrentMsHandlers(
      () => currentMs,
      (ms: number) => setCurrentMs(ms)
    );
  }, [currentMs]);

  const isPlaying = playbackStatus === 'playing';

  useEffect(() => {
    if (!isPlaying) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setCurrentMs((prev) => {
        const next = prev + TICK_MS;
        if (next >= totalDurationMs) {
          setPlaybackStatus('ended');
          return totalDurationMs;
        }
        return next;
      });
    }, TICK_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [isPlaying, totalDurationMs]);

  const handleTogglePlay = (): void => {
    if (totalDurationMs === 0) return;
    setPlaybackStatus((prev) => {
      if (prev === 'playing') {
        return 'paused';
      }
      if (currentMs >= totalDurationMs) {
        setCurrentMs(0);
      }
      return 'playing';
    });
  };

  const handleSeek = (nextMs: number): void => {
    const clamped = Math.max(0, Math.min(nextMs, totalDurationMs));
    setCurrentMs(clamped);
    if (clamped >= totalDurationMs) {
      setPlaybackStatus('ended');
      return;
    }
    setPlaybackStatus((prev) => (prev === 'playing' ? 'playing' : 'paused'));
  };

  const handleFileUpload = useCallback(async (file: File, isRegeneration = false) => {
    // Check API settings
    if (!requestUrl || !apiKey || !modelName) {
      setAnalysisError('请先在右侧面板填写 API 地址、密钥和模型名称');
      setAnalysisStatus('error');
      return;
    }

    try {
      // 1. Read file
      console.log('[nao] 步骤1: 开始读取文件', file.name, file.size);
      const text = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('文件读取失败'));
        reader.readAsText(file);
      });
      console.log('[nao] 步骤2: 文件读取完成, 长度:', text.length);

      // 2. Parse
      const cues = parseSubtitleFile(text, file.name);
      console.log('[nao] 步骤3: 解析完成, 字幕条数:', cues.length);
      if (cues.length === 0) {
        setAnalysisError('字幕文件解析结果为空，请检查文件格式');
        setAnalysisStatus('error');
        return;
      }

      setSubtitleCues(cues);
      const duration = cues[cues.length - 1].endMs;
      setTotalDurationMs(duration);
      setCurrentMs(0);
      setPlaybackStatus('idle');
      setBoardRows([]);
      setTitle('');
      setAnalysisError('');
      setAnalysisStatus('loading');

      // 3. AI analysis
      console.log('[nao] 步骤4: 开始 AI 分析, URL:', requestUrl);
      const previousStructure = isRegeneration && boardRows.length > 0
        ? boardRows.map(r => r.rowType).join(',')
        : undefined;
      const rows = await analyzeSubtitles(cues, { requestUrl, apiKey, modelName }, previousStructure);
      console.log('[nao] 步骤5: AI 分析完成, 行数:', rows.length);
      setBoardRows(rows);

      const titleRow = rows.find((r) => r.rowType === 'title');
      setTitle(titleRow?.text ?? '白板内容');

      setAnalysisStatus('done');
    } catch (err) {
      console.error('[nao] 出错:', err);
      const message = err instanceof Error ? err.message : '分析失败';
      setAnalysisError(message);
      setAnalysisStatus('error');
    }
  }, [requestUrl, apiKey, modelName, boardRows]);

  const handleRowTextChange = useCallback((rowId: string, field: 'text' | 'subText', value: string) => {
    setBoardRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row)),
    );
    if (field === 'text') {
      const row = boardRows.find((r) => r.id === rowId);
      if (row?.rowType === 'title') {
        setTitle(value);
      }
    }
  }, [boardRows]);

  // 临时：测试捕获功能
  const handleTestCapture = useCallback(async () => {
    if (!boardStageRef.current) {
      alert('找不到白板元素');
      return;
    }

    try {
      // 使用当前进度条时间，不跳转
      console.log('[测试] 捕获当前时间:', currentMs, 'ms');
      await new Promise(resolve => setTimeout(resolve, 100));

      // 找到 .board 元素（不含头像）
      const boardElement = boardStageRef.current.querySelector('[class*="board"]') as HTMLElement;
      if (!boardElement) {
        alert('找不到 board 元素');
        return;
      }

      // 使用 dom-to-image-more 替代 html2canvas
      const domtoimage = (await import('dom-to-image-more')).default;

      // 先获取原始尺寸，使用 3 倍分辨率提高清晰度
      const rect = boardElement.getBoundingClientRect();
      console.log('[测试] board 元素尺寸:', rect.width, 'x', rect.height);

      const dataUrl: string = await domtoimage.toPng(boardElement, {
        width: rect.width * 3,
        height: rect.height * 3,
        style: {
          transform: 'scale(3)',
          transformOrigin: 'top left',
        },
        filter: (element: Element) => {
          // 忽略 measureLayer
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

      console.log('[测试] 捕获图片尺寸:', img.width, 'x', img.height);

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
        // 源图更宽，以高度为准
        drawHeight = 1920;
        drawWidth = img.width * (1920 / img.height);
        drawX = (1080 - drawWidth) / 2;
        drawY = 0;
      } else {
        // 源图更高，以宽度为准
        drawWidth = 1080;
        drawHeight = img.height * (1080 / img.width);
        drawX = 0;
        drawY = (1920 - drawHeight) / 2;
      }

      // 绘制内容
      ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);

      // 下载截图（文件名包含时间）
      const timeSeconds = Math.floor(currentMs / 1000);
      const link = document.createElement('a');
      link.download = `test-capture-${timeSeconds}s.png`;
      targetCanvas.toBlob((blob) => {
        if (blob) {
          link.href = URL.createObjectURL(blob);
          link.click();
        }
      }, 'image/png');

      console.log(`[测试] 已下载 ${timeSeconds} 秒截图`);
      alert(`截图已下载（${timeSeconds}秒）`);
    } catch (error) {
      console.error('[测试] 捕获失败:', error);
      alert('捕获失败: ' + (error as Error).message);
    }
  }, [currentMs]);

  const handleExport = useCallback(async () => {
    if (!boardStageRef.current) {
      setToast({ message: '找不到白板元素', type: 'error' });
      return;
    }

    setIsExporting(true);
    setExportProgress(0);

    try {
      await exportVideo({
        boardRows,
        subtitleCues,
        totalDurationMs,
        fontSize,
        fontFileName,
        stageElement: boardStageRef.current,
        onProgress: (progress) => {
          setExportProgress(progress);
        },
        onPlaybackControl: (action) => {
          if (action === 'play') {
            setPlaybackStatus('playing');
          } else if (action === 'pause') {
            setPlaybackStatus('paused');
          } else if (action === 'stop') {
            setPlaybackStatus('idle');
          }
        },
        getCurrentMs: () => currentMs,
        setCurrentMs: (ms) => setCurrentMs(ms),
      });
      setToast({ message: '视频导出成功！', type: 'success' });
    } catch (err) {
      console.error('导出失败:', err);
      const message = err instanceof Error ? err.message : '视频导出失败';
      if (message !== '用户取消了保存') {
        setToast({ message: '导出失败: ' + message, type: 'error' });
      }
    } finally {
      setIsExporting(false);
      setExportProgress(0);
    }
  }, [boardRows, subtitleCues, totalDurationMs, fontSize, fontFileName, currentMs]);

  return (
    <main className={styles.page}>
      <ControlBar
        title={title || '白板原型'}
        currentMs={currentMs}
        totalMs={totalDurationMs}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        onExport={handleExport}
        onSeek={handleSeek}
        hasContent={subtitleCues.length > 0}
        onTestCapture={handleTestCapture} // 临时：测试捕获
      />

      <section className={styles.contentGrid}>
        <TimelinePanel
          cues={subtitleCues}
          currentMs={currentMs}
          onJump={handleSeek}
          onFileUpload={handleFileUpload}
          analysisStatus={analysisStatus}
          analysisError={analysisError}
        />
        <div ref={boardStageRef}>
          <BoardStage
            currentMs={currentMs}
            boardRows={boardRows}
            fontSize={fontSize}
            fontFileName={fontFileName}
            isPlaying={isPlaying}
            showAvatar={showAvatar}
            onRowTextChange={handleRowTextChange}
          />
        </div>
        <SettingsPanel
          requestUrl={requestUrl}
          onRequestUrlChange={setRequestUrl}
          apiKey={apiKey}
          onApiKeyChange={setApiKey}
          modelName={modelName}
          onModelNameChange={setModelName}
          fontSize={fontSize}
          onFontSizeChange={setFontSize}
          fontFileName={fontFileName}
          onFontFileNameChange={setFontFileName}
          showAvatar={showAvatar}
          onShowAvatarChange={setShowAvatar}
        />
      </section>

      {isExporting && (
        <div className={styles.exportOverlay}>
          <div className={styles.exportModal}>
            <div className={styles.exportSpinner}></div>
            <p className={styles.exportText}>正在导出视频...</p>
            <div className={styles.exportProgress}>
              <div className={styles.exportProgressBar} style={{ width: `${exportProgress}%` }}></div>
            </div>
            <p className={styles.exportPercent}>{Math.round(exportProgress)}%</p>
          </div>
        </div>
      )}

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </main>
  );
}

export default WhiteboardPrototypePage;
