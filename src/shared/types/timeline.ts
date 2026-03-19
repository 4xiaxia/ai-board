export type PlaybackStatus = 'idle' | 'playing' | 'paused' | 'ended';
export type AccentTone = 'blue' | 'green' | 'orange' | 'pink' | 'violet';
export type RowType = 'title' | 'section' | 'point' | 'flow' | 'table' | 'list';
export type MarkType = 'underline' | 'circle' | 'arrow_right' | 'arrow_down' | 'arrow_both' | 'dashed_line' | 'wavy_line' | 'highlight_box' | 'star';

export interface SubtitleCue {
  id: string;
  startMs: number;
  endMs: number;
  text: string;
  keywords: string[];
}

export interface RowMark {
  type: MarkType;
  tone: AccentTone;
  text?: string; // circle/underline/highlight_box 时指定要标注的关键字（2-3个字）
  leftText?: string; // arrow_both 左侧文字
  rightText?: string; // arrow_both 右侧文字
}

export interface TableCell {
  text: string;
}

export interface BoardRow {
  id: string;
  appearAtMs: number;
  rowType: RowType;
  tone: AccentTone;
  text: string;
  subText?: string;
  mark?: RowMark;
  indentLevel?: number;
  // 表格专用
  tableData?: {
    headers: string[];
    rows: string[][];
  };
  // 列表专用
  listItems?: string[];
  listStyle?: 'bullet' | 'number' | 'star';
}

export type AnalysisStatus = 'idle' | 'loading' | 'done' | 'error';
