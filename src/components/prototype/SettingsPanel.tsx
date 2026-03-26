import styles from './SettingsPanel.module.css';
import { useState, type ChangeEvent } from 'react';
import fontsCssText from '../../assets/fonts.css?raw';

interface SettingsPanelProps {
  requestUrl: string;
  onRequestUrlChange: (nextValue: string) => void;
  apiKey: string;
  onApiKeyChange: (nextValue: string) => void;
  modelName: string;
  onModelNameChange: (nextValue: string) => void;
  fontSize: string;
  onFontSizeChange: (nextValue: string) => void;
  fontFileName: string;
  onFontFileNameChange: (nextValue: string) => void;
  showAvatar: boolean;
  onShowAvatarChange: (nextValue: boolean) => void;
}

const FONT_SCALE_STEPS = [0.6, 0.85, 1, 1.2, 1.4];
const FONT_SCALE_LABELS = ['极小', '小', '默认', '大', '特大'];

const FONT_NAME_MAP: Record<string, string> = {
  '1.ttf': '字体1',
  '2.ttf': '字体2',
  '3.ttf': '字体3',
  '4.ttf': '字体4',
};

function getFontFileOptions(fontFaceCss: string): string[] {
  const matches = Array.from(fontFaceCss.matchAll(/\.\/fonts\/([^'")\s]+\.[a-z0-9]+)/gi));
  const uniqueNames = new Set<string>();
  matches.forEach((match) => {
    const fileName = match[1];
    if (fileName) {
      uniqueNames.add(fileName);
    }
  });
  return uniqueNames.size > 0 ? Array.from(uniqueNames) : ['未检测到字体文件'];
}

function SettingsPanel({
  requestUrl,
  onRequestUrlChange,
  apiKey,
  onApiKeyChange,
  modelName,
  onModelNameChange,
  fontSize,
  onFontSizeChange,
  fontFileName,
  onFontFileNameChange,
  showAvatar,
  onShowAvatarChange,
}: SettingsPanelProps) {
  const fontFileOptions = getFontFileOptions(fontsCssText);
  const [testStatus, setTestStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  const handleTest = async () => {
    if (!requestUrl || !apiKey || !modelName) {
      setTestStatus('error');
      return;
    }
    setTestStatus('loading');
    try {
      let url = requestUrl.replace(/\/+$/, '');
      if (!url.endsWith('/chat/completions')) {
        url += '/chat/completions';
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelName,
          messages: [{ role: 'user', content: 'hi' }],
          max_tokens: 1,
        }),
      });
      setTestStatus(res.ok ? 'success' : 'error');
    } catch {
      setTestStatus('error');
    }
  };

  return (
    <section className={styles.container}>
      <div className={styles.header}>
        <h2 className={styles.title}>设置</h2>
        <button
          type="button"
          className={`${styles.testButton} ${testStatus === 'success' ? styles.testSuccess : ''} ${testStatus === 'error' ? styles.testError : ''}`}
          onClick={handleTest}
          disabled={testStatus === 'loading'}
        >
          {testStatus === 'loading' ? '测试中...' : testStatus === 'success' ? '连接成功' : testStatus === 'error' ? '连接失败' : '测试连接'}
        </button>
      </div>
      <div className={styles.group}>
        <label className={styles.label} htmlFor="requestUrl">
          请求地址 URL
        </label>
        <input
          id="requestUrl"
          className={styles.input}
          type="text"
          value={requestUrl}
          onChange={(event: ChangeEvent<HTMLInputElement>) => onRequestUrlChange(event.target.value)}
          placeholder="https://api.example.com/v1"
        />
      </div>
      <div className={styles.group}>
        <label className={styles.label} htmlFor="apiKey">
          API Key
        </label>
        <input
          id="apiKey"
          className={styles.input}
          type="password"
          value={apiKey}
          onChange={(event: ChangeEvent<HTMLInputElement>) => onApiKeyChange(event.target.value)}
          placeholder="请输入 API Key"
        />
      </div>
      <div className={styles.group}>
        <label className={styles.label} htmlFor="modelName">
          模型名称
        </label>
        <input
          id="modelName"
          className={styles.input}
          type="text"
          value={modelName}
          onChange={(event: ChangeEvent<HTMLInputElement>) => onModelNameChange(event.target.value)}
          placeholder="gpt-4o-mini"
        />
      </div>
      <div className={styles.group}>
        <label className={styles.label} htmlFor="fontSize">
          字号
        </label>
        <input
          id="fontSize"
          className={styles.slider}
          type="range"
          min={0}
          max={FONT_SCALE_STEPS.length - 1}
          step={1}
          value={FONT_SCALE_STEPS.indexOf(Number(fontSize)) === -1 ? 2 : FONT_SCALE_STEPS.indexOf(Number(fontSize))}
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            onFontSizeChange(String(FONT_SCALE_STEPS[Number(e.target.value)]));
          }}
        />
        <div className={styles.sliderLabels}>
          {FONT_SCALE_LABELS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>
      <div className={styles.group}>
        <label className={styles.label}>字体</label>
        <div className={styles.fontButtons}>
          {fontFileOptions.map((fileName) => {
            const displayName = FONT_NAME_MAP[fileName] || fileName.replace(/\.ttf$/i, '');
            return (
              <button
                key={fileName}
                type="button"
                className={`${styles.fontButton}${fontFileName === fileName ? ` ${styles.fontButtonActive}` : ''}`}
                onClick={() => onFontFileNameChange(fileName)}
              >
                {displayName}
              </button>
            );
          })}
        </div>
      </div>
      <div className={styles.group}>
        <div className={styles.switchRow}>
          <span className={styles.switchLabel}>显示头像</span>
          <button
            type="button"
            className={`${styles.switch} ${showAvatar ? styles.switchOn : ''}`}
            onClick={() => onShowAvatarChange(!showAvatar)}
            role="switch"
            aria-checked={showAvatar}
          >
            <span className={styles.switchThumb} />
          </button>
        </div>
      </div>
    </section>
  );
}

export default SettingsPanel;
