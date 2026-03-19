import type { SubtitleCue, BoardRow } from '../shared/types/timeline';

const SYSTEM_PROMPT = `你是一个视频内容分析助手。你会收到一段视频的字幕文本，需要从中提取结构化的白板大纲。

输出必须是一个 JSON 数组，每个元素包含以下字段：
- "id": 字符串，唯一标识（如 "row-1", "row-2"）
- "appearAtMs": 数字，该行出现的毫秒时间戳，必须在字幕时间范围内
- "rowType": "title" | "section" | "point" | "flow" | "table" | "list" 之一
- "tone": "blue" | "green" | "orange" | "pink" | "violet" 之一
- "text": 显示的文字内容
- "subText": 可选，副标题文字
- "mark": 可选，{ "type": "underline" | "circle" | "arrow_right" | "arrow_down" | "arrow_both" | "dashed_line" | "wavy_line" | "highlight_box" | "star", "tone": 同上, "text": "要标注的关键字", "leftText": "左侧文字(仅arrow_both)", "rightText": "右侧文字(仅arrow_both)" }
- "tableData": 当 rowType 为 "table" 时必填，{ "headers": ["列1", "列2"], "rows": [["数据1", "数据2"]] }
- "listItems": 当 rowType 为 "list" 时必填，字符串数组
- "listStyle": 当 rowType 为 "list" 时可选，"bullet" | "number" | "star"，默认 "bullet"

规则：
1. 第一行必须是 rowType "title"，从内容中提炼一个合适的标题
2. 将相关内容分组为 section，下面跟 point 要点
3. 如果内容含有流程/步骤，使用 rowType "flow" 配合 arrow_down 标记
4. 如果内容是对比/表格数据，使用 rowType "table"
5. 如果内容是列表项，使用 rowType "list"
6. 不同 section 使用不同 tone 以区分颜色
7. appearAtMs 要沿时间轴均匀分布，与字幕中对应内容的时间对齐
8. 适当使用 mark 高亮重要内容，每个 section 不超过 1-3 个
9. mark 类型说明：
   - "circle": 圆圈标注，mark.text 必须是 text 中的 2-3 个关键字
   - "underline": 黄色荧光笔，mark.text 可选，不提供则高亮整行
   - "highlight_box": 黄色边框高亮框
   - "star": 星标重点
   - "wavy_line": 红色波浪线强调
   - "dashed_line": 灰色虚线分隔（不需要 mark.text）
   - "arrow_both": 双向箭头，表示相互关系，需要提供 leftText 和 rightText
10. 只返回 JSON 数组，不要 markdown 代码块，不要解释文字`;

function buildUserMessage(cues: SubtitleCue[]): string {
  const firstStartMs = cues[0].startMs;
  const lastEndMs = cues[cues.length - 1].endMs;

  const cueLines = cues.map((c) => `[${c.startMs}-${c.endMs}] ${c.text}`).join('\n');

  return `分析以下字幕内容，生成白板大纲 JSON 数组。

字幕时间范围：${firstStartMs}ms 至 ${lastEndMs}ms

字幕内容：
---
${cueLines}
---

只返回合法的 JSON 数组。`;
}

function extractJson(raw: string): string {
  // Strip markdown code block wrappers if present
  let cleaned = raw.trim();
  const codeBlockMatch = cleaned.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/);
  if (codeBlockMatch) {
    cleaned = codeBlockMatch[1].trim();
  }
  return cleaned;
}

function validateRows(data: unknown): BoardRow[] {
  if (!Array.isArray(data)) {
    throw new Error('AI 返回的数据不是数组');
  }

  return data.map((item, i) => {
    if (typeof item !== 'object' || item === null) {
      throw new Error(`第 ${i + 1} 行数据格式无效`);
    }
    const row = item as Record<string, unknown>;
    return {
      id: String(row.id ?? `row-${i + 1}`),
      appearAtMs: Number(row.appearAtMs ?? 0),
      rowType: row.rowType as BoardRow['rowType'],
      tone: row.tone as BoardRow['tone'],
      text: String(row.text ?? ''),
      ...(row.subText != null ? { subText: String(row.subText) } : {}),
      ...(row.mark != null ? { mark: row.mark as BoardRow['mark'] } : {}),
      ...(row.indentLevel != null ? { indentLevel: Number(row.indentLevel) } : {}),
      ...(row.tableData != null ? { tableData: row.tableData as BoardRow['tableData'] } : {}),
      ...(row.listItems != null ? { listItems: row.listItems as string[] } : {}),
      ...(row.listStyle != null ? { listStyle: row.listStyle as BoardRow['listStyle'] } : {}),
    };
  });
}

export interface AiSettings {
  requestUrl: string;
  apiKey: string;
  modelName: string;
}

export async function analyzeSubtitles(
  cues: SubtitleCue[],
  settings: AiSettings,
  previousStructure?: string,
): Promise<BoardRow[]> {
  if (cues.length === 0) {
    throw new Error('没有字幕内容可分析');
  }

  let url = settings.requestUrl.replace(/\/+$/, '');
  if (!url.endsWith('/chat/completions')) {
    url += '/chat/completions';
  }

  try {
    new URL(url);
  } catch {
    throw new Error('请求地址不是合法的 URL，请检查是否以 https:// 开头');
  }

  const userMessage = previousStructure
    ? `${buildUserMessage(cues)}\n\n注意：这是重新生成，上一次的结构是：${previousStructure}\n请从不同角度重新组织内容，尝试使用不同的 rowType 和 mark 组合。`
    : buildUserMessage(cues);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey}`,
    },
    body: JSON.stringify({
      model: settings.modelName,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.3,
      max_tokens: 4096,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`API 请求失败 (${response.status}): ${errorText}`);
  }

  const responseText = await response.text();
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(responseText);
  } catch {
    throw new Error(
      `API 返回的不是 JSON，请检查请求地址是否完整（通常以 /v1/chat/completions 结尾）。响应前100字符: ${responseText.slice(0, 100)}`,
    );
  }

  const content: string | undefined = (json as any)?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('API 返回内容为空');
  }

  const cleaned = extractJson(content);
  const parsed: unknown = JSON.parse(cleaned);
  return validateRows(parsed);
}
