# Editor--

> 轻量、极速、高颜值的跨平台文本与代码编辑器 —— 融合 **Notepad++ 的趁手工具箱**、**Sublime 的顺滑响应** 与 **macOS Tahoe Liquid Glass 液态玻璃质感**。

支持 **macOS (Apple Silicon)**、**Windows (x64)** 与 **Linux (x64)** 三端原生安装包，基于 **Tauri 2 + Rust + React 19 + TypeScript + CodeMirror 6** 构建。

---

## 核心特性

### 1. 极致轻快与大文件内核
- **按需懒加载架构**：22 个工具工作台与专用视图全部采用 `React.lazy` 动态分包与条件挂载，冷启动不加载多余模块，敲字零卡顿。
- **GB 级超大文件支持**：超过 25MB 自动切换 Rust 端分块流式引擎（支持 1GB+ 日志浏览、0%–100% 进度条秒跳、搜索、Hex 十六进制流式查看）。
- **磁盘级崩溃恢复**：未保存草稿每 2.5 秒防抖原子落盘至本地应用数据目录，异常退出或断电重开无损恢复。
- **多标签与多窗口**：支持独立 Undo/Redo 历史缓存、标签拖拽排序、置顶标签、只读锁、工作区标签快照（Sessions）与多窗口（`Ctrl/Cmd+Shift+N`）。

### 2. macOS Liquid Glass 3.0 视觉系统
- 内置 **Obsidian（深海黑曜石）/ Nord（午夜极光）/ Paper（暖纸护眼）/ Crystal（极简纯白）** 4 套主题。
- **Liquid Glass 3.0 主题工作室**：自定义强调色、毛玻璃模糊度，支持主题 JSON 导入/导出。
- 顶部菜单全面采用 **一级 / 二级悬浮级联菜单**，告别冗长滚动条；支持可选极简快捷工具栏与沉浸专注模式（`F11`）。

### 3. 开发者与运维全能工具箱
- **查找与替换**：Notepad++ 风格查找、替换、跨文件夹搜索/安全预览替换、标记高亮与书签。
- **日志过滤与多色高亮工作台**：正则 / 反向排除 / 上下文行（`±0 / ±1 / ±2`）实时过滤，多关键词自定义着色，一键导出新标签。
- **结构化数据树 & JSONPath 提取**：自动解析 JSON / YAML / Python Dict 为可折叠树形视图，支持 `$.items[*].price`、`..id` 批量提取。
- **CSV / TSV / JSONL / NDJSON 可视化表格**：RFC 4180 完整解析、点击表头数值排序、数值列统计（`Σ / μ / min~max`）、双击单元格直接编辑、一键导出 **JSON / Markdown / SQL INSERT**。
- **行内字符级 & 语义级 JSON Diff**：支持忽略键序对比 JSON、对比相邻标签/磁盘/剪贴板/Git HEAD 及任意 **Git 历史提交回溯**，并支持一键应用合并。
- **列编辑 & 递增序号（`Alt+C`）**：批量前缀/后缀、补零递增序号（Dec/Hex），实时预览。
- **内置正则实验室**：实时匹配与 `$1`/`$2` 捕获组高亮、替换模板预览、内置常用运维正则预设。
- **更多趁手工具**：cURL 解析转 `fetch` / `Python requests`、Cron 表达式解析与未来 5 次触发预测、颜色工作室与 WCAG 对比度检测、64 位大整数进制互转 & SHA-256/384/512 哈希、文档统计与零宽/全角隐藏字符一键净化、SVG 代码卡片导出、`.env` 敏感信息一键脱敏、剪贴板历史（`Ctrl+Shift+V`）。

### 4. Markdown 写作、远程运维与轻量 AI
- **Markdown 三模式（编辑 / 分屏 / 预览）**：内置零依赖 **Mermaid 图表可视化**（流程图、时序图、状态图、类图、ER 图、思维导图、饼图，支持图表/源码切换与缩放）与 **LaTeX 数学公式原生排版**（`$$...$$` / `$...$`），支持剪贴板截图粘贴自动保存至 `assets/`、浮动目录（TOC）、复选框点击勾选同步回源码、复制富文本、导出单文件 HTML。
- **SSH 远程文件直编**：复用本机密钥与 `~/.ssh/config`，支持列远程目录、直接拉取编辑并写回服务器、以及远程大日志 **Tail 末尾 200 行**速查。
- **脚本运行与用户扩展**：`F6` 一键运行 Python / Node.js / Shell / PowerShell；支持自定义 JS 用户脚本与自定义外部工具命令（`{{file}}` / `{{dir}}`）。
- **BYOK / 本地 Ollama 轻量 AI 助手（`Ctrl+Shift+I`）**：零强制登录、完全按需呼出，兼容本地 Ollama、DeepSeek、OpenAI、Gemini 等任意 OpenAI 格式接口。

---

## 常用快捷键速查

| 功能 | Windows / Linux | macOS |
| :--- | :--- | :--- |
| 查找与替换 | `Ctrl + F` / `Ctrl + H` | `⌘ + F` / `⌥ + ⌘ + F` |
| 快速打开文件 / 跳转符号 | `Ctrl + P` / `Ctrl + R` | `⌘ + P` / `⌘ + R` |
| 命令面板 | `Ctrl + Shift + P` | `⇧ + ⌘ + P` |
| 剪贴板历史 | `Ctrl + Shift + V` | `⇧ + ⌘ + V` |
| 列编辑与递增序号 | `Alt + C` | `⌥ + C` |
| 智能格式化文档 | `Alt + Shift + F` | `⌥ + ⇧ + F` |
| 行过滤与批处理工作台 | `Ctrl + Shift + L` | `⇧ + ⌘ + L` |
| AI 轻助手 (BYOK / Ollama) | `Ctrl + Shift + I` | `⇧ + ⌘ + I` |
| 运行当前脚本 | `F6` | `F6` |
| 沉浸专注模式 (Zen) | `F11` | `F11` |
| 偏好设置 | `Ctrl + ,` | `⌘ + ,` |

---

## 下载与安装

前往 [GitHub Releases](https://github.com/svendou/Editor--/releases) 下载对应平台最新安装包：

- **Windows**：下载 `Editor--_*_x64-setup.exe` 或 `.msi` 安装包（安装后自动注册右键菜单与常见文本/代码文件关联）。
- **macOS (Apple Silicon)**：下载 `Editor--_*_aarch64.dmg` 拖入 Applications，或使用 Homebrew Cask。
- **Linux**：下载 `.AppImage` 或 `.deb` 安装包。

应用内支持版本检查与带进度条的一键静默更新。

---

## 模块化架构概览

```text
Editor--/
├── src/                        # React 19 + TypeScript + CodeMirror 6 前端
│   ├── components/             # 20+ 独立 memoized / React.lazy 懒加载组件
│   ├── hooks/                  # useClipboardHistory, useCrashRecovery
│   ├── lib/                    # 纯函数核心引擎（Diff/CSV/JSONPath/Regex/cURL/Cron/AI 等）
│   └── styles/                 # Liquid Glass 3.0 样式系统
├── src-tauri/src/              # Tauri 2 + Rust 后端（9 个独立模块，42 个命令）
│   ├── main.rs                 # 窗口管理、CLI file:line 解析与命令注册
│   ├── fs_ops.rs               # 文件读写、编码检测、目录树 CRUD、图片资产读写
│   ├── dir_search.rs           # 跨文件高速正则搜索与批量替换
│   ├── large_file.rs           # GB 级分块流式读取、大文件搜索、Hex 流式查看
│   ├── git_ops.rs              # Git 分支状态与 HEAD 对比
│   ├── runner.rs               # 跨平台脚本与外部命令执行（Windows 静默无黑框）
│   ├── recovery.rs             # 磁盘级未保存草稿原子持久化与崩溃恢复
│   ├── remote_ssh.rs           # 原生 SSH 远程目录浏览、文件读写与 Tail 200
│   └── updater.rs              # 应用内静默下载与安装更新
└── scripts/test-core.mjs       # 零依赖 Node 自动化单测 + 全量 tsc + Rust 完整性门禁
```

## License

MIT
