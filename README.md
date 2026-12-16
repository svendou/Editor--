# Editor--

> A lightweight, ultra-fast, cross-platform text & code editor with a **Liquid Glass** interface — built for **macOS, Windows, and Linux** as a modern Notepad++ & Sublime Text alternative.

## Highlights in v1.4.0

- **Huge-File Streaming Mode (>25MB up to 1GB+)**: Instant 0.1s opening via Rust chunked reader with offset slider, Tail jump, and full-file streaming search.
- **Editor Visual Power**: **Rainbow Brackets**, **inline Color Swatches** (`#RRGGBB`/`rgb()`), optional **Canvas Minimap**, **Multi-Cursor (`Alt+J` / `Alt+Drag`)**, **Vertical Indent Guides**, and per-tab full **Undo/Redo & Fold State**.
- **Lightweight Git Awareness**: Status-bar Git branch pill, FileTree `M`/`U`/`A` status badges, and one-click **Diff with Git HEAD**.
- **Window State & FileTree CRUD**: Remembers window size/maximized state, sidebar width & workspace folder; right-click FileTree to create, rename, or delete files/folders.

- **4 Crafted Liquid Glass Themes**: Switch seamlessly between **Obsidian Dark**, **Nord Frost**, **Paper Warm Light**, and **Crystal Pure Light** in Preferences (`Ctrl/Cmd + ,`) — plus custom **Font Family** (Mono / Sans / Serif), **Line Height**, **Tab Size**, and **Auto-Save**.
- **Distraction-Free Workspace & Zen Mode (`F11`)**:
  - Borderless unified titlebar & tab strip with macOS native traffic lights, **Pinned Tabs**, **Clone/Duplicate Tab**, **Close Saved Tabs**, and **Reopen Closed Tab** (`Ctrl/Cmd + Shift + T`).
  - Subtle **Liquid Glass Welcome Hub** on fresh empty tabs with quick actions & recent files.
  - Resizable **2-Tab Sidebar (`Ctrl/Cmd + B`)**: **Files** (workspace tree with filter) + **Outline & Bookmarks** (live code symbols, Markdown headings, and bookmarked lines).
- **Sublime-Grade Navigation**:
  - **Command Palette** (`Ctrl/Cmd + Shift + P` / `F1`) — fuzzy search every command.
  - **Quick Open File** (`Ctrl/Cmd + P`) — instant jump across open tabs, recent files, and workspace files.
  - **Go to Symbol / Heading** (`Ctrl/Cmd + R`) — jump to functions, classes, JSON/YAML keys, or Markdown headings.
- **macOS Liquid Glass Find, Replace & Line Studio**:
  - Redesigned 4-tab floating HUD (**Find / Replace / Find in Files / Mark**) with macOS segmented controls, Liquid Glass toggle chips (zero native checkboxes/radios), embedded live match count (`3 / 18`) & real-time regex validation, resizable paginated **Search Results** dock, and automatic editor focus return on `Esc`.
  - **Line Filter & Batch Transform Studio (`Ctrl/Cmd + Shift + L`)**: Keep/Remove matching lines, Extract regex matches to a new tab, batch Prefix/Suffix, Numeric sort, Reverse lines, and Number lines.
- **Dual-Pane Split Editor, Diff & Hex Viewer**:
  - **Split Editor** (`Ctrl/Cmd + \`) for side-by-side editing.
  - **Diff Compare**: Compare any two tabs, diff against the disk file, or **Compare with Clipboard**.
  - **Built-in Hex Viewer**: Streaming Rust-backed hex & ASCII inspector for binary/encoding inspection.
  - **Document Statistics & Checksums**: Word/char/CJK/line stats + one-click **SHA-256 / SHA-1** hash copy.
- **3-Mode Markdown Workspace**:
  - **Edit / Split (scroll-synced) / View** with reading-time & word-count pill, fenced code blocks with **one-click Copy**, nested lists, GFM tables, **Generate Markdown TOC**, **Copy as Markdown Code Block**, **Export HTML**, and clean **Print / Export PDF**.
- **Developer Swiss-Army Text Tools**:
  - Universal **Smart Format Document (`Alt+Shift+F` / `⌥⇧F`)**: auto-formats JSON, Python Dict, SQL, XML, and HTML.
  - **JSON ↔ YAML**, **Python Dict ↔ JSON**, **SQL Formatter**, **XML/HTML Pretty & Minify**.
  - **UTF-8 Base64**, **URL Encode/Decode**, **Unicode (`\uXXXX` ↔ Text)**, **JSON String Escape/Unescape**, **JWT Token Decoder**, **`camelCase ↔ snake_case`**, **Strip ANSI Escape Codes**, **Unix Timestamp ↔ Date**, **Lines → Comma List / SQL `IN (...)`**, **New Tab from Clipboard**, **Insert Date/Time (`F5`)**, **Insert UUID**, **Auto-Detect Indentation**, Tab ↔ Spaces, Show Whitespace.
- **Multi-Encoding & Reliability**:
  - Auto-detect & lossless conversion for `UTF-8`, `UTF-8 BOM`, `GBK`, `GB18030`, `Big5`, `Shift_JIS`, `UTF-16LE/BE`, `Windows-1252`.
  - Single-instance multi-tab reuse, drag-and-drop open, external change detection, Large File mode (> 5MB), Live Tail (`tail -f`), Save All (`Ctrl/Cmd + Alt + S`), and in-app **Auto-Updater** with progress bar.

## Shortcuts (Notepad++ & Sublime Compatible)

| Action | Windows / Linux | macOS |
| :--- | :--- | :--- |
| Command Palette | `Ctrl+Shift+P` or `F1` | `⇧⌘P` or `F1` |
| Quick Open File | `Ctrl+P` | `⌘P` |
| Go to Symbol / Heading | `Ctrl+R` | `⌘R` |
| Toggle Sidebar (Files / Outline) | `Ctrl+B` | `⌘B` |
| Preferences | `Ctrl+,` | `⌘,` |
| Split Editor View | `Ctrl+\` | `⌘\` |
| Zen Focus Mode | `F11` | `F11` |
| New / Open / Save / Save As / Save All | `Ctrl+N` / `O` / `S` / `Shift+S` / `Alt+S` | `⌘N` / `O` / `S` / `⇧⌘S` / `⌥⌘S` |
| Close / Reopen Closed Tab | `Ctrl+W` / `Ctrl+Shift+T` | `⌘W` / `⇧⌘T` |
| Find / Replace / Find in Files | `Ctrl+F` / `Ctrl+H` / `Ctrl+Shift+F` | `⌘F` / `⌘H` / `⇧⌘F` |
| Next / Prev Match | `F3` / `Shift+F3` | `F3` / `⇧F3` |
| Line Filter & Batch Transform Studio | `Ctrl+Shift+L` | `⇧⌘L` |
| Smart Format Document | `Alt+Shift+F` | `⌥⇧F` |
| Insert Date & Time | `F5` | `F5` |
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
