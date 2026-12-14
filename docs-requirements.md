# 跨平台液态玻璃风格 Notepad 开发设计文档（LiquidPad）

> **文档版本**：v1.0  
> **目标平台**：macOS（主推，原生适配 Liquid Glass）/ Windows / Linux  
> **产品定位**：面向现代开发者的轻量、极速、高颜值跨平台文本与代码编辑器（Notepad++ 的现代跨平台替代方案）

---

## 1. 项目概述

### 1.1 背景与痛点
**Notepad++** 是 Windows 平台上极受欢迎的轻量级编辑器，但因深度依赖 Win32 API 与原生 C++ 生态，官方长期不支持 macOS 和 Linux。现有跨平台替代品往往存在以下问题：
- **过于厚重**：如 VS Code 偏重完整 IDE，打开单文件或临时草稿启动负担相对较高。
- **视觉陈旧**：部分跨平台文本编辑器 UI 割裂，不符合 macOS 最新的设计美学。
- **细节缺失**：对 GBK/UTF-8 编码转换、大文件瞬开、无扩展名粘贴自动语法识别、列块编辑等 Notepad++ 高频痛点支持不完整。

### 1.2 核心目标
1. **完整覆盖 Notepad++ 常用功能**：轻量启动、多标签会话恢复、强大正则查找替换、多文件检索、编码与换行符无损转换、列编辑、大文件流畅阅读与编辑。
2. **智能语法自动识别**：无需手动选语言，支持文件名、扩展名、Shebang、Modeline 以及**纯文本粘贴内容**的多级实时自动识别与高亮。
3. **三端原生级兼容**：一套核心代码稳定运行于 **macOS（Apple Silicon / Intel）**、**Windows（x64 / ARM64）**、**Linux（x64 / ARM64）**。
4. **macOS 最新 Liquid Glass（液态玻璃）UI 规范**：打造通透、分层、具镜面高光与流态动效的现代界面，并在 Windows 与 Linux 上提供一致且优雅的材质降级方案。

---

## 2. 技术选型与架构对比

### 2.1 候选技术栈评估

| 方案 | 安装包体积 | 内存占用 | 启动速度 | Liquid Glass UI 还原度 | 跨平台开发效率 | 综合推荐度 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Tauri 2.0 + Rust + React/TS + CodeMirror 6** | **~8–15 MB** | **低（~40–90 MB）** | **极快（< 300ms）** | **极高**（原生 Vibrancy + CSS 镜面折射） | **高** | ★★★★★（推荐） |
| Electron + Monaco Editor | ~90–150 MB | 高（~200–400 MB） | 中等 | 高 | 高 | ★★★☆☆ |
| Rust 原生（GPUI / Iced） | ~10–20 MB | 极低 | 极快 | 中（自定义着色器成本高） | 较低 | ★★★☆☆ |
| Qt 6 / C++ + Scintilla | ~30–50 MB | 低 | 快 | 中（液态玻璃样式定制复杂） | 中 | ★★★☆☆ |

### 2.2 最终推荐技术栈
- **应用壳与原生桥接**：**Tauri 2.0**（使用系统原生 WebView：macOS WKWebView、Windows WebView2、Linux WebKitGTK，无须内置 Chromium）。
- **后端核心引擎（Rust）**：
  - 大文件分块读写与文本缓冲：`ropey` + `memmap2`
  - 编码自动检测与转换：`chardetng` + `encoding_rs`
  - 高性能多文件搜索：`ripgrep` 核心库（`grep-searcher` + `ignore`）
  - 语法自动识别与 AST 解析：自研特征识别引擎 + `tree-sitter`
  - 窗口透明与毛玻璃材质：`window-vibrancy` + macOS 原生 Objective-C/Swift 桥接（`NSGlassEffectView` / `NSVisualEffectView`）
- **前端界面与编辑视图（TypeScript）**：
  - UI 框架：**React 19 + Vite + Tailwind CSS v4**
  - 编辑器视图核：**CodeMirror 6**（模块化、轻量、虚拟滚动优秀、原生支持多光标/列选/代码折叠/自定义扩展）
  - 状态管理：**Zustand**（轻量化多标签与偏好设置状态管理）
  - 动画引擎：**Motion（Framer Motion）** 或原生 CSS Spring 曲线实现流态微交互

---

## 3. macOS Liquid Glass（液态玻璃）UI/UX 设计规范

### 3.1 设计核心原则
遵循 Apple 最新一代 **Liquid Glass** 设计语言，兼顾**视觉通透美感**与**代码编辑的高可读性**：

1. **清晰的层级分离（Content vs. Chrome）**
   - **内容编辑区（Canvas Layer）**：保持高对比度与低视觉干扰（半透明基底透明度控制在 82%–92%，或允许用户调节透明度/关闭背景透视），确保长时间阅读代码不疲劳。
   - **悬浮控制层（Liquid Glass Layer）**：顶部工具栏、标签栏、侧边栏、浮动查找替换条、命令面板、底部状态胶囊全部采用悬浮液态玻璃材质，与编辑区形成空间景深。
2. **光学质感与镜面描边（Specular Highlights）**
   - 玻璃组件同时具备：**背景高斯模糊 + 饱和度提亮 + 1px 渐变镜面高光边框（左上亮、右下暗）+ 极细微内阴影 + 柔和环境投影**。
   - 支持**动态明暗自适应（Adaptive Light / Dark Mode）**，随系统外观及桌面壁纸色调自动微调玻璃着色（Tinting）。
3. **同心圆角几何（Concentric Geometry）**
   - 所有嵌套容器严格遵循同心圆角公式：
     $$R_{\text{inner}} = \max(4\text{px},\; R_{\text{outer}} - \text{padding})$$
   - 例如：外层悬浮工具栏圆角 `16px`，内边距 `4px`，内部胶囊按钮圆角 `12px`。
4. **流态物理动效（Fluid Spring Motion）**
   - 浮动查找框展开、标签拖拽重排、侧边栏滑出、命令面板弹起均采用弹簧阻尼动画（例如 `stiffness: 380, damping: 30`），拒绝生硬瞬切。
   - 尊重系统 `prefers-reduced-motion`（减弱动态效果）与 `prefers-reduced-transparency`（降低透明度）无障碍设置。

### 3.2 界面布局规划
- **一体化透明标题栏 + 浮动胶囊标签栏**：隐藏传统厚重标题栏，macOS 交通灯按钮与标签栏自然对齐；标签支持紧凑胶囊样式、滚轮横向切换、未保存圆点提示。
- **可折叠悬浮侧边栏（Glass Sidebar）**：支持文件树、已打开文档列表、代码大纲（Outline）、多文件搜索结果四个轻量视图一键切换。
- **悬浮查找/替换浮层（Floating Find Bar）**：按 `Cmd/Ctrl + F` 从右上角以液态玻璃胶囊形式平滑滑落，不挤压代码视口高度。
- **底部悬浮状态胶囊（Floating Status Pill）**：展示光标行列号、选中字符数、**当前识别语言（点击可手动切换）**、文件编码（如 `UTF-8`）、换行符（`LF / CRLF`）、缩进格式（`Spaces: 4`）。

### 3.3 三端材质兼容与降级策略

| 平台 | 原生窗口材质 API | WebView 层增强 | 降级兜底策略 |
| :--- | :--- | :--- | :--- |
| **macOS 26+（Tahoe 及以上）** | 优先调用原生 `NSGlassEffectView`（通过 Swift/Obj-C Bridge） | 镜面渐变描边 + 胶囊布局 + 弹簧动画 | 低电量/减弱透明度时切为高不透明度毛砂色 |
| **macOS 13–15** | `NSVisualEffectView`（`UnderWindowBackground` / `HudWindow`） | `backdrop-filter: blur(24px) saturate(180%)` + 1px 镜面边框 | 同上 |
| **Windows 11 / 10** | DWM API 启用 **Mica Alt**（Win11）或 **Acrylic**（Win10） | 统一 CSS Liquid Glass 胶囊与高光描边，自定义最小化/最大化/关闭按钮 | 不支持合成特效时降级为半透明磨砂底色 |
| **Linux（Wayland / X11）** | GTK 透明窗口 + 合成器模糊（KWin / Hyprland / GNOME Blur） | 统一 CSS 液态玻璃组件样式 | 无合成器模糊时自动切换高质感深/浅磨砂实色 + 高光描边 |

---

## 4. 核心功能清单（对标 Notepad++）

### 4.1 P0：MVP 核心必做功能
- **多标签与会话恢复（Session Restore）**
  - 支持无限标签页、拖拽排序、双击空白新建、中键关闭、固定标签。
  - **类 Notepad++ 经典特性**：未保存的临时草稿（`Untitled-1`）在软件关闭或异常退出时自动持久化到本地缓存，下次启动无损恢复。
- **文本与代码编辑核心**
  - 行号、当前行高亮、括号匹配高亮、缩进参考线、自动换行（Word Wrap）开关。
  - **多光标与列块编辑**：支持 `Alt/Option + 鼠标拖拽` 列选择、`Cmd/Ctrl + D` 逐个选中相同词。
  - 代码折叠（基于缩进与语法树双模式）。
  - 无限次撤销/重做（保留编辑历史）。
- **查找与替换**
  - 支持普通模式、扩展转义（`\n`, `\t`, `\r`）、**正则表达式（PCRE/Rust Regex）**。
  - 支持区分大小写、全词匹配、仅在选区内替换、全部高亮标记、替换计数。
  - **多文件/目录全局搜索与批量替换**（基于 Rust `ripgrep` 引擎，支持 `.gitignore` 过滤与文件名 glob 过滤）。
- **编码与换行符管理**
  - 自动探测并支持无损转换：`UTF-8`、`UTF-8 with BOM`、`GBK / GB18030`、`Big5`、`Shift-JIS`、`UTF-16 LE / BE`、`ISO-8859-1`。
  - 支持以指定编码**重新加载**或**转换并保存**。
  - 一键切换换行符：`LF (Unix/macOS)`、`CRLF (Windows)`、`CR (Classic Mac)`。
- **文件监控与安全保存**
  - 实时监听文件被外部程序修改/删除，弹窗提示是否重新加载。
  - 支持大文件保护策略（例如 > 20MB 自动提示切换至大文件极速模式：按需分块加载、关闭耗时的全局高亮与自动换行，确保秒开不卡顿）。

### 4.2 P1：生产力增强功能
- **分屏视图（Split View）**：左右/上下双栏对照编辑，支持同步滚动。
- **文件对比（Diff Compare）**：一键对比两个标签页或文件与磁盘版本差异，支持行内字符级高亮。
- **内置常用文本工具箱**：
  - JSON / XML / YAML / SQL 一键美化（Pretty Print）与压缩（Minify）。
  - 行操作：按字典序/数值排序、去除重复行、去除空行、行首尾去空格。
  - 编码工具：Base64 编解码、URL 编解码、大小写转换（camelCase / snake_case / UPPER / lower）。
- **命令面板（Command Palette）**：`Cmd/Ctrl + Shift + P` 快速模糊搜索并执行任意命令。
- **书签与行标记**：点击行号槽添加书签，`F2` 快速跳转，支持复制/删除所有书签行。

### 4.3 P2：进阶扩展生态
- **轻量插件系统**：支持基于 JS/WASM 的安全沙箱插件，允许社区扩展语言包、格式化器与自定义命令。
- **Hex 十六进制查看器**：查看二进制文件头与字节偏移。
- **宏录制与回放**：录制连续编辑操作并一键批量执行。

---

## 5. 语法自动识别引擎设计（核心亮点）

为了做到**“打开文件或直接粘贴一段代码，无需手动选语言即可准确高亮”**，设计如下**五级级联自动识别流水线（Auto-Detection Pipeline）**，全部在 Rust 后端异步线程运行，单次识别耗时控制在 `< 5ms`。

```mermaid
flowchart TD
    A["打开文件 / 粘贴或修改文本"] --> B{"1. 用户是否手动指定过该文件语言?"}
    B -- 是 --> Z["使用缓存的语言配置"]
    B -- 否 --> C{"2. 精确文件名匹配?<br/>(Dockerfile / Makefile / .env 等)"}
    C -- 命中 --> Z
    C -- 未命中 --> D{"3. 扩展名匹配?<br/>(排除多义扩展名如 .h / .m / .conf)"}
    D -- 唯一命中 --> Z
    D -- 未命中或多义 --> E{"4. 首行特征匹配?<br/>(Shebang / XML声明 / Modeline)"}
    E -- 命中 --> Z
    E -- 未命中 --> F["5. 内容智能特征评分引擎<br/>(词法结构 + 关键字权重 + 语法试探)"]
    F --> G{"最高置信度 >= 阈值?"}
    G -- 是 --> H["应用自动识别语言<br/>状态栏显示: Auto · Python"]
    G -- 否 --> I["回退为 Plain Text"]
```

### 5.1 五级识别策略详解
1. **用户记忆优先**：一旦用户在状态栏手动切换了某个文件的语言，记录其路径与语言映射，后续不再强行覆盖。
2. **精确文件名表**：内置常见无扩展名配置文件字典（`Dockerfile`, `Makefile`, `CMakeLists.txt`, `Jenkinsfile`, `.gitignore`, `.zshrc`, `Cargo.lock` 等）。
3. **扩展名与多义消歧**：
   - 常规扩展名直接映射（如 `.rs -> Rust`, `.ts -> TypeScript`, `.py -> Python`）。
   - 多义扩展名进入内容消歧（如 `.h` 区分 C / C++ / Objective-C；`.conf` 区分 Nginx / INI / Apache；`.sql` 区分标准 SQL / PLSQL）。
4. **首行特征解析**：
   - Shebang：`#!/usr/bin/env python3`、`#!/bin/bash`、`#!/usr/bin/env node`。
   - 文档声明：`<?xml version=...`、`<!DOCTYPE html>`、`<?php`。
   - 编辑器 Modeline：`# -*- coding: utf-8; mode: python -*-`。
5. **无扩展名 / 粘贴文本内容识别（Content Heuristic Engine）**：
   - 仅截取文档前 4KB（最多前 100 行）进行扫描，输入时做 `150ms` 防抖，避免大文件卡顿。
   - **强结构优先验证**：优先尝试轻量结构校验（如首尾 `{}`/`[]` 且符合 JSON 语法直接判定 `JSON`；`---` + `key: value` 判定 `YAML`；成对闭合标签判定 `HTML/XML`）。
   - **加权特征打分**：针对常见 30+ 语言（Python, JS/TS, Rust, Go, Java, C/C++, C#, Swift, Shell, SQL, CSS, Markdown, INI, TOML, Nginx, Log 等）计算关键字、注释风格（`//` vs `#` vs `--`）、语句结束符、类型注解等综合得分，超过置信度阈值即自动切换。

---

## 6. 系统总体架构与目录规划

### 6.1 分层架构图

```mermaid
flowchart TB
    subgraph UI["前端表现层 (React + TypeScript + Liquid Glass CSS)"]
        Tabs["胶囊标签栏 & 会话管理"]
        Editor["CodeMirror 6 编辑视图"]
        FloatUI["悬浮查找框 / 命令面板 / 状态胶囊"]
        Sidebar["液态玻璃侧边栏 (文件树/搜索/大纲)"]
    end

    subgraph IPC["Tauri 2.0 IPC Bridge (异步 Command + Event)"]
        Cmd["invoke() 文件/搜索/编码/识别指令"]
        Evt["listen() 文件变更/大文件流/主题变更事件"]
    end

    subgraph Core["Rust 原生核心层"]
        DocMgr["文档与大文件引擎 (ropey + memmap2)"]
        EncMgr["编码探测与转换 (chardetng + encoding_rs)"]
        LangDet["五级语法自动识别引擎"]
        SearchEng["多文件极速检索 (ripgrep)"]
        SessionDB["本地草稿与会话持久化 (SQLite / JSON)"]
        WinFX["跨平台液态玻璃窗口适配 (macOS / Win / Linux)"]
    end

    UI <--> IPC
    IPC <--> Core
```

### 6.2 推荐项目目录结构

```text
liquidpad/
├── src/                              # 前端代码 (React + TypeScript)
│   ├── assets/                       # 图标、字体、主题资源
│   ├── styles/
│   │   ├── liquid-glass.css          # 液态玻璃核心材质 Token 与高光边框
│   │   ├── themes/                   # 明暗自适应主题 (macOS Light/Dark 等)
│   │   └── platform.css              # macOS / Windows / Linux 细微排版适配
│   ├── components/
│   │   ├── TitleBar/                 # 透明一体化标题栏与窗口控制
│   │   ├── TabBar/                   # 悬浮胶囊标签栏
│   │   ├── Editor/                   # CodeMirror 6 封装与扩展插件
│   │   ├── FloatingFindBar/          # 悬浮查找与替换条
│   │   ├── StatusPill/               # 底部悬浮状态胶囊
│   │   ├── Sidebar/                  # 文件树、全局搜索、大纲
│   │   └── CommandPalette/           # 命令面板
│   ├── stores/                       # Zustand 状态管理 (tabs, settings, session)
│   ├── hooks/                        # 跨平台快捷键、主题监听、防抖识别 Hook
│   └── lib/                          # Tauri IPC 封装与语言映射表
├── src-tauri/                        # Rust 原生后端
│   ├── Cargo.toml
│   ├── tauri.conf.json               # 窗口透明、标题栏样式、权限与打包配置
│   ├── capabilities/                 # Tauri 2.0 细粒度安全权限声明
│   └── src/
│       ├── main.rs                   # 入口与窗口初始化
│       ├── window_effects/           # 三端液态玻璃材质实现
│       │   ├── mod.rs
│       │   ├── macos.rs              # NSGlassEffectView / NSVisualEffectView
│       │   ├── windows.rs            # Mica / Acrylic
│       │   └── linux.rs              # GTK 透明与降级策略
│       ├── core/
│       │   ├── document.rs           # 文件读写与大文件分块加载
│       │   ├── encoding.rs           # 编码识别与转换
│       │   ├── detector.rs           # 五级语法自动识别引擎
│       │   ├── search.rs             # ripgrep 多文件搜索
│       │   ├── watcher.rs            # 外部文件变更监听 (notify)
│       │   └── session.rs            # 未保存草稿与会话快照
│       └── commands/                 # 暴露给前端的 Tauri Commands
└── .github/workflows/
    └── release.yml                   # macOS / Windows / Linux 三端自动构建发布
```

---

## 7. 关键技术实现参考

### 7.1 Liquid Glass 核心 CSS Token 示例
```css
:root {
  /* 液态玻璃核心变量 - 浅色模式 */
  --glass-bg: rgba(255, 255, 255, 0.52);
  --glass-bg-elevated: rgba(255, 255, 255, 0.68);
  --glass-editor-bg: rgba(255, 255, 255, 0.86);
  --glass-blur: blur(28px) saturate(185%);
  --glass-border: rgba(255, 255, 255, 0.65);
  --glass-specular: linear-gradient(
    135deg,
    rgba(255, 255, 255, 0.85) 0%,
    rgba(255, 255, 255, 0.15) 45%,
    rgba(255, 255, 255, 0.45) 100%
  );
  --glass-shadow: 0 8px 32px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.7);
  --radius-outer: 16px;
  --radius-inner: 12px;
}

@media (prefers-color-scheme: dark) {
  :root {
    /* 液态玻璃核心变量 - 深色模式 */
    --glass-bg: rgba(28, 28, 32, 0.54);
    --glass-bg-elevated: rgba(40, 40, 46, 0.66);
    --glass-editor-bg: rgba(20, 20, 24, 0.88);
    --glass-border: rgba(255, 255, 255, 0.14);
    --glass-shadow: 0 12px 36px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.16);
  }
}

.liquid-glass-surface {
  background: var(--glass-bg);
  backdrop-filter: var(--glass-blur);
  -webkit-backdrop-filter: var(--glass-blur);
  border: 1px solid var(--glass-border);
  box-shadow: var(--glass-shadow);
  border-radius: var(--radius-outer);
}
```

### 7.2 Rust 编码自动检测与无损解码思路
```rust
use chardetng::EncodingDetector;
use encoding_rs::Encoding;

pub struct DecodedText {
    pub content: String,
    pub encoding_name: String,
    pub has_bom: bool,
}

pub fn decode_bytes(bytes: &[u8]) -> DecodedText {
    // 1. 优先检测 BOM (UTF-8 / UTF-16 LE / UTF-16 BE)
    if let Some((enc, bom_len)) = Encoding::for_bom(bytes) {
        let (cow, _, _) = enc.decode(&bytes[bom_len..]);
        return DecodedText {
            content: cow.into_owned(),
            encoding_name: enc.name().to_string(),
            has_bom: true,
        };
    }

    // 2. 使用 chardetng 探测无 BOM 字节流（对中文 GBK/GB18030 与 UTF-8 准确率高）
    let mut detector = EncodingDetector::new();
    detector.feed(bytes, true);
    let encoding = detector.guess(None, true);
    let (cow, _, _) = encoding.decode(bytes);

    DecodedText {
        content: cow.into_owned(),
        encoding_name: encoding.name().to_string(),
        has_bom: false,
    }
}
```

### 7.3 跨平台快捷键抽象规范
| 功能 | macOS | Windows / Linux |
| :--- | :--- | :--- |
| 新建标签页 | `Cmd + N` / `Cmd + T` | `Ctrl + N` / `Ctrl + T` |
| 保存 / 另存为 | `Cmd + S` / `Cmd + Shift + S` | `Ctrl + S` / `Ctrl + Shift + S` |
| 查找 / 替换 | `Cmd + F` / `Cmd + Option + F` | `Ctrl + F` / `Ctrl + H` |
| 全局多文件搜索 | `Cmd + Shift + F` | `Ctrl + Shift + F` |
| 列块选择 | `Option + 鼠标拖拽` | `Alt + 鼠标拖拽` |
| 命令面板 | `Cmd + Shift + P` | `Ctrl + Shift + P` |

---

## 8. 跨平台构建、签名与分发方案

使用 **GitHub Actions** 配置自动化三端构建矩阵：

| 目标平台 | 目标架构 | 产物格式 | 签名与发布要点 |
| :--- | :--- | :--- | :--- |
| **macOS** | Universal（`aarch64` + `x86_64`） | `.dmg`、`.app.tar.gz` | Apple Developer ID 签名 + `notarytool` 公证（避免 Gatekeeper 拦截） |
| **Windows** | `x86_64`、`aarch64` | `.msi`、NSIS `.exe`、绿色便携版 `.zip` | 代码签名证书（EV/OV），自动检测 WebView2 运行时 |
| **Linux** | `x86_64`、`aarch64` | `.AppImage`、`.deb`、`.rpm` | 兼容主流发行版（Ubuntu / Fedora / Arch），提供 `.desktop` 文件关联 |

---

## 9. 分阶段开发里程碑（8 周路线图）

### Phase 1：基础骨架与液态玻璃 UI（第 1–2 周）
- 搭建 Tauri 2.0 + React + Vite + CodeMirror 6 工程。
- 实现三端透明窗口与 Liquid Glass 样式系统（浅色/深色自适应 + 降级逻辑）。
- 完成多标签栏、基础文件打开/保存、拖拽打开文件与基础编辑能力。

### Phase 2：Notepad++ 核心功能补齐（第 3–4 周）
- 实现悬浮查找/替换（含正则、全词、大小写、选区替换）。
- 接入 Rust 编码自动检测与无损转换、换行符切换。
- 实现会话自动恢复（未保存草稿持久化）、外部文件变更监听、列块编辑与代码折叠。

### Phase 3：语法自动识别与性能强化（第 5–6 周）
- 实现五级语法自动识别引擎（覆盖 30+ 主流语言与无扩展名粘贴识别）。
- 接入 `ripgrep` 多文件全局搜索与侧边栏文件树。
- 实现大文件极速分块加载模式与内置 JSON/XML/YAML/SQL 格式化工具。

### Phase 4：进阶特性、压测与三端发布（第 7–8 周）
- 完成分屏编辑、文件 Diff 对比、命令面板与书签功能。
- 在 macOS、Windows 11、Ubuntu/Arch Linux 进行实机视觉与性能调优。
- 搭建 GitHub Actions 自动构建、签名公证与发布 v1.0 正式版。

---

## 10. 性能与质量验收指标

| 指标项 | 目标要求 |
| :--- | :--- |
| 冷启动时间（至可输入状态） | **< 350 ms**（Apple Silicon / 现代 x64） |
| 空载 / 单文件内存占用 | **< 80 MB** |
| 语法自动识别耗时（前 4KB 内容） | **< 5 ms**，主流语言粘贴识别准确率 **> 92%** |
| 100MB 纯文本大文件打开时间 | **< 1.0 s**（大文件模式，滚动保持 60fps） |
| 安装包体积 | macOS Universal `< 18 MB`；Windows / Linux `< 15 MB` |
| 界面帧率 | 标签切换、悬浮窗展开动画稳定 **60–120 fps**（支持 ProMotion） |
