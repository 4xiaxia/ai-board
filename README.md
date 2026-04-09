# AI 白板视频制作工具

基于 Tauri + React 的桌面应用，通过 AI 分析字幕自动生成白板视频，支持多种字幕格式和自定义样式。

![应用截图1](./assets/1.png)

## ✨ 功能亮点

- **智能字幕分析**：集成 LLM API 自动分析字幕内容，智能提取标题、章节、要点等结构化信息
- **实时白板预览**：9:16 移动端比例白板，支持按时间轴动态展示内容
- **多种字幕格式**：支持 SRT、VTT、TXT 等常见字幕文件格式
- **丰富的白板样式**：
  - 标题、章节、要点、流程图、表格、列表等多种行类型
  - 支持文字标记：圆圈、下划线、高亮框、波浪线等
  - 支持箭头、虚线等连接线样式

![应用截图2](./assets/2.png)

- **自定义字体**：支持字体大小调节和自定义字体文件
- **视频导出**：一键导出 WebM 格式视频，适合短视频平台
- **播放控制**：支持播放/暂停、时间轴拖拽、字幕跳转
- **黑白极简设计**：专业的视觉风格，适合教育、知识分享场景
- **本地存储**：API 配置存储在本地浏览器，安全不泄露

![应用截图3](./assets/3.png)



### 环境要求

- Node.js 18+
- Rust (用于 Tauri)
- macOS / Windows / Linux

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run tauri dev
```

### 构建桌面应用

```bash
npm run tauri build
```

构建完成后，安装包位于 `src-tauri/target/release/bundle/` 目录。

## 📖 使用说明

1. **配置 API**：在右侧设置面板填写 LLM API 地址、密钥和模型名称
2. **上传字幕**：点击左侧"上传字幕"按钮，选择 SRT/VTT/TXT 文件
3. **AI 分析**：系统自动分析字幕结构并生成白板内容
4. **预览调整**：
   - 使用播放控制预览效果
   - 双击文字可编辑内容
   - 调整字体大小和字体
5. **导出视频**：点击"导出视频"按钮，选择保存位置

## 🎨 技术栈

- **前端框架**：React 18 + TypeScript
- **桌面框架**：Tauri 2.0
- **构建工具**：Vite
- **样式方案**：CSS Modules
- **AI 集成**：支持 OpenAI 兼容的 LLM API

## 📝 项目结构

```
src/
├── components/prototype/    # 白板相关组件
│   ├── BoardStage.tsx       # 白板舞台组件
│   ├── TimelinePanel.tsx    # 字幕时间轴
│   ├── ControlBar.tsx       # 播放控制栏
│   └── SettingsPanel.tsx    # 设置面板
├── pages/                   # 页面组件
├── utils/                   # 工具函数
│   ├── aiAnalyzer.ts       # AI 分析逻辑
│   ├── videoExporter.ts    # 视频导出
│   └── subtitleParser.ts   # 字幕解析
└── shared/types/            # 共享类型定义
```

## 🔧 配置说明

### LLM API 配置

在设置面板中配置以下信息：

- **请求地址 URL**：LLM API 的基础地址，如 `https://api.openai.com/v1`
- **API Key**：您的 API 密钥
- **模型名称**：使用的模型，如 `gpt-4o-mini`

配置信息存储在本地浏览器 localStorage 中，不会上传到代码仓库。

### 字体配置

支持自定义字体文件，字体文件放置在 `src/assets/fonts/` 目录。

## 📄 许可证

MIT License
