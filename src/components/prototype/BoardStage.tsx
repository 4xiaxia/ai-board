import React, { useState, useRef, useEffect, useLayoutEffect, useMemo, Fragment } from 'react';
import styles from './BoardStage.module.css';
import avatarUrl from '../../assets/avatar.png';
import type { BoardRow, AccentTone } from '../../shared/types/timeline';

interface BoardStageProps {
  currentMs: number;
  boardRows: BoardRow[];
  fontSize: string;
  fontFileName: string;
  onRowTextChange?: (rowId: string, field: 'text' | 'subText', value: string) => void;
}

interface RenderConnectorItem {
  key: string;
  kind: 'connector';
  tone: AccentTone;
}

interface RenderRowItem {
  key: string;
  kind: 'row';
  row: BoardRow;
}

type RenderItem = RenderConnectorItem | RenderRowItem;

function isSamePages(prevPages: RenderItem[][], nextPages: RenderItem[][]): boolean {
  if (prevPages.length !== nextPages.length) {
    return false;
  }

  return prevPages.every((page, pageIndex) => {
    const nextPage = nextPages[pageIndex];
    if (page.length !== nextPage.length) {
      return false;
    }
    return page.every((item, itemIndex) => item.key === nextPage[itemIndex]?.key);
  });
}

function EditableText({
  value,
  className,
  onCommit,
}: {
  value: string;
  className?: string;
  onCommit?: (next: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const startEdit = () => {
    if (!onCommit) return;
    setDraft(value);
    setEditing(true);
  };

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed && trimmed !== value) {
      onCommit?.(trimmed);
    }
  };

  if (editing) {
    return (
      <input
        className={`${styles.inlineEdit} ${className ?? ''}`}
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={e => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') setEditing(false);
        }}
        autoFocus
      />
    );
  }

  return (
    <span className={className} onDoubleClick={startEdit}>
      {value}
    </span>
  );
}

function renderMarkedText(text: string, mark?: BoardRow['mark']) {
  if (!mark) return text;

  if (mark.type === 'circle' && mark.text) {
    const idx = text.indexOf(mark.text);
    if (idx !== -1) {
      return (
        <>
          {text.slice(0, idx)}
          <span className={styles.circledWord}>{mark.text}</span>
          {text.slice(idx + mark.text.length)}
        </>
      );
    }
  }

  if (mark.type === 'underline') {
    if (mark.text) {
      const idx = text.indexOf(mark.text);
      if (idx !== -1) {
        return (
          <>
            {text.slice(0, idx)}
            <span className={styles.highlightWord}>{mark.text}</span>
            {text.slice(idx + mark.text.length)}
          </>
        );
      }
    }
  }

  if (mark.type === 'highlight_box' && mark.text) {
    const idx = text.indexOf(mark.text);
    if (idx !== -1) {
      return (
        <>
          {text.slice(0, idx)}
          <span className={styles.highlightBox}>{mark.text}</span>
          {text.slice(idx + mark.text.length)}
        </>
      );
    }
  }

  if (mark.type === 'star' && mark.text) {
    const idx = text.indexOf(mark.text);
    if (idx !== -1) {
      return (
        <>
          {text.slice(0, idx)}
          <span className={styles.starWord}>{mark.text}</span>
          {text.slice(idx + mark.text.length)}
        </>
      );
    }
  }

  if (mark.type === 'wavy_line' && mark.text) {
    const idx = text.indexOf(mark.text);
    if (idx !== -1) {
      return (
        <>
          {text.slice(0, idx)}
          <span className={styles.wavyWord}>{mark.text}</span>
          {text.slice(idx + mark.text.length)}
        </>
      );
    }
  }

  return text;
}

function renderBoardRow(row: BoardRow, onRowTextChange?: (rowId: string, field: 'text' | 'subText', value: string) => void) {
  const hasFullUnderline = row.mark?.type === 'underline' && !row.mark.text;
  const hasInlineMark = row.mark && (
    row.mark.type === 'circle' ||
    row.mark.type === 'underline' ||
    row.mark.type === 'highlight_box' ||
    row.mark.type === 'star' ||
    row.mark.type === 'wavy_line'
  ) && row.mark.text;

  const ROW_TYPE_CLASS_MAP: Record<string, string> = {
    title: styles.rowTitle,
    section: styles.rowSection,
    point: styles.rowPoint,
    flow: styles.rowFlow,
    table: styles.rowTable,
    list: styles.rowList,
  };

  const TONE_CLASS_MAP: Record<string, string> = {
    blue: styles.toneBlue,
    green: styles.toneGreen,
    orange: styles.toneOrange,
    pink: styles.tonePink,
    violet: styles.toneViolet,
  };

  // Table row
  if (row.rowType === 'table' && row.tableData) {
    return (
      <div className={`${styles.row} ${ROW_TYPE_CLASS_MAP[row.rowType]} ${TONE_CLASS_MAP[row.tone]}`}>
        {row.text && <div className={styles.listTitle}>{row.text}</div>}
        <div className={styles.tableWrapper}>
          <div className={styles.tableHeader}>
            {row.tableData.headers.map((header, idx) => (
              <div key={idx} className={styles.tableHeaderCell}>{header}</div>
            ))}
          </div>
          {row.tableData.rows.map((rowData, rowIdx) => (
            <div key={rowIdx} className={styles.tableRow}>
              {rowData.map((cell, cellIdx) => (
                <div key={cellIdx} className={styles.tableCell}>{cell}</div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // List row
  if (row.rowType === 'list' && row.listItems) {
    return (
      <div className={`${styles.row} ${ROW_TYPE_CLASS_MAP[row.rowType]} ${TONE_CLASS_MAP[row.tone]}`}>
        {row.text && <div className={styles.listTitle}>{row.text}</div>}
        <div className={styles.listItems}>
          {row.listItems.map((item, idx) => (
            <div key={idx} className={styles.listItem}>
              {row.listStyle === 'number' && <span className={styles.listNumber}>{idx + 1}.</span>}
              {row.listStyle === 'star' && <span className={styles.listStar}>★</span>}
              {(!row.listStyle || row.listStyle === 'bullet') && <span className={styles.listBullet} />}
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.row} ${ROW_TYPE_CLASS_MAP[row.rowType]} ${TONE_CLASS_MAP[row.tone]}`}>
      {row.rowType === 'flow' ? (
        <div className={styles.flowInner}>
          <EditableText
            value={row.text}
            className={styles.rowText}
            onCommit={onRowTextChange ? (v) => onRowTextChange(row.id, 'text', v) : undefined}
          />
        </div>
      ) : (
        <>
          {hasInlineMark ? (
            <span className={styles.rowText}>
              {renderMarkedText(row.text, row.mark)}
            </span>
          ) : (
            <EditableText
              value={row.text}
              className={`${styles.rowText}${hasFullUnderline ? ` ${styles.highlightFull}` : ''}`}
              onCommit={onRowTextChange ? (v) => onRowTextChange(row.id, 'text', v) : undefined}
            />
          )}
          {row.subText && (
            <EditableText
              value={row.subText}
              className={styles.rowSubText}
              onCommit={onRowTextChange ? (v) => onRowTextChange(row.id, 'subText', v) : undefined}
            />
          )}
          {row.mark && row.mark.type === 'dashed_line' && (
            <span className={styles.dashedLine} />
          )}
          {row.mark && row.mark.type === 'arrow_both' && (
            <div className={styles.markArrowBoth}>
              <span className={styles.arrowBothText}>{row.mark.leftText || '左侧'}</span>
              <span className={styles.arrowBothLine} />
              <span className={styles.arrowBothText}>{row.mark.rightText || '右侧'}</span>
            </div>
          )}
          {row.mark && (row.mark.type === 'arrow_right' || row.mark.type === 'arrow_down') && (
            <span className={`${styles.mark} ${styles[`markArrow${row.mark.type === 'arrow_right' ? 'Right' : 'Down'}`]}`} />
          )}
        </>
      )}
    </div>
  );
}

export default function BoardStage({ currentMs, boardRows, fontSize, fontFileName, onRowTextChange }: BoardStageProps) {
  const visibleRows = boardRows.filter(row => currentMs >= row.appearAtMs);
  const boardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const measureRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [boardHeight, setBoardHeight] = useState<number>(0);
  const [pages, setPages] = useState<RenderItem[][]>([]);

  const renderItems = useMemo<RenderItem[]>(() => {
    return visibleRows.flatMap<RenderItem>((row, idx) => {
      const prevRow = visibleRows[idx - 1];
      const showConnector = row.rowType === 'flow' && prevRow?.rowType === 'flow';
      if (!showConnector) {
        return [{ key: row.id, kind: 'row', row }];
      }
      return [
        { key: `conn-${row.id}`, kind: 'connector', tone: prevRow.tone },
        { key: row.id, kind: 'row', row },
      ];
    });
  }, [visibleRows]);

  const TONE_CLASS_MAP: Record<AccentTone, string> = {
    blue: styles.toneBlue,
    green: styles.toneGreen,
    orange: styles.toneOrange,
    pink: styles.tonePink,
    violet: styles.toneViolet,
  };

  // 监听 board 容器高度变化
  useLayoutEffect(() => {
    if (!boardRef.current) {
      return undefined;
    }
    const observer = new ResizeObserver((entries) => {
      const nextHeight = entries[0]?.contentRect.height ?? 0;
      setBoardHeight((prev) => (prev === nextHeight ? prev : nextHeight));
    });
    observer.observe(boardRef.current);
    return () => observer.disconnect();
  }, []);

  // 分页逻辑：避开头像区域
  useLayoutEffect(() => {
    if (renderItems.length === 0) {
      setPages((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    if (boardHeight <= 0) {
      setPages((prev) => (isSamePages(prev, [renderItems]) ? prev : [renderItems]));
      return;
    }

    // 头像占用区域：144px 高度 + 12px 底部边距 + 25px padding
    const AVATAR_RESERVE = 144 + 12 + 25;
    const usableHeight = boardHeight - AVATAR_RESERVE;

    const nextPages: RenderItem[][] = [];
    let currentPage: RenderItem[] = [];
    let usedHeight = 0;

    renderItems.forEach((item) => {
      const measureEl = measureRefs.current[item.key];
      const itemHeight = measureEl?.getBoundingClientRect().height ?? 0;
      const safeHeight = Math.max(itemHeight, 24);

      if (currentPage.length > 0 && usedHeight + safeHeight > usableHeight) {
        nextPages.push(currentPage);
        if (item.kind === 'connector') {
          currentPage = [];
          usedHeight = 0;
          return;
        }
        currentPage = [item];
        usedHeight = safeHeight;
        return;
      }

      if (item.kind === 'connector' && currentPage.length === 0) {
        return;
      }

      currentPage.push(item);
      usedHeight += safeHeight;
    });

    if (currentPage.length > 0) {
      nextPages.push(currentPage);
    }

    setPages((prev) => (isSamePages(prev, nextPages) ? prev : nextPages));
  }, [boardHeight, renderItems]);

  // 使用最后一页的内容
  const lastPageKeys = pages.length > 0
    ? new Set(pages[pages.length - 1].map((item) => item.key))
    : null;
  const currentPageItems = lastPageKeys
    ? renderItems.filter((item) => lastPageKeys.has(item.key))
    : renderItems;

  // Canvas 同步尺寸
  useEffect(() => {
    if (!boardRef.current || !canvasRef.current) return;

    const updateCanvasSize = () => {
      const board = boardRef.current;
      const canvas = canvasRef.current;
      if (!board || !canvas) return;

      const rect = board.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
    };

    updateCanvasSize();

    const resizeObserver = new ResizeObserver(updateCanvasSize);
    resizeObserver.observe(boardRef.current);

    return () => resizeObserver.disconnect();
  }, []);

  // Canvas 绘制动态标记（未来扩展）
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 清空画布
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // TODO: 在这里绘制动态标记，如动画箭头、流线等
  }, [visibleRows, currentMs]);

  return (
    <div
      className={styles.stage}
      style={{
        '--font-scale': Number(fontSize) || 1,
        fontFamily: `'Font-${fontFileName.replace(/\.ttf$/, '')}', sans-serif`,
      } as React.CSSProperties}
    >
      <div className={styles.paperTexture} />
      <div className={styles.board} ref={boardRef}>
        {currentPageItems.map(item => (
          <Fragment key={item.key}>
            {item.kind === 'connector' ? (
              <div className={`${styles.flowConnector} ${TONE_CLASS_MAP[item.tone]}`} />
            ) : (
              renderBoardRow(item.row, onRowTextChange)
            )}
          </Fragment>
        ))}
      </div>
      <div className={styles.measureLayer} aria-hidden="true">
        {renderItems.map((item) => (
          <div
            key={`measure-${item.key}`}
            ref={(el) => {
              measureRefs.current[item.key] = el;
            }}
          >
            {item.kind === 'connector' ? (
              <div className={`${styles.flowConnector} ${TONE_CLASS_MAP[item.tone]}`} />
            ) : (
              renderBoardRow(item.row)
            )}
          </div>
        ))}
      </div>
      <canvas
        ref={canvasRef}
        className={styles.canvasOverlay}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          pointerEvents: 'none',
          zIndex: 2,
        }}
      />
      <img className={styles.avatar} src={avatarUrl} alt="" />
    </div>
  );
}
