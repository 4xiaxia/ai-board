import type { BoardRow } from '../shared/types/timeline';

interface CanvasRenderOptions {
  width: number;
  height: number;
  baseFontSize: number; // 基准字号，单位 px
  fontFamily: string;
}

export class BoardCanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private options: CanvasRenderOptions;

  constructor(options: CanvasRenderOptions) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = options.width;
    this.canvas.height = options.height;
    this.ctx = this.canvas.getContext('2d')!;
    this.options = options;
  }

  renderFrame(boardRows: BoardRow[], currentMs: number): string {
    const ctx = this.ctx;
    const { width, height } = this.options;

    // 清空画布
    ctx.clearRect(0, 0, width, height);

    // 绘制背景（网格纹理）
    this.drawBackground();

    // 过滤出当前时间应该显示的行
    const visibleRows = boardRows.filter(row => currentMs >= row.appearAtMs);

    // 绘制所有可见的行
    let yOffset = 28;
    for (const row of visibleRows) {
      yOffset = this.drawRow(row, yOffset);
    }

    // 返回 base64
    return this.canvas.toDataURL('image/png').split(',')[1];
  }

  render(boardRows: BoardRow[], currentMs: number): void {
    const ctx = this.ctx;
    const { width, height } = this.options;

    // 清空画布
    ctx.clearRect(0, 0, width, height);

    // 绘制背景（网格纹理）
    this.drawBackground();

    // 过滤出当前时间应该显示的行
    const visibleRows = boardRows.filter(row => currentMs >= row.appearAtMs);

    // 绘制所有可见的行
    let yOffset = 28;
    for (const row of visibleRows) {
      yOffset = this.drawRow(row, yOffset);
    }
  }

  private drawBackground(): void {
    const ctx = this.ctx;
    const { width, height } = this.options;

    // 背景色
    ctx.fillStyle = '#f7f8fa';
    ctx.fillRect(0, 0, width, height);

    // 网格点
    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    const gridSize = 24;
    for (let x = 2; x < width; x += gridSize) {
      for (let y = 2; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawRow(row: BoardRow, yOffset: number): number {
    const ctx = this.ctx;
    const baseFontSize = this.options.baseFontSize;
    const padding = 75; // 增加 padding 适配大字号

    ctx.save();

    // 根据行类型设置样式
    switch (row.rowType) {
      case 'title':
        return this.drawTitle(row, yOffset, padding);
      case 'section':
        return this.drawSection(row, yOffset, padding);
      case 'point':
        return this.drawPoint(row, yOffset, padding);
      case 'flow':
        return this.drawFlow(row, yOffset, padding);
      case 'table':
        return this.drawTable(row, yOffset, padding);
      case 'list':
        return this.drawList(row, yOffset, padding);
      default:
        return yOffset;
    }
  }

  private drawTitle(row: BoardRow, yOffset: number, padding: number): number {
    const ctx = this.ctx;
    const base = this.options.baseFontSize;
    const maxWidth = this.canvas.width - padding * 2;
    const lineHeightScale = 1.4;

    // 标题字号：基准的 1.5 倍
    const titleSize = base * 1.5;
    const titleLineHeight = titleSize * lineHeightScale;
    ctx.font = `900 ${titleSize}px ${this.options.fontFamily}`;
    ctx.fillStyle = '#111111';
    ctx.fillText(row.text, padding, yOffset + titleLineHeight, maxWidth);

    let currentY = yOffset + titleLineHeight;

    if (row.subText) {
      // 副标题字号：基准的 0.7 倍
      const subSize = base * 0.7;
      const subLineHeight = subSize * lineHeightScale;
      ctx.font = `400 ${subSize}px ${this.options.fontFamily}`;
      ctx.fillStyle = 'rgba(17, 17, 17, 0.65)';
      ctx.fillText(row.subText, padding, currentY + subLineHeight, maxWidth);
      currentY += subLineHeight;
    }

    // 底部边框
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(padding, currentY + 8);
    ctx.lineTo(this.canvas.width - padding, currentY + 8);
    ctx.stroke();

    return currentY + 18;
  }

  private drawSection(row: BoardRow, yOffset: number, padding: number): number {
    const ctx = this.ctx;
    const base = this.options.baseFontSize;
    const maxWidth = this.canvas.width - padding * 2;
    const lineHeightScale = 1.4;

    // 顶部虚线
    ctx.strokeStyle = '#d4e7dc';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(padding, yOffset + 12);
    ctx.lineTo(this.canvas.width - padding, yOffset + 12);
    ctx.stroke();
    ctx.setLineDash([]);

    // 章节字号：基准的 1.2 倍
    const sectionSize = base * 1.2;
    const sectionLineHeight = sectionSize * lineHeightScale;
    const textY = yOffset + 12 + 12 + sectionLineHeight;
    ctx.font = `800 ${sectionSize}px ${this.options.fontFamily}`;
    ctx.fillStyle = '#111111';
    ctx.fillText(row.text, padding, textY, maxWidth);

    return textY + 7;
  }

  private drawPoint(row: BoardRow, yOffset: number, padding: number): number {
    const ctx = this.ctx;
    const base = this.options.baseFontSize;
    const maxWidth = this.canvas.width - padding * 2;

    // 正文字号：基准的 1 倍
    const pointSize = base;
    ctx.font = `400 ${pointSize}px ${this.options.fontFamily}`;
    ctx.fillStyle = '#1a1a1a';

    const textY = yOffset + 5 + pointSize;

    // 绘制文字
    ctx.fillText(row.text, padding, textY, maxWidth);

    // 绘制标注（圈、下划线等）
    if (row.mark) {
      this.drawMark(row, padding, textY, pointSize, maxWidth);
    }

    return textY + 9;
  }

  private drawMark(row: BoardRow, x: number, y: number, fontSize: number, maxWidth: number): void {
    if (!row.mark) return;

    const ctx = this.ctx;

    switch (row.mark.type) {
      case 'circle':
        if (row.mark.text) {
          // 找到关键字位置并画圈
          const beforeText = row.text.substring(0, row.text.indexOf(row.mark.text));
          const beforeWidth = ctx.measureText(beforeText).width;
          const keywordWidth = ctx.measureText(row.mark.text).width;

          ctx.strokeStyle = '#a855f7';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(
            x + beforeWidth + keywordWidth / 2,
            y - fontSize / 2,
            keywordWidth / 2 + 8,
            fontSize / 2 + 4,
            0, 0, Math.PI * 2
          );
          ctx.stroke();
        }
        break;

      case 'underline':
        if (row.mark.text) {
          const beforeText = row.text.substring(0, row.text.indexOf(row.mark.text));
          const beforeWidth = ctx.measureText(beforeText).width;
          const keywordWidth = ctx.measureText(row.mark.text).width;

          ctx.fillStyle = 'rgba(255, 225, 53, 0.55)';
          ctx.fillRect(x + beforeWidth, y - fontSize * 0.8, keywordWidth, fontSize * 0.3);
        } else {
          const textWidth = Math.min(ctx.measureText(row.text).width, maxWidth);
          ctx.fillStyle = 'rgba(255, 225, 53, 0.55)';
          ctx.fillRect(x, y - fontSize * 0.8, textWidth, fontSize * 0.3);
        }
        break;

      case 'highlight_box':
        if (row.mark.text) {
          const beforeText = row.text.substring(0, row.text.indexOf(row.mark.text));
          const beforeWidth = ctx.measureText(beforeText).width;
          const keywordWidth = ctx.measureText(row.mark.text).width;

          ctx.strokeStyle = '#fbbf24';
          ctx.fillStyle = 'rgba(254, 243, 199, 0.5)';
          ctx.lineWidth = 2;
          const boxX = x + beforeWidth - 4;
          const boxY = y - fontSize - 4;
          const boxW = keywordWidth + 8;
          const boxH = fontSize + 8;
          ctx.fillRect(boxX, boxY, boxW, boxH);
          ctx.strokeRect(boxX, boxY, boxW, boxH);
        }
        break;

      case 'star':
        if (row.mark.text) {
          const beforeText = row.text.substring(0, row.text.indexOf(row.mark.text));
          const beforeWidth = ctx.measureText(beforeText).width;

          ctx.fillStyle = '#fbbf24';
          ctx.font = `400 ${fontSize * 0.8}px Arial`;
          ctx.fillText('★', x + beforeWidth - fontSize, y - fontSize / 2);
        }
        break;

      case 'wavy_line':
        if (row.mark.text) {
          const beforeText = row.text.substring(0, row.text.indexOf(row.mark.text));
          const beforeWidth = ctx.measureText(beforeText).width;
          const keywordWidth = ctx.measureText(row.mark.text).width;

          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.beginPath();
          const waveY = y + 4;
          for (let i = 0; i < keywordWidth; i += 8) {
            const waveX = x + beforeWidth + i;
            ctx.lineTo(waveX, waveY + (i % 16 < 8 ? -3 : 3));
          }
          ctx.stroke();
        }
        break;
    }
  }

  private drawFlow(row: BoardRow, yOffset: number, padding: number): number {
    const ctx = this.ctx;
    const base = this.options.baseFontSize;
    const centerX = this.canvas.width / 2;
    const maxWidth = this.canvas.width - padding * 2;

    // 流程图字号：基准的 0.9 倍
    const flowSize = base * 0.9;
    ctx.font = `400 ${flowSize}px ${this.options.fontFamily}`;
    const textWidth = Math.min(ctx.measureText(row.text).width, maxWidth);
    const boxWidth = textWidth + 28;
    const boxHeight = flowSize + 12;
    const boxX = centerX - boxWidth / 2;
    const boxY = yOffset;

    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
    ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);

    ctx.fillStyle = '#111111';
    ctx.fillText(row.text, boxX + 14, boxY + 6 + flowSize, maxWidth - 28);

    return boxY + boxHeight + 4;
  }

  private drawTable(row: BoardRow, yOffset: number, padding: number): number {
    // 简化实现，暂时跳过
    return yOffset + 50;
  }

  private drawList(row: BoardRow, yOffset: number, padding: number): number {
    // 简化实现，暂时跳过
    return yOffset + 50;
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }
}
