import type { SubtitleCue } from '../shared/types/timeline';

function parseTimestamp(raw: string): number {
  // Supports "HH:MM:SS,mmm" (SRT) and "HH:MM:SS.mmm" (VTT)
  const normalized = raw.replace(',', '.').trim();
  const match = normalized.match(/^(\d+):(\d+):(\d+)\.(\d+)$/);
  if (!match) return 0;
  const [, h, m, s, ms] = match;
  return (
    parseInt(h, 10) * 3600000 +
    parseInt(m, 10) * 60000 +
    parseInt(s, 10) * 1000 +
    parseInt(ms.padEnd(3, '0').slice(0, 3), 10)
  );
}

function parseSrt(text: string): SubtitleCue[] {
  const blocks = text.trim().split(/\n\s*\n/);
  const cues: SubtitleCue[] = [];

  for (const block of blocks) {
    const lines = block.trim().split('\n');
    if (lines.length < 2) continue;

    // Find the timestamp line
    const tsLineIndex = lines.findIndex((l) => l.includes('-->'));
    if (tsLineIndex === -1) continue;

    const tsParts = lines[tsLineIndex].split('-->');
    if (tsParts.length !== 2) continue;

    const startMs = parseTimestamp(tsParts[0]);
    const endMs = parseTimestamp(tsParts[1]);
    const textContent = lines
      .slice(tsLineIndex + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (!textContent) continue;

    cues.push({
      id: `cue-${cues.length + 1}`,
      startMs,
      endMs,
      text: textContent,
      keywords: [],
    });
  }

  return cues;
}

function parseVtt(text: string): SubtitleCue[] {
  // Remove WEBVTT header and any metadata lines before the first blank line separator
  const withoutHeader = text.replace(/^WEBVTT[^\n]*\n/, '');
  return parseSrt(withoutHeader);
}

function parseTxt(text: string): SubtitleCue[] {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return [];

  // Assign ~10 seconds per paragraph, evenly distributed
  const durationPerCue = 10000;
  return paragraphs.map((paragraph, i) => ({
    id: `cue-${i + 1}`,
    startMs: i * durationPerCue,
    endMs: (i + 1) * durationPerCue,
    text: paragraph.replace(/\n/g, ' '),
    keywords: [],
  }));
}

function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot === -1 ? '' : fileName.slice(dot + 1).toLowerCase();
}

export function parseSubtitleFile(text: string, fileName: string): SubtitleCue[] {
  const ext = getExtension(fileName);
  switch (ext) {
    case 'srt':
      return parseSrt(text);
    case 'vtt':
      return parseVtt(text);
    case 'txt':
      return parseTxt(text);
    default:
      return parseSrt(text);
  }
}
