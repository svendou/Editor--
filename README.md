# Editor--

> A lightweight, fast, cross-platform text & code editor with a **Liquid Glass** interface — built for **macOS, Windows, and Linux** as a modern Notepad++ alternative.

## Features

- **Minimalist Liquid Glass UI**: Borderless unified titlebar & tab strip, macOS native traffic lights, Dark/Light adaptive themes (persisted), Simplified Chinese & English UI toggle.
- **On-Demand Workspace File Tree (`Ctrl/Cmd + B`)**: Hidden by default for distraction-free single-file editing; open any folder to browse, filter, and switch files instantly.
- **Sublime-Style Command Palette (`Ctrl/Cmd + Shift + P` / `F1`)**: Fuzzy search and execute any command without leaving the keyboard.
- **Auto Syntax Detection & Highlighting (17+ Languages)**: YAML, JSON, Markdown, Shell/Bash/Dockerfile/.env, TOML/INI, TypeScript, JavaScript, Python, Rust, Go, Java, C/C++, Swift, HTML, XML, CSS, SQL.
- **Notepad++-Grade Find & Replace**:
  - Draggable 4-tab dialog: **Find / Replace / Find in Files / Mark**
  - Live all-match highlighting, search/replace history, whole word, case sensitivity, wrap around, backward search, in-selection scope, Normal / Extended (`\n \r \t \0`) / Regex (`. matches newline`)
  - Bottom docked **Search Results** panel with click-to-open & jump
- **Dual-Pane Split Editor (`Ctrl/Cmd + \`) & Diff Compare**:
  - Edit two tabs side-by-side or compare any two tabs / diff against the disk file (`+` / `-` highlights)
- **3-Mode Markdown Workspace**: **Edit / Split (scroll-synced) / View** with nested lists, GFM tables, fenced code blocks, and one-click **Export HTML**.
- **Developer Swiss-Army Text Tools**:
  - Format & Minify **JSON** and **Python Dict** (`True/False/None`, single quotes, tuples, sets, trailing commas) + **Python Dict ↔ JSON**
  - **UTF-8 Base64** encode/decode, **URL** encode/decode, **Unix Timestamp ↔ Date**, **Lines → Comma List / SQL `IN (...)`**
  - Line sort, deduplicate, remove empty lines, trim trailing spaces, Tab ↔ Spaces converter, UPPERCASE / lowercase, Show Whitespace
- **Multi-Encoding & Everyday Reliability**:
  - Auto-detect & lossless conversion for `UTF-8`, `UTF-8 BOM`, `GBK`, `GB18030`, `Big5`, `Shift_JIS`, `UTF-16LE/BE`, `Windows-1252`
  - Single-instance multi-tab reuse, tab drag reorder, tab context menu (close others/right, copy path, reveal in folder), Reopen Closed Tab (`Ctrl/Cmd + Shift + T`), Recent Files, drag-and-drop open, external modification detection, unsaved close confirmation, Large File mode (> 5MB), Live Tail (`tail -f`), Save All (`Ctrl/Cmd + Alt + S`)
- **In-App Auto-Updater**: Interactive update modal with live download progress bar and silent upgrade.

## Shortcuts (Notepad++ & Sublime Compatible)

| Action | Windows / Linux | macOS |
| :--- | :--- | :--- |
| Command Palette | `Ctrl+Shift+P` or `F1` | `⇧⌘P` or `F1` |
| Toggle File Tree | `Ctrl+B` | `⌘B` |
| Split Editor View | `Ctrl+\` | `⌘\` |
| New / Open / Save / Save As / Save All | `Ctrl+N` / `O` / `S` / `Shift+S` / `Alt+S` | `⌘N` / `O` / `S` / `⇧⌘S` / `⌥⌘S` |
| Reopen Closed Tab | `Ctrl+Shift+T` | `⇧⌘T` |
| Find / Replace / Find in Files | `Ctrl+F` / `Ctrl+H` / `Ctrl+Shift+F` | `⌘F` / `⌘H` / `⇧⌘F` |
| Next / Prev Match | `F3` / `Shift+F3` | `F3` / `⇧F3` |
| Duplicate / Delete Line | `Ctrl+D` / `Ctrl+L` | `⌘D` / `⌘L` |
| Move Line Up / Down | `Ctrl+Shift+↑/↓` or `Alt+↑/↓` | `⇧⌘↑/↓` or `⌥↑/↓` |
| Toggle Comment | `Ctrl+Q` or `Ctrl+/` | `⌘Q` or `⌘/` |
| lowercase / UPPERCASE | `Ctrl+U` / `Ctrl+Shift+U` | `⌘U` / `⇧⌘U` |
| Join Lines / Go to Line | `Ctrl+J` / `Ctrl+G` | `⌘J` / `⌘G` |
| Toggle / Next Bookmark | `Ctrl+F2` / `F2` | `⌘F2` / `F2` |
| Zoom In / Out / Reset | `Ctrl++` / `Ctrl+-` / `Ctrl+0` / `Ctrl+Wheel` | `⌘+` / `⌘-` / `⌘0` / `⌘Wheel` |
| Markdown View Mode | `Ctrl+Shift+V` | `⇧⌘V` |
| Word Wrap | `Alt+Z` | `⌥Z` |

## Download

Download the latest installers for **macOS (Apple Silicon)**, **Windows**, and **Linux** from [GitHub Releases](https://github.com/svendou/Editor--/releases/latest).
